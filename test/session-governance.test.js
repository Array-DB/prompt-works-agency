import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync,mkdirSync,statSync,symlinkSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {compactHistory,shouldAutoCompact} from '../src/engine/context.js';
import {runTurn,sanitizeHistory} from '../src/engine/turn.js';
import {getPersona,buildMemoryContext} from '../src/engine/persona.js';

function setup(t){
  const root=mkdtempSync(join(tmpdir(),'session-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}

test('long conversation compaction retains correlated tool pairs and recent text',()=>{
  const history=Array.from({length:500},(_,i)=>({role:i%2?'user':'assistant',content:'paragraph '.repeat(60)}));
  history.push({role:'assistant',content:[{type:'tool_use',id:'a',name:'read_file',input:{path:'readme'}}]},
    {role:'user',content:[{type:'tool_result',tool_use_id:'a',content:'guide'}]},{role:'assistant',content:'done'});
  assert.equal(shouldAutoCompact(history,null),true);
  assert.throws(()=>compactHistory(history,{keep:0}));
  const result=compactHistory(history,{keep:2});
  assert.equal(result.droppedTurns,500);
  assert.deepEqual(sanitizeHistory(result.history).slice(-3),history.slice(-3));
  assert.equal(shouldAutoCompact(result.history,4),false);
  assert.equal(history.length,503);
});

test('project boundaries, memory aliases, persona isolation and history retention',t=>{
  const root=setup(t);
  const run=script=>execFileSync(process.execPath,['--input-type=module','-e',
    "import assert from 'node:assert/strict';import * as m from './src/engine/memory.js';import * as h from './src/history/store.js';"+script],
    {env:{...process.env,HOME:root,USERPROFILE:root}});
  const a=join(root,'a'),b=join(root,'b');
  for(const path of [a,b])execFileSync('git',['init','-q',path]);
  mkdirSync(join(a,'nested'));
  run(`m.addFact('one',{cwd:${JSON.stringify(a)}});m.setPersona('concise');m.closeMemoryDatabase();`);
  run(`assert.equal(m.hasFact('one',{cwd:${JSON.stringify(join(a,'nested'))}}),true);
    assert.equal(m.hasFact('one',{cwd:${JSON.stringify(b)}}),false);
    assert.equal(m.loadGlobal().persona,'concise');m.closeMemoryDatabase();`);
  const file=join(root,'.prompt-works','history');
  writeFileSync(file,Array.from({length:1010},(_,i)=>String(i)).join('\n'));
  run(`h.appendHistory('/ignore');h.appendHistory('last');h.appendHistory('last');
    const history=h.loadHistory();assert.equal(history.length,1000);assert.equal(history[0],'11');
    assert.equal(h.suggestFromHistory('las',history).match,'last');`);
  if(process.platform!=='win32')assert.equal(statSync(file).mode&0o777,0o600);
  assert.ok(Object.isFrozen(getPersona('concise')));
  assert.equal(getPersona('constructor').name,'default');
  assert.equal(buildMemoryContext({persona:'default'}),null);
  const c=join(root,'c');
  execFileSync('git',['init','-q',c]);
  mkdirSync(join(c,'.prompt-works'));
  symlinkSync(file,join(c,'.prompt-works','memory.json'));
  run(`assert.throws(()=>m.loadProject(${JSON.stringify(c)}),/Unsafe/);`);
});

test('invalid confirmation cannot execute a shell command or commit a stale edit',async t=>{
  const root=setup(t),file=join(root,'fixture.txt');
  writeFileSync(file,'initial');
  async function invoke(command,review){
    let round=0;
    const history=[{role:'user',content:'check'}];
    const client={providers:new Map(),parseTarget:()=>({provider:'local'}),async *stream(){
      if(round++===0)yield {type:'tool_call',id:'check',name:'bash',arguments:{command}};
      else yield {type:'text',text:'done'};
    }};
    await runTurn({client,history,exec:'ask',confirm:async()=>undefined,confirmEditHunks:review});
    assert.equal(history.at(-2).content[0].is_error,true);
  }
  await invoke('pwd',async()=> 'skip');
  const edit="cat > "+file+" <<'EOF'\nreplacement\nEOF";
  await invoke(edit,async()=>['invalid']);
  assert.equal(readFileSync(file,'utf8'),'initial');
  await invoke(edit,async()=>{writeFileSync(file,'external');return 'all';});
  assert.equal(readFileSync(file,'utf8'),'external');
});
