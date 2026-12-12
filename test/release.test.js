import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgency, AgentRuntime } from '../src/agency/index.js';
test('registered agent permissions cannot be expanded by mutating original array', async () => {
  const agency = createAgency({allowedTools:['extra']});
  const tools = [];
  const agent = agency.agents.register({id:'restricted',instructions:'Test',tools});
  tools.push('extra');
  assert.deepEqual(agent.tools, []);
  assert.throws(() => agent.tools.push('extra'));
  await assert.rejects(new AgentRuntime(agency).run(agent.id,'test',{tools:['extra']}), /Agent tool permission denied/);
});
test('public governance authorization rejects invalid budget inputs', async () => {
 const {GovernancePolicy}=await import('../src/agency/index.js');
 const policy=new GovernancePolicy();
 for(const args of [[[],NaN,100],[[],1,0],[null,1,100],[[],101,100]]) assert.throws(()=>policy.authorize(...args));
 assert.deepEqual(policy.authorize([],2,100),{maxSteps:2,maxDurationMs:100});
});
