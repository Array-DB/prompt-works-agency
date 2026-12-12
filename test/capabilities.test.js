import test from 'node:test';
import assert from 'node:assert/strict';
import {Agency, CapabilityRegistry, BlueprintGenerator} from '../src/agency/index.js';
function setup() {
 const agency = new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({id:'child',instructions:'Review text',tools:['read']})})}});
 for(const id of ['read','write']) agency.tools.register({id});
 agency.agents.register({id:'parent',instructions:'Review',tools:['read']});
 return {agency, registry:new CapabilityRegistry(agency)};
}
test('versioned dependencies compose immutably',()=>{
 const {registry:r}=setup(); r.register({id:'base',tools:['read']}); r.register({id:'review',requires:['base@1']});
 const c=r.compose('parent',['review@1'],{allowedTools:['read']}); assert.deepEqual(c.capabilities,['base@1','review@1']); assert.deepEqual(c.tools,['read']); assert.throws(()=>c.tools.push('write')); assert.throws(()=>r.register({id:'base'}));
});
test('permission ceilings deny by default and reject parent escalation',()=>{
 const {registry:r}=setup(); r.register({id:'base',tools:['read']}); r.register({id:'edit',tools:['write']}); assert.throws(()=>r.compose('parent',['base@1']),/denied/); assert.throws(()=>r.compose('parent',['edit@1'],{allowedTools:['write']}),/denied/);
});
test('dependency cycles, missing dependencies and conflicts rejected',()=>{
 const {registry:r}=setup(); r.register({id:'a',requires:['b@1']}); assert.throws(()=>r.compose('parent',['a@1']),/Unknown/); r.register({id:'b',requires:['a@1']}); assert.throws(()=>r.compose('parent',['a@1']),/cycle/); r.register({id:'c',conflicts:['d']}); r.register({id:'d'}); r.register({id:'d',version:2}); assert.throws(()=>r.compose('parent',['c@1','d@1']),/conflict/); assert.throws(()=>r.compose('parent',['d@1','d@2']),/version conflict/);
});
test('blueprint generator restricts proposals to selected composition',async()=>{
 const {agency,registry:r}=setup(); r.register({id:'review',tools:['read']}); r.register({id:'empty'}); const g=new BlueprintGenerator(agency,{allowedTools:['read']}); const {proposal}=await g.propose('parent','Review',{capabilityRegistry:r,capabilities:['review@1']}); assert.deepEqual(proposal.capabilities,['review@1']); await assert.rejects(g.propose('parent','Review',{capabilityRegistry:r,capabilities:['empty@1']}),/denied/);
});
