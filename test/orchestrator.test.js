import test from 'node:test';
import assert from 'node:assert/strict';
import { createAgency, AgentRuntime, AgencyOrchestrator } from '../src/agency/index.js';
function setup(responses) {
  const calls=[];
  const agency=createAgency({manager:{selectStartup:()=> 'mock:demo',parseTarget:()=>({provider:'mock',model:'demo'}),complete:async request=>{calls.push(request);return {text:JSON.stringify(responses.shift())};}}});
  return {calls, orchestrator:new AgencyOrchestrator(agency,new AgentRuntime(agency))};
}
const stages=[{agent:'assistant',objective:'Research',maxSteps:2},{agent:'reviewer',objective:'Review',maxSteps:2}];
test('sequential agents receive previous results',async()=>{const {calls,orchestrator}=setup([{type:'finish',answer:'evidence'},{type:'finish',answer:'reviewed'}]);const r=await orchestrator.run('Research',{stages,maxSteps:4});assert.equal(r.status,'completed');assert.equal(r.results.length,2);assert.match(calls[1].messages[0].content,/evidence/);});
test('rejects excessive allocations before inference',async()=>{const {calls,orchestrator}=setup([]);await assert.rejects(orchestrator.run('Research',{stages,maxSteps:3}),/allocations/);assert.equal(calls.length,0);});
test('fails fast on unauthorized tool action',async()=>{const {calls,orchestrator}=setup([{type:'tool',id:'shell',input:{}}]);const r=await orchestrator.run('Research',{stages});assert.equal(r.status,'failed');assert.equal(calls.length,1);});
test('pre-aborted workflow never calls provider',async()=>{const {calls,orchestrator}=setup([]);const c=new AbortController();c.abort();const r=await orchestrator.run('Research',{stages,signal:c.signal});assert.equal(r.status,'cancelled');assert.equal(calls.length,0);});
