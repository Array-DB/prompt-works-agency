// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,existsSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {runTurn} from '../src/engine/turn.js';
import {runBash} from '../src/exec/bash.js';
import {closeSession} from '../src/exec/pwsh.js';
import {runFetch} from '../src/exec/fetch.js';
import {runSearchAgents} from '../src/search/agents.js';
import {Agency} from '../src/agency/index.js';

for(const session of [undefined,'persistent'])test('abort active shell and suppress follow-up '+(session||'one-shot'),async t=>{
  const root=mkdtempSync(join(tmpdir(),'cancel-'));
  t.after(()=>{if(session)closeSession(session);rmSync(root,{recursive:true,force:true});});
  const ready=join(root,'ready'),late=join(root,'late');
  const controller=new AbortController(),history=[];
  let starts=0;
  const client={providers:new Map(),parseTarget:()=>({provider:'local'}),async *stream(){
    yield {type:'tool_call',id:'a',name:'bash',arguments:{command:`touch "${ready}"; sleep .6; touch "${late}"`,session}};
    yield {type:'tool_call',id:'b',name:'bash',arguments:{command:'pwd'}};
  }};
  const pending=assert.rejects(runTurn({client,history,exec:'ask',signal:controller.signal,
    confirm:async()=>{starts++;return 'allow';}}),{name:'AbortError'});
  for(let i=0;i<200&&!existsSync(ready);i++)await delay(10);
  assert.ok(existsSync(ready));
  if(session)await assert.rejects(runBash('pwd',{session}),/busy/);
  controller.abort();
  await pending;
  if(session)assert.match((await runBash('echo restarted',{session})).stdout,/restarted/);
  await delay(700);
  assert.equal(existsSync(late),false);
  assert.equal(starts,1);
  assert.deepEqual(history.at(-1).content.map(r=>[r.tool_use_id,r.is_error]),[['a',true],['b',true]]);
});

test('abort a partial HTTP response and close the connection',{timeout:5000},async t=>{
  const server=createServer((req,res)=>{res.writeHead(200);res.write('partial');});
  t.after(()=>{server.closeAllConnections();server.close();});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const c=new AbortController();
  const request=once(server,'request');
  const pending=assert.rejects(runFetch({url:'http://127.0.0.1:'+server.address().port},{signal:c.signal}),{name:'AbortError'});
  const [,response]=await request;
  const closed=once(response,'close');
  await delay(50);
  c.abort();
  await Promise.all([pending,closed]);
});

test('cancel all active search requests',{timeout:3000},async()=>{
  const c=new AbortController();
  let active=0,stopped=0;
  const result=runSearchAgents({query:'fixture',agents:['duckduckgo','github'],signal:c.signal,
    fetchImpl:async(url,{signal})=>new Promise((resolve,reject)=>{
      active++;
      signal.addEventListener('abort',()=>{stopped++;reject(signal.reason);},{once:true});
    })});
  await delay(10);
  c.abort();
  await assert.rejects(result,{name:'AbortError'});
  assert.equal(active,2);
  assert.equal(stopped,2);
});

test('host snapshots inputs and rechecks permissions after async validation',async()=>{
  const agency=new Agency({manager:{},allowedTools:['fixture']});
  let revoke=false,calls=0;
  agency.tools.register({id:'fixture',validate:async value=>{
    if(revoke) agency.requireToolProfiles();
    return value.n===1;
  },execute:value=>{calls++;return value.n;}});
  const input={n:1};
  const pending=agency.invokeTool('fixture',input,{agent:'assistant'});
  input.n=2;
  assert.equal(await pending,1);
  revoke=true;
  await assert.rejects(agency.invokeTool('fixture',{n:1},{agent:'assistant'}),/permission denied/);
  assert.equal(calls,1);
});

test('two chat scopes using the same shell name retain separate state and cleanup',async t=>{
  const {closeScope,listSessions}=await import('../src/exec/pwsh.js');
  const a={},b={};
  t.after(()=>{closeScope(a);closeScope(b);});
  async function turn(shellScope,command){
    let round=0;
    const history=[];
    const client={providers:new Map(),parseTarget:()=>({provider:'local'}),async *stream(){
      if(round++===0)yield {type:'tool_call',id:'shell',name:'bash',arguments:{command,session:'shared',shellScope:{}}};
      else yield {type:'text',text:'done'};
    }};
    await runTurn({client,history,shellScope,exec:'ask',confirm:async()=> 'allow'});
    return history[1].content[0].content;
  }
  await turn(a,'export PW_SCOPE_TEST=first');
  await turn(b,'export PW_SCOPE_TEST=second');
  assert.match(await turn(a,'echo "$PW_SCOPE_TEST"'),/first/);
  assert.match(await turn(b,'echo "$PW_SCOPE_TEST"'),/second/);
  assert.notEqual(listSessions(a)[0].pid,listSessions(b)[0].pid);
  assert.equal(closeSession('shared'),false);
  closeScope(a);
  assert.equal(listSessions(a).length,0);
  assert.match(await turn(b,'echo "$PW_SCOPE_TEST"'),/second/);
  assert.doesNotMatch(await turn(a,'echo "$PW_SCOPE_TEST"'),/first|second/);
});

test('a failed tool closes the visible trail with exactly one correlated result',async()=>{
  let round=0;
  const client={providers:new Map(),parseTarget:()=>({provider:'local'}),async *stream(){
    if(round++===0)yield {type:'tool_call',id:'trail-1',name:'bash',arguments:{command:'pwd'}};
    else yield {type:'text',text:'done'};
  }};
  const calls=[],results=[];
  await runTurn({client,history:[],exec:'ask',confirm:async()=>{throw Error('private reason');},
    onToolCall:e=>calls.push(e),onToolResult:e=>results.push(e)});
  assert.equal(calls.length,1);
  assert.equal(calls[0].callId,'trail-1');
  assert.deepEqual(results,[{action:'result',callId:'trail-1',ok:false,exit:null,preview:'Tool failed'}]);
});
