import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgency,AgentRuntime,AgencySupervisor,CollaborativeEvaluator,SnapshotStore} from '../src/agency/index.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const stages=[{from:'assistant',to:'developer',objective:'design',maxSteps:2},{from:'developer',to:'reviewer',objective:'review',maxSteps:2}];
function setup(complete,store){
 const agency=createAgency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete}});
 const supervisor=new AgencySupervisor(agency,new AgentRuntime(agency),{store});
 supervisor.registerTeam({id:'g0',members:[{agent:'assistant',role:'lead'},{agent:'developer',role:'dev'},{agent:'reviewer',role:'review'}]});return supervisor;
}
const finish=answer=>({text:JSON.stringify({type:'finish',answer})});
test('persisted collaborative report passes independent acceptance checks',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-rc-'));try{const store=new SnapshotStore(dir);const s=setup(async()=>finish('42'),store);const r=await s.run('g0','design',{stages,maxSteps:4});const saved=await store.load(r.snapshotId);const e=await new CollaborativeEvaluator().evaluate(saved,{criteria:[{id:'chain',check:x=>x.delegations[1].parentId===x.delegations[0].id},{id:'budget',check:x=>x.resources.remainingSteps===0},{id:'answer',check:x=>x.delegations[1].task.answer==='42'}]});assert.equal(e.status,'accepted');}finally{await rm(dir,{recursive:true,force:true});}
});
test('model tool request cannot escape tool-free collaboration',async()=>{let calls=0;const s=setup(async()=>{calls++;return {text:JSON.stringify({type:'tool',id:'shell',input:{}})};});const r=await s.run('g0','design',{stages});assert.equal(r.status,'failed');assert.equal(calls,1);const e=await new CollaborativeEvaluator().evaluate(r,{criteria:[{id:'never',check:()=>{throw Error('unexpected');}}]});assert.equal(e.status,'not-evaluated');});
test('inconsistent completed reports are rejected before criteria run',async()=>{let calls=0;for(const delegations of [[],[null],[{status:'failed'}]])await assert.rejects(new CollaborativeEvaluator().evaluate({schema:1,id:'demo',status:'completed',delegations,messages:[]},{criteria:[{id:'check',check:()=>{calls++;return true;}}]}),TypeError);assert.equal(calls,0);});
test('cancellation during inference prevents subsequent delegation',async()=>{const c=new AbortController();let calls=0;const s=setup(async()=>{calls++;c.abort();return finish('late');});const r=await s.run('g0','design',{stages,signal:c.signal});assert.equal(r.status,'cancelled');assert.equal(calls,1);});
