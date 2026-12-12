import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createFoundation} from '../src/agency/index.js';
const mock=()=>({selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})});
const setup=t=>{const dir=mkdtempSync(join(tmpdir(),'agency44-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return {lifecycleFile:join(dir,'agents.db'),queueFile:join(dir,'jobs.db'),manager:mock()};};
const config={schemaVersion:1};
test('persistent identities and irreversible retirement',async t=>{const o=setup(t);let f=createFoundation(config,o);f.services.lifecycle.create({id:'researcher',instructions:'Research'});assert.equal((await f.gateway.run('researcher','test')).answer,'42');f.services.lifecycle.transition('researcher','retired');await assert.rejects(f.agency.run('researcher','test'),/denied/);await f.close();f=createFoundation(config,o);assert.equal(f.services.lifecycle.get('researcher').state,'retired');assert.throws(()=>f.services.lifecycle.transition('researcher','active'));await assert.rejects(f.gateway.run('researcher','test'),/denied/);await f.close();});
test('suspension during inference discards result',async t=>{const o=setup(t);let release,entered;const gate=new Promise(r=>release=r),start=new Promise(r=>entered=r);o.manager.complete=async()=>{entered();await gate;return {text:'{"type":"finish","answer":"42"}'};};const f=createFoundation(config,o);const task=f.gateway.run('assistant','test');await start;f.services.lifecycle.transition('assistant','suspended');release();assert.equal((await task).status,'failed');await f.close();});
test('durable completed task survives restart',async t=>{const o=setup(t);let f=createFoundation(config,o);const j=f.queue.submit('assistant','test');for(let i=0;i<100&&f.queue.get(j.id).status==='running';i++)await new Promise(r=>setTimeout(r,5));assert.equal(f.queue.get(j.id).status,'completed');await f.close();f=createFoundation(config,o);assert.equal(f.queue.get(j.id).result.answer,'42');await f.close();});
test('interrupted jobs never replay without explicit confirmation',async t=>{const o=setup(t);let f=createFoundation(config,o);await f.close();const db=new DatabaseSync(o.queueFile);db.prepare('INSERT INTO durable_jobs VALUES(?,?,?,?,?,?)').run('old','assistant','test','running',null,null);db.close();f=createFoundation(config,o);assert.equal(f.queue.inspect('old').interrupted,true);assert.throws(()=>f.queue.retry('old'));const j=f.queue.retry('old',{confirm:true});assert.equal(j.parent,'old');await f.close();});
test('model plan requires approval and respects agent scope',async t=>{const o=setup(t);o.manager.complete=async()=>({text:JSON.stringify({type:'finish',answer:JSON.stringify([{agent:'developer',objective:'review',maxSteps:1}])})});const f=createFoundation(config,o);const p=await f.services.planner.propose('assistant','review',{agents:['developer']});assert.throws(()=>f.services.planner.execute(p));assert.equal((await f.services.planner.execute(p,{confirm:true})).status,'completed');await assert.rejects(f.services.planner.propose('assistant','review',{agents:['assistant']}),/Invalid proposed plan/);await f.close();});

test('terminal durable jobs discard objectives while interrupted jobs retain recovery input',async t=>{
  const o=setup(t);const f=createFoundation(config,o);
  const j=f.queue.submit('assistant','private objective');
  for(let i=0;i<100&&f.queue.get(j.id).status==='running';i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(f.queue.get(j.id).status,'completed');
  await f.close();const db=new DatabaseSync(o.queueFile);
  try{assert.equal(db.prepare('SELECT objective FROM durable_jobs WHERE id=?').get(j.id).objective,'');}
  finally{db.close();}
});

test('legacy cleanup and one confirmed recovery survive denial and restart',async t=>{
  const options=setup(t);
  let host=createFoundation(config,options);
  await host.close();
  const db=new DatabaseSync(options.queueFile);
  t.after(()=>db.close());
  const insert=db.prepare("INSERT INTO durable_jobs VALUES(?,'assistant','private',?,NULL,NULL)");
  insert.run('old','running');
  for(const state of ['completed','cancelled','failed'])insert.run(state,state);
  host=createFoundation(config,options);
  const remaining=()=>db.prepare("SELECT id FROM durable_jobs WHERE objective<>''").all().map(row=>row.id);
  assert.deepEqual(remaining(),['old']);
  host.services.lifecycle.transition('assistant','suspended');
  assert.throws(()=>host.queue.retry('old',{confirm:true}),/denied/);
  assert.deepEqual(remaining(),['old']);
  host.services.lifecycle.transition('assistant','active');
  const job=host.queue.retry('old',{confirm:true});
  assert.equal(job.parent,'old');
  assert.throws(()=>host.queue.retry('old',{confirm:true}));
  await host.close();
  host=createFoundation(config,options);
  assert.deepEqual(remaining(),[]);
  assert.equal(host.queue.get('old').status,'retried');
  assert.throws(()=>host.queue.retry('old',{confirm:true}));
  await host.close();
});
