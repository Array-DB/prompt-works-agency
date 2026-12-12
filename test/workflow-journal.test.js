// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createGroundZerro} from '../src/agency/index.js';

const auth={confirm:true,actor:'operator'};
const yaml=`- id: review
  agent: assistant
  objective: review
  maxSteps: 1
  approval: true
- id: follow
  agent: assistant
  objective: verify
  maxSteps: 1
  dependsOn: ["review"]`;
async function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),'journal-'));
  let host,calls=0;
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{
    calls++;
    return {text:JSON.stringify({type:'finish',answer:'private output'})};
  }};
  t.after(async()=>{await host?.close();rmSync(directory,{recursive:true,force:true});});
  return {directory,count:()=>calls,async open(){
    await host?.close();
    host=await createGroundZerro({schemaVersion:1},{directory,manager});
    return host.foundation.services;
  }};
}

test('durable due times, one-shot events, duplicate keys and concurrent dispatch',async t=>{
  const f=await fixture(t);
  const {journal}=await f.open();
  assert.throws(()=>journal.schedule(yaml,{}),/confirmation/);
  assert.throws(()=>journal.schedule(yaml,{...auth,maxSteps:1}),/budget/);
  journal.schedule(yaml,{...auth,event:'push',key:'event-1'});
  assert.throws(()=>journal.schedule(yaml,{...auth,key:'event-1'}));
  journal.schedule(yaml,{...auth,due:Date.now()+60000,key:'future'});
  const next=(await f.open()).journal;
  assert.deepEqual(await next.dispatch(auth),[]);
  const options={...auth,event:'push',approve:()=>true};
  const runs=(await Promise.all([next.dispatch(options),next.dispatch(options)])).flat();
  assert.equal(runs.length,1);
  assert.equal(runs[0].state,'completed');
  assert.equal(f.count(),2);
  assert.doesNotMatch(JSON.stringify(next.list()),/private output/);
  next.cancel('future',auth);
  assert.equal(next.inspect('future').state,'cancelled');
  await assert.rejects(next.resume('event-1',auth),/interrupted/);
});

test('missing approval, suspended identities and aborted dispatch fail closed',async t=>{
  const f=await fixture(t);
  const {journal,lifecycle}=await f.open();
  const id=journal.schedule(yaml,auth);
  await assert.rejects(journal.dispatch({...auth,signal:AbortSignal.abort()}),{name:'AbortError'});
  lifecycle.transition('assistant','suspended');
  await assert.rejects(journal.dispatch(auth),/denied/);
  lifecycle.transition('assistant','active');
  await journal.dispatch(auth);
  assert.equal(journal.inspect(id).state,'failed');
  assert.equal(journal.inspect(id).audit.at(-1).decision,'denied');
  assert.equal(f.count(),0);
});

test('actual process exit after dispatch blocks replay until explicit reconciliation',async t=>{
  const f=await fixture(t);
  const log=join(f.directory,'calls');
  const script=`
    import {createGroundZerro} from './src/agency/index.js';
    import {appendFileSync} from 'node:fs';
    let count=0;
    const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{
      appendFileSync(${JSON.stringify(log)},'x');
      if(++count===2)process.exit(73);
      return {text:JSON.stringify({type:'finish',answer:'first'})};
    }};
    const host=await createGroundZerro({schemaVersion:1},{directory:${JSON.stringify(f.directory)},manager});
    const {journal}=host.foundation.services;
    journal.schedule(${JSON.stringify(yaml)},{actor:'original',confirm:true,key:'run'});
    await journal.dispatch({actor:'original',confirm:true,approve:()=>true});`;
  const child=spawnSync(process.execPath,['--input-type=module','-e',script],{timeout:10000});
  assert.equal(child.status,73,child.stderr.toString());
  assert.equal(readFileSync(log,'utf8'),'xx');
  const {journal}=await f.open();
  assert.equal(journal.inspect('run').state,'interrupted');
  await assert.rejects(journal.resume('run'),/confirmation/);
  await assert.rejects(journal.resume('run',auth),/abandonment/);
  const result=await journal.resume('run',{...auth,reconcile:{key:'follow#0',decision:'abandon'}});
  assert.equal(result.state,'failed');
  assert.deepEqual(result.attempts.map(a=>a.status),['completed','cancelled']);
  assert.equal(f.count(),0);
  assert.equal((await f.open()).journal.inspect('run').state,'failed');
});

