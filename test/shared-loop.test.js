// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runTurn} from '../src/engine/turn.js';
import {executionBudget} from '../src/agency/execution-loop.js';

const portable = stream => ({providers:new Map(),parseTarget:()=>({provider:'local'}),stream});
test('fallback consumes the same twenty inference attempts',async()=>{
  let native=0, alternate=0;
  const client={...portable(async function*(){
    alternate++;
    yield {type:'tool_call',id:String(alternate),name:'bash',arguments:{command:'pwd'}};
  }),parseTarget:()=>({provider:'anthropic',model:'fixture'}),cfg:{fallbackEnabled:true},
  get:()=>({client:{stream(){native++;throw Error('offline');}}}),
  describe:e=>e.message,isRetryable:()=>true};
  await assert.rejects(runTurn({client,history:[],exec:'off'}),/20 iterations/);
  assert.deepEqual([native,alternate],[1,19]);
});

test('abort during review prevents edit and preserves every result ID',async t=>{
  const root=mkdtempSync(join(tmpdir(),'late-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const file=join(root,'new.txt');
  const controller=new AbortController(),history=[];
  let reviews=0;
  const client=portable(async function*({signal}){
    assert.equal(signal,controller.signal);
    for(const id of ['one','two'])yield {type:'tool_call',id,name:'bash',
      arguments:{command:"cat > "+file+" <<'EOF'\nreplacement\nEOF"}};
  });
  await assert.rejects(runTurn({client,history,exec:'ask',signal:controller.signal,
    confirmEditHunks:async()=>{reviews++;controller.abort();return 'all';}}),{name:'AbortError'});
  assert.equal(reviews,1);
  assert.equal(existsSync(file),false);
  assert.deepEqual(history.at(-1).content.map(r=>[r.tool_use_id,r.is_error]),[['one',true],['two',true]]);
});

test('native SSE streams text and stops on cancellation without committing partial response',async()=>{
  const controller=new AbortController(),history=[],parts=[];
  const client={async *stream(method,url,{signal}){
    assert.equal(signal,controller.signal);
    yield {event:'content_block_start',json:{content_block:{type:'text'}}};
    for(const text of ['first','late'])yield {event:'content_block_delta',json:{delta:{type:'text_delta',text}}};
  }};
  await assert.rejects(runTurn({client,history,signal:controller.signal,exec:'off',
    onText:text=>{parts.push(text);controller.abort();}}),{name:'AbortError'});
  assert.deepEqual(parts,['first']);
  assert.deepEqual(history,[]);
});

test('shared budget rejects concurrent use and checks authority again before dispatch',async()=>{
  const run=executionBudget(2);
  let valid=true;
  await assert.rejects(run({validate(){if(!valid)throw Error('revoked');},
    async infer(){await assert.rejects(run({}),/already active/); valid=false;},
    dispatch(){assert.fail('stale authority');}}),/revoked/);
});

test('ambiguous batches fail before even the first approval or history change',async()=>{
  for (const args of [{command:'ls'},'{',[]]) {
    const history=[];
    let approvals=0;
    const client=portable(async function*(){
      yield {type:'tool_call',id:'a',name:'bash',arguments:{command:'pwd'}};
      yield {type:'tool_call',id:'a',name:'bash',arguments:args};
    });
    await assert.rejects(runTurn({client,history,exec:'ask',confirm:async()=>{approvals++;return 'deny';}}),
      /conflicting tool call ID|Malformed tool arguments/);
    assert.equal(approvals,0);
    assert.deepEqual(history,[]);
  }
});
