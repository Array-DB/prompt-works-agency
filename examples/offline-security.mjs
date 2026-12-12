// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Agency,AgentRuntime,SecurityPolicy,UsageBudget,TraceCollector,securityDiagnostics} from '../src/agency/index.js';
const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Offline task completed'})})}});
const policy=new SecurityPolicy({agents:['assistant'],maxSteps:2});
const budget=new UsageBudget({maxTokens:1000,maxMicroUSD:500});
const traces=new TraceCollector();
const runtime=new AgentRuntime(agency,{policy,onEvent:event=>traces.record(event)});
// Host reservation, not provider-enforced accounting.
budget.reserve({tokens:100,microUSD:50});
const task=await runtime.run('assistant','Offline security demonstration');
console.log(JSON.stringify({status:task.status,budget:budget.snapshot(),metrics:traces.metrics(),diagnostics:securityDiagnostics({policy,budget,traces})},null,2));
