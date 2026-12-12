// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createResearchStudio} from '../src/agency/index.js';
test('research Studio shares Foundation identity, queue and memory',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'research-studio-'));
 const token='x'.repeat(32);
 const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'ok'})})};
 let studio;
 try {
  studio=await createResearchStudio({schemaVersion:1},{directory,token,manager});
  assert.equal(studio.queue,studio.groundZerro.foundation.queue);
  assert.equal(studio.memoryEngine,studio.groundZerro.memoryEngine);
  const {port}=await studio.server.listen();
  const url=`http://127.0.0.1:${port}/overview`;
  assert.equal((await fetch(url)).status,401);
  const response=await fetch(url,{headers:{authorization:'Bearer '+token}});
  assert.equal(response.status,200);assert.equal((await response.json()).agents.length,3);
  const id=studio.groundZerro.knowledge.ingest({source:'manual',content:'Architecture guide'});
  const result=await studio.groundZerro.runWithKnowledge('assistant','architecture');
  assert.equal(result.sources[0].documentId,id);
  assert.equal(result.report.status,'completed');
  const overview=await fetch(url,{headers:{authorization:'Bearer '+token}});
  const data=await overview.json();assert.equal(data.knowledge.documents,1);assert.equal(data.metrics.completed,1);assert.equal(data.metrics.durationSamples,1);
  const workflow=await studio.groundZerro.foundation.services.workflows.run([{id:'review',agent:'assistant',objective:'Review',maxSteps:1}]);
  assert.equal(workflow.report.status,'completed');
  assert.ok(workflow.snapshotId);
  const services=studio.groundZerro.foundation.services;
  services.protocols.register({id:'guide',instructions:'Keep scope'});
  services.skills.register({id:'read',protocol:'guide@1',capabilities:['missing@1']});
  assert.equal((await readdir(join(directory,'workflow-reports'))).length,1);
  assert.equal((await readdir(join(directory,'workflow-checkpoints'))).length,2);
  await studio.server.close();await studio.close();await studio.close();
  assert.equal(studio.groundZerro.foundation.state,'closed');
  studio=await createResearchStudio({schemaVersion:1},{directory,token,manager});
  assert.ok(studio.traces.metrics().completed>=2);
  const restored=studio.groundZerro.foundation.services;
  assert.equal(restored.protocols.get('guide@1').instructions,'Keep scope');
  assert.throws(()=>restored.protocols.register({id:'guide',instructions:'overwrite'}),/Duplicate/);
  assert.throws(()=>restored.skills.resolve('assistant','read@1'),/Unknown capability/);
  const address=await studio.server.listen();
  const summary=await fetch('http://127.0.0.1:'+address.port+'/overview',{headers:{authorization:'Bearer '+token}});
  assert.deepEqual((await summary.json()).workflows,[{id:workflow.report.id,status:'completed'}]);
  await studio.server.close();
  await studio.close();
 } finally {if(studio){await studio.server.close().catch(()=>{});await studio.close();}await rm(directory,{recursive:true,force:true});}
});

test('document authority is opt-in and SDK operations share the persistent store',async t=>{
  const {createAgencyClient}=await import('../src/agency/integration.js');
  const directory=await mkdtemp(join(tmpdir(),'studio-docs-'));
  const token=crypto.randomUUID();
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"ok"}'})};
  let host;
  t.after(async()=>{await host?.server.close();await host?.close();await rm(directory,{recursive:true,force:true});});
  async function connect(knowledgeAccess){
    if(host){await host.server.close();await host.close();}
    host=await createResearchStudio({schemaVersion:1},{directory,manager,token,knowledgeAccess});
    const {port}=await host.server.listen();
    const baseUrl='http://127.0.0.1:'+port;
    assert.equal((await fetch(baseUrl+'/documents',{method:'POST'})).status,401);
    return createAgencyClient({baseUrl,token});
  }
  let client=await connect(undefined);
  await assert.rejects(client.ingest('manual','private'),/404/);
  client=await connect(true);
  await assert.rejects(client.ingest('','private'),/400/);
  await assert.rejects(client.ingest('manual','a'.repeat(66000)),/413/);
  await assert.rejects(client.search('word '.repeat(13)),/400/);
  assert.throws(()=>client.removeDocument('../tasks'));
  const {id}=await client.ingest('handbook','quartz <script>untrusted</script>');
  assert.equal(host.groundZerro.knowledge.inventory().documents,1);
  client=await connect(true);
  const [hit]=await client.search('quartz');
  assert.equal(hit.documentId,id);
  assert.equal(hit.source,'handbook');
  assert.equal(hit.offset,0);
  assert.equal((await client.removeDocument(id)).removed,true);
  await assert.rejects(client.removeDocument(id),/404/);
  assert.deepEqual(await client.search('quartz'),[]);
});

test('authenticated SDK schedules one tool-free task and cannot cancel other host workflows',async t=>{
  const {createAgencyClient}=await import('../src/agency/integration.js');
  const directory=await mkdtemp(join(tmpdir(),'studio-schedule-'));
  const token=crypto.randomUUID();
  let calls=0;
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{
    calls++;
    return {text:'{"type":"finish","answer":"done"}'};
  }};
  let studio;
  async function close(){
    if(studio){await studio.server.close();await studio.close();}
  }
  t.after(async()=>{await close();await rm(directory,{recursive:true,force:true});});
  async function connect(scheduleAccess){
    await close();
    studio=await createResearchStudio({schemaVersion:1},{directory,manager,token,scheduleAccess});
    const {port}=await studio.server.listen();
    return createAgencyClient({baseUrl:'http://127.0.0.1:'+port,token});
  }
  const task={key:crypto.randomUUID(),agent:'assistant',objective:'check\n  approval: false',due:Date.now(),confirm:true};
  const disabled=await connect(false);
  await assert.rejects(disabled.schedule(task),/404/);
  const api=await connect(true);
  await assert.rejects(api.schedule({...task,confirm:false}),/400/);
  await assert.rejects(api.schedule({...task,tools:['write']}),/400/);
  const {id}=await api.schedule(task);
  await assert.rejects(api.schedule(task),/400/);
  const restored=await connect(true);
  const {journal}=studio.groundZerro.foundation.services;
  const auth={actor:'host',confirm:true};
  const privateJob=journal.schedule('- id: stage\n  agent: assistant\n  objective: private\n  maxSteps: 1',auth);
  await assert.rejects(restored.cancelSchedule(privateJob),/400/);
  const tick=()=>journal.dispatch({...auth,event:'studio-once'});
  assert.equal((await tick())[0].id,id);
  assert.equal(journal.inspect(id).state,'completed');
  assert.equal(journal.inspect(privateJob).state,'scheduled');
  assert.deepEqual(await tick(),[]);
  assert.equal(calls,1);
});