test('scheduler fires once, aborts stalled human approval and stops',async t=>{
  const f=await fixture(t);
  const {journal}=await f.open();
  const id=journal.schedule(yaml,auth);
  const started=Promise.withResolvers();
  const stop=journal.start({...auth,intervalMs:100,onError:started.reject,approve:()=>{
    started.resolve();
    return new Promise(()=>{});
  }});
  await started.promise;
  stop();
  journal.cancel(id,auth);
  for(let n=0;n<100&&journal.inspect(id).state==='running';n++)await new Promise(r=>setTimeout(r,5));
  assert.equal(journal.inspect(id).state,'cancelled');
  assert.equal(f.count(),0);
});

test('restart after checkpoint failure reuses successful stage and publishes exactly one report',async t=>{
  const f=await fixture(t);
  const {journal,workflows}=await f.open();
  const id=journal.schedule(yaml,auth);
  const save=workflows.checkpointStore.save.bind(workflows.checkpointStore);
  workflows.checkpointStore.save=async report=>{
    if(report.stages.length===1)throw Error('interrupted checkpoint');
    return save(report);
  };
  await assert.rejects(journal.dispatch({...auth,approve:()=>true}),/interrupted checkpoint/);
  assert.equal(f.count(),1);
  const next=await f.open();
  const publish=next.workflows.store.saveWorkflow.bind(next.workflows.store);
  next.workflows.store.saveWorkflow=async report=>{
    await publish(report);
    throw Error('lost acknowledgement');
  };
  await assert.rejects(next.journal.resume(id,auth),/lost acknowledgement/);
  assert.equal(f.count(),2);
  const recovered=await f.open();
  const result=await recovered.journal.resume(id,auth);
  assert.equal(result.state,'completed');
  assert.equal(f.count(),2);
  const reports=await recovered.workflows.store.workflowSummaries();
  assert.deepEqual(reports,[{id:result.snapshotId,status:'completed'}]);
});

test('conditional recovery honors denial, skips success-only stages and runs cleanup once',async t=>{
  const f=await fixture(t);
  const {journal,workflows}=await f.open();
  const id=journal.schedule(yaml+`
- id: cleanup
  agent: assistant
  maxSteps: 1
  objective: record
  when: always
  dependsOn: ["review"]`,auth);
  workflows.store.saveWorkflow=async()=>{throw Error('interrupted final publication');};
  await assert.rejects(journal.dispatch({...auth,approve:()=>false}),/interrupted final/);
  const next=await f.open();
  const result=await next.journal.resume(id,{...auth,approve:()=>true});
  const report=await next.workflows.store.load(result.snapshotId);
  assert.deepEqual(report.stages.map(s=>s.status),['denied','skipped','completed']);
  assert.equal(f.count(),1);
  assert.equal(next.traces.list().filter(e=>e.correlationId===report.id).length,2);
  assert.equal(result.audit.filter(a=>a.decision==='denied').length,1);
});

test('signed checkpoints bind actor, plan, nonce and persistent trust configuration',async t=>{
 const {generateKeyPairSync,sign}=await import('node:crypto');
 const pair=generateKeyPairSync('ed25519');
 const directory=mkdtempSync(join(tmpdir(),'approval-'));
 let calls=0,signature;
 const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{calls++;return {text:'{"type":"finish","answer":"ok"}'};}};
 const keys=new Map([['operator',pair.publicKey]]);
 const open=approvalKeys=>createGroundZerro({schemaVersion:1},{directory,manager,approvalKeys});
 let host=await open(keys);
 t.after(async()=>{await host.close();rmSync(directory,{recursive:true,force:true});});
 const journal=host.foundation.services.journal;
 const attempt=async(key,approve,actor='operator')=>{
   journal.schedule(yaml,{...auth,key});
   await journal.dispatch({confirm:true,actor,approve});
   return journal.inspect(key).audit.find(x=>x.stage==='review').decision;
 };
 const signer=(_,signal,challenge)=>{
   assert.equal(JSON.parse(challenge).plan.length,2);
   return signature=sign(null,Buffer.from(challenge),pair.privateKey);
 };
 assert.equal(await attempt('signed',signer),'approved');
 assert.equal(await attempt('replay',()=>signature),'denied');
 assert.equal(await attempt('unsigned',()=>true),'denied');
 assert.equal(await attempt('other',signer,'guest'),'denied');
 assert.equal(calls,2);
 journal.schedule(yaml,{...auth,key:'persist'});
 await host.close();
 host=await open();
 await assert.rejects(host.foundation.services.journal.dispatch({...auth,approve:()=>true}),/keyset/);
 assert.equal(calls,2);
});
