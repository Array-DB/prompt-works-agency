import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentRuntime,AgencySupervisor,SnapshotStore} from '../src/agency/index.js';
function setup({store,fail=false}={}){
 const calls=[];
 const agency=createAgency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete:async req=>{calls.push(req);return {text:fail?'invalid':JSON.stringify({type:'finish',answer:'result '+calls.length})};}}});
 const supervisor=new AgencySupervisor(agency,new AgentRuntime(agency),{store});
 supervisor.registerTeam({id:'g0',members:[{agent:'assistant',role:'lead'},{agent:'developer',role:'dev'},{agent:'reviewer',role:'review'}]});
 return {supervisor,calls};
}
const stages=[{from:'assistant',to:'developer',objective:'design',maxSteps:2},{from:'developer',to:'reviewer',objective:'review',maxSteps:2}];
test('supervisor integrates delegation, messages and shared accounting',async()=>{const {supervisor,calls}=setup();const r=await supervisor.run('g0','design',{stages,maxSteps:4});assert.equal(r.status,'completed');assert.equal(r.delegations[1].parentId,r.delegations[0].id);assert.equal(r.messages[0].body,'result 1');assert.match(JSON.stringify(calls[1]),/result 1/);assert.equal(r.resources.remainingSteps,0);});
test('supervisor validates entire chain before inference',async()=>{const {supervisor,calls}=setup();await assert.rejects(supervisor.run('g0','design',{stages,maxSteps:3}));await assert.rejects(supervisor.run('g0','design',{stages:[stages[0],{...stages[1],from:'assistant'}]}));assert.equal(calls.length,0);});
test('supervisor stops on failed task and pre-cancellation',async()=>{const {supervisor,calls}=setup({fail:true});assert.equal((await supervisor.run('g0','design',{stages})).status,'failed');assert.equal(calls.length,1);const c=new AbortController();c.abort();assert.equal((await supervisor.run('g0','design',{stages,signal:c.signal})).status,'cancelled');assert.equal(calls.length,1);});
test('supervisor persists final report for inspection',async()=>{const dir=await mkdtemp(join(tmpdir(),'agency-team-'));try{const store=new SnapshotStore(dir);const {supervisor}=setup({store});const r=await supervisor.run('g0','design',{stages});const saved=await store.load(r.snapshotId);assert.equal(saved.id,r.id);assert.equal(saved.status,'completed');assert.equal(saved.messages.length,1);}finally{await rm(dir,{recursive:true,force:true});}});
