// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {OrganizationPolicy,createFoundation} from '../src/agency/index.js';

const step={agent:'reader',skill:'inspect@1',maxSteps:2};
const options={allowedTools:['read'],confirm:true,maxSteps:3};
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'procedure-'));
  const file=join(dir,'policy.db');
  const policy=new OrganizationPolicy(file);
  const registryFile=join(dir,'registry.db');
  const calls=[],tools=[],hosts=[];
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async request=>{
    calls.push(request);
    const prompt=JSON.parse(request.messages[0].content);
    return {text:JSON.stringify(prompt.availableTools.length&&!prompt.observations.length?
      {type:'tool',id:'read',input:{key:'task'}}:{type:'finish',answer:'verified'})};
  }};
  function open({initialize=true,validate=()=>true}={}){
    const f=createFoundation({schemaVersion:1,governance:{allowedTools:['read','write']}},
      {manager,agents:['assistant','reader'],organizationPolicy:policy,registryFile});
    hosts.push(f);
    f.agency.agents.register({id:'reader',instructions:'Inspect',tools:['read','write']});
    f.agency.tools.register({id:'read',validate,execute:value=>{tools.push(value);return 'ok';}});
    f.agency.tools.register({id:'write',validate:()=>true,execute:()=>assert.fail('write denied')});
    const {protocols,skills,procedures,capabilities}=f.services;
    if(initialize){
      capabilities.register({id:'reading',tools:['read']});
      protocols.register({id:'inspect',instructions:'Inspect. Request extra tools if needed.'});
      protocols.register({id:'report',instructions:'Summarize prior evidence.'});
      skills.register({id:'inspect',protocol:'inspect@1',capabilities:['reading@1']});
      skills.register({id:'report',protocol:'report@1'});
      procedures.register({id:'review',stages:[step,{agent:'assistant',skill:'report@1',maxSteps:1}]});
    }
    return f;
  }
  t.after(async()=>{for(const host of hosts)await host.close();policy.close();rmSync(dir,{recursive:true,force:true});});
  return {open,file,calls,tools,policy};
}

test('restart requires exact capability rebinding, live ceilings and explicit procedure approval',async t=>{
  const {open,calls,tools}=fixture(t);
  await open().close();
  const {services:{procedures,capabilities}}=open({initialize:false});
  const run=opts=>procedures.run('review@1','inspect',opts);
  await assert.rejects(run(options),/Unknown capability/);
  assert.throws(()=>capabilities.register({id:'reading',tools:['write']}),/mismatch/);
  capabilities.register({id:'reading',tools:['read']});
  await assert.rejects(run({...options,confirm:false}),/approval/);
  await assert.rejects(run({...options,maxSteps:2}),/budget/);
  await assert.rejects(run({...options,allowedTools:[]}),/denied/);
  assert.equal(calls.length,0);
  const report=await run(options);
  assert.equal(report.status,'completed');
  assert.equal(report.results.length,2);
  assert.equal(calls.length,3);
  assert.equal(tools.length,1);
  assert.deepEqual(JSON.parse(calls[0].messages[0].content).availableTools.map(t=>t.id),['read']);
  assert.deepEqual(JSON.parse(calls[2].messages[0].content).availableTools,[]);
  assert.equal(JSON.parse(JSON.parse(calls[2].messages[0].content).objective).previous,'verified');
});

test('second process publishes a durable denial during tool validation',async t=>{
  const {open,file,tools,policy}=fixture(t);
  const f=open({validate:async()=>{
    execFileSync(process.execPath,['--input-type=module','-e',`
      import {OrganizationPolicy} from './src/agency/index.js';
      const policy=new OrganizationPolicy(process.argv[1]);
      policy.deny('protocol','inspect@1',{confirm:true});
      policy.close();
    `,file]);
    return true;
  }});
  const result=await f.services.procedures.run('review@1','inspect',options);
  assert.equal(result.status,'failed');
  assert.equal(tools.length,0);
  assert.equal(policy.list().length,1);
  assert.throws(()=>f.services.skills.resolve('reader','inspect@1',options),/policy denied/);
});

test('denied future stage prevents any inference, host and agent calls obey shared policy',async t=>{
  const {open,policy,calls,tools}=fixture(t);
  const f=open();
  assert.throws(()=>policy.deny('agent','assistant'),/approval/);
  policy.deny('skill','report@1',{confirm:true});
  await assert.rejects(f.services.procedures.run('review@1','inspect',options),/policy denied/);
  policy.deny('tool','read',{confirm:true});
  assert.equal(f.agency.canInvokeTool('read','reader'),false);
  await assert.rejects(f.agency.invokeTool('read',{}),/policy denied/);
  await assert.rejects(f.gateway.run('reader','inspect',{tools:['read']}),/policy denied/);
  policy.deny('agent','reader',{confirm:true});
  await assert.rejects(f.agency.run('reader','inspect'),/policy denied/);
  assert.equal(calls.length+tools.length,0);
});

test('versioned procedures do not silently adopt new instructions or accept extra authority',async t=>{
  const {open,policy}=fixture(t);
  const {services:{protocols,skills,procedures}}=open();
  protocols.register({id:'inspect',version:2,instructions:'New instructions'});
  assert.equal(skills.resolve('reader','inspect@1',options).protocol.ref,'inspect@1');
  assert.throws(()=>procedures.register({id:'bad',stages:[{...step,tools:['write']}]}));
  assert.throws(()=>procedures.register({id:'review',stages:[step]}));
  const stop=new AbortController();
  stop.abort();
  await assert.rejects(procedures.run('review@1','inspect',{...options,signal:stop.signal}),{name:'AbortError'});
  policy.deny('procedure','review@1',{confirm:true});
  await assert.rejects(procedures.run('review@1','inspect',options),/policy denied/);
});
