import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {AgentRuntime,TaskStore,GovernancePolicy,AuditLog,RecoveryManager} from '../src/agency/index.js';
const agency = (run,invokeTool=async()=>1)=>({agents:{get:()=>({})},tools:{list:()=>[{id:'echo'}]},run,invokeTool});
const action={text:JSON.stringify({type:'tool',id:'echo',input:'secret'})};
test('policy denies tools before provider call',async()=>{
 const runtime=new AgentRuntime(agency(()=>assert.fail()),{policy:new GovernancePolicy()});
 await assert.rejects(runtime.run('assistant','test',{tools:['echo']}),/permission/);
});
test('policy caps step budget',async()=>{
 const runtime=new AgentRuntime(agency(async()=>action),{policy:new GovernancePolicy({allowedTools:['echo'],maxSteps:1})});
 assert.equal((await runtime.run('assistant','test',{tools:['echo']})).status,'exhausted');
});
test('elapsed budget prevents tool after slow provider',async()=>{
 const runtime=new AgentRuntime(agency(async()=>{await new Promise(r=>setTimeout(r,25));return action;},()=>assert.fail()));
 assert.equal((await runtime.run('assistant','test',{tools:['echo'],maxDurationMs:5})).status,'exhausted');
});
test('audit metadata and uncertain checkpoint inspection',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-gov-'));try{
 const store=new TaskStore(dir);const path=join(dir,'audit.jsonl');
 const controller=new AbortController();
 const runtime=new AgentRuntime(agency(async()=>action,()=>assert.fail()),{store,audit:new AuditLog(path),onEvent:e=>{if(e.type==='tool.pending')controller.abort();}});
 const task=await runtime.run('assistant','private objective',{tools:['echo'],signal:controller.signal});
 assert.equal(task.status,'cancelled');
 const recovery=await new RecoveryManager(store).inspect(task.id);assert.equal(recovery.uncertain,true);assert.equal(recovery.automaticReplay,false);
 const log=await readFile(path,'utf8');assert.equal(log.includes('secret'),false);assert.equal(log.includes('private objective'),false);assert.equal(log.trim().split('\n').length,3);
 }finally{await rm(dir,{recursive:true,force:true});}
});
