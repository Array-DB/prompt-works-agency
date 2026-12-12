import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency, AgentFactory, BlueprintGenerator, SnapshotStore} from '../src/agency/index.js';
const candidate = {id:'specialist',instructions:'Review documentation.',tools:['read']};
function setup(response = candidate) {
  const agency = new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(response)})}});
  for (const id of ['read','write','other']) agency.tools.register({id});
  agency.agents.register({id:'parent',instructions:'Propose specialists.',tools:['read','write']});
  return agency;
}
test('proposal is immutable, persisted, and does not instantiate or register', async()=>{
  const agency=setup(); const factory=new AgentFactory(agency,{allowedTools:['read']});
  const dir=await mkdtemp(join(tmpdir(),'blueprint-'));
  try {
    const store=new SnapshotStore(dir);
    const {proposal,snapshotId}=await new BlueprintGenerator(agency,{allowedTools:['read'],store}).propose('parent','Review docs');
    assert.equal(proposal.status,'proposed'); assert.equal(proposal.parentId,'parent');
    assert.deepEqual(await store.load(snapshotId),proposal);
    assert.throws(()=>proposal.blueprint.tools.push('write'));
    assert.equal(factory.list().length,0); assert.equal(agency.agents.list().length,4);
    factory.register(proposal.blueprint); assert.equal(factory.create('specialist').instructions,candidate.instructions);
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('parent and host capability ceilings both apply',async()=>{
  for (const tool of ['write','other']) {
    const agency=setup({...candidate,tools:[tool]});
    await assert.rejects(new BlueprintGenerator(agency,{allowedTools:['read','other']}).propose('parent','Review'),/capability denied/);
  }
  await assert.rejects(new BlueprintGenerator(setup()).propose('parent','Review'),/capability denied/);
});
test('invalid proposals and unknown parents are rejected',async()=>{
  for (const response of [null,{...candidate,extra:true},{...candidate,tools:['read','read']},{...candidate,instructions:''}]) await assert.rejects(new BlueprintGenerator(setup(response)).propose('parent','Review'),/Invalid blueprint/);
  await assert.rejects(new BlueprintGenerator(setup()).propose('missing','Review'),/Unknown id/);
});
test('cancellation during inference prevents proposal persistence',async()=>{
  const controller=new AbortController(); let saves=0;
  const agency=setup(); agency.run=async()=>{controller.abort();return {text:JSON.stringify(candidate)};};
  const generator=new BlueprintGenerator(agency,{allowedTools:['read'],store:{save:async()=>{saves++;}}});
  await assert.rejects(generator.propose('parent','Review',{signal:controller.signal}),{name:'AbortError'});
  assert.equal(saves,0);
});
