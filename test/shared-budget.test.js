import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgency,AgentRuntime,AgentTeams,AgencyOrchestrator,DelegationEngine,SharedResourceBudget} from '../src/agency/index.js';
function setup(){
 const agency=createAgency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"ok"}'})}});
 const runtime=new AgentRuntime(agency);
 const team=new AgentTeams(agency).register({id:'team',members:[{agent:'assistant',role:'lead'},{agent:'developer',role:'dev'}]});
 return {agency,runtime,team};
}
test('shared reservations are atomic and bounded',()=>{const b=new SharedResourceBudget({maxSteps:3});b.reserve(2);assert.throws(()=>b.reserve(2));assert.throws(()=>b.reserve(-1));assert.equal(b.remainingSteps,1);});
test('runtime workflow and delegation share one budget without double charging',async()=>{const {agency,runtime,team}=setup();const b=new SharedResourceBudget({maxSteps:6});await runtime.run('assistant','test',{maxSteps:2,sharedBudget:b});const o=new AgencyOrchestrator(agency,runtime);assert.equal((await o.run('test',{stages:[{agent:'assistant',objective:'test',maxSteps:2}],sharedBudget:b})).status,'completed');const d=new DelegationEngine(runtime,team,{sharedBudget:b});const r=d.assign({from:'assistant',to:'developer',objective:'test',maxSteps:2});assert.equal((await d.execute(r.id)).status,'completed');assert.equal(b.remainingSteps,0);await assert.rejects(runtime.run('assistant','test',{maxSteps:1,sharedBudget:b}),/Shared budget/);});
test('expired shared budget rejects new allocations',async()=>{const b=new SharedResourceBudget({maxDurationMs:1});await new Promise(r=>setTimeout(r,15));assert.equal(b.remainingMs,0);assert.throws(()=>b.reserve(1));});
test('concurrent runtime calls cannot oversubscribe shared budget',async()=>{const {runtime}=setup();const b=new SharedResourceBudget({maxSteps:2});const results=await Promise.allSettled([runtime.run('assistant','a',{maxSteps:2,sharedBudget:b}),runtime.run('assistant','b',{maxSteps:2,sharedBudget:b})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(b.remainingSteps,0);});
