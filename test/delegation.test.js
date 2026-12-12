import test from 'node:test';
import assert from 'node:assert/strict';
import {DelegationEngine,createAgency,AgentTeams,AgentRuntime} from '../src/agency/index.js';
function setup(options={}){
 const agency=createAgency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'done'})})}});
 const team=new AgentTeams(agency).register({id:'team',members:[{agent:'assistant',role:'lead'},{agent:'developer',role:'dev'},{agent:'reviewer',role:'review'}]});
 return new DelegationEngine(new AgentRuntime(agency),team,options);
}
const root={from:'assistant',to:'developer',objective:'test',maxSteps:2};
test('delegation executes and links completed parent',async()=>{const e=setup();const r=e.assign(root);assert.equal((await e.execute(r.id)).status,'completed');const c=e.assign({from:'developer',to:'reviewer',objective:'review',parentId:r.id});assert.equal(c.depth,2);assert.equal(c.parentId,r.id);await assert.rejects(e.execute(r.id));});
test('delegation rejects outsiders, pending parents and excess budget',()=>{const e=setup({maxSteps:2});assert.throws(()=>e.assign({...root,to:'outsider'}));const r=e.assign(root);assert.throws(()=>e.assign({...root,parentId:r.id}));assert.throws(()=>e.assign(root),/budget/);assert.equal(e.remainingSteps,0);});
test('delegation enforces depth and protects records',async()=>{const e=setup({maxDepth:1});const r=e.assign(root);r.to='outsider';await e.execute(r.id);assert.equal(e.list()[0].to,'developer');assert.throws(()=>e.assign({from:'developer',to:'reviewer',objective:'review',parentId:r.id}),/depth/);});
test('delegation respects cancellation',async()=>{const e=setup();const r=e.assign(root);assert.equal((await e.execute(r.id,{signal:AbortSignal.abort()})).status,'cancelled');});
