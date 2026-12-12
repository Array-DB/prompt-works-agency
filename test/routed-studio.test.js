import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createResearchStudio,createAgencyClient} from '../src/agency/index.js';

const route=(id,capabilities=['text'])=>({id,provider:'loopback',model:id,capabilities,inputRate:1,outputRate:3});
async function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),'routed-'));
  const calls=[];
  const manager={selectStartup:x=>x,parseTarget:x=>x,complete:()=>assert.fail('unexpected fallback'),completeExact:async req=>{
    calls.push(req.model);
    if(req.model==='unavailable')throw Object.assign(Error('unavailable'),{status:503});
    return {text:'{"type":"finish","answer":"verified"}',provider:req.provider,model:req.model,usage:{input_tokens:10,output_tokens:5}};
  }};
  const routing={routes:[route('unavailable'),route('image',['image']),route('ready')],pins:{reviewer:'ready'},fallback:true};
  const token=crypto.randomUUID();
  let studio;
  async function close(){if(studio){await studio.server.close();await studio.close();}}
  t.after(async()=>{await close();rmSync(directory,{recursive:true,force:true});});
  return {calls,async open(){
    await close();
    studio=await createResearchStudio({schemaVersion:1},{directory,manager,token,routing});
    const {port}=await studio.server.listen();
    const baseUrl='http://127.0.0.1:'+port;
    return {foundation:studio.groundZerro.foundation,client:createAgencyClient({baseUrl,token}),
      overview:async()=> (await fetch(baseUrl+'/overview',{headers:{authorization:'Bearer '+token}})).json()};
  }};
}

test('Studio queue respects route capabilities, hard model pins and persistent accounting',async t=>{
  const f=await fixture(t);
  const {foundation,client,overview}=await f.open();
  const job=await client.submit('assistant','sensitive');
  for(let n=0;n<100&&(await client.get(job.id)).status==='running';n++)await new Promise(r=>setTimeout(r,5));
  assert.equal((await client.get(job.id)).result.answer,'verified');
  assert.deepEqual(f.calls,['unavailable','ready']);
  await foundation.gateway.run('reviewer','review');
  assert.deepEqual(f.calls,['unavailable','ready','ready']);
  const denied=await foundation.gateway.run('reviewer','review',{model:'unavailable'});
  assert.equal(denied.status,'failed');
  assert.equal(f.calls.length,3);
  const data=await overview();
  assert.equal(data.providers.length,3);
  assert.doesNotMatch(JSON.stringify(data),/sensitive/);
  const next=await f.open();
  const metrics=(await next.overview()).providerMetrics;
  assert.equal(metrics.find(m=>m.route==='ready').input,20);
  assert.equal(metrics.find(m=>m.route==='unavailable').estimatedUSD,null);
  await next.foundation.services.providers.probe('ready',async()=>false);
  assert.equal((await next.foundation.gateway.run('reviewer','test')).status,'failed');
  assert.equal(f.calls.length,3);
});

test('out-of-order graph uses durable journal after restart with host confirmation',async t=>{
  const f=await fixture(t);
  const {foundation}=await f.open();
  const stages=[{id:'review',agent:'reviewer',objective:'review',maxSteps:1,dependsOn:['work']},
    {id:'work',agent:'assistant',objective:'work',maxSteps:1}];
  const auth={actor:'operator',confirm:true};
  const {graph}=foundation.services;
  assert.throws(()=>graph.schedule(stages));
  const key=graph.schedule(stages,auth);
  const next=await f.open();
  const {journal,workflows}=next.foundation.services;
  const [result]=await journal.dispatch(auth);
  assert.equal(result.id,key);
  const report=await workflows.store.load(result.snapshotId);
  assert.deepEqual(report.stages.map(s=>s.id),['work','review']);
  assert.equal(report.status,'completed');
  assert.deepEqual(await journal.dispatch(auth),[]);
});
