// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Deterministic SDK demonstration; no network or API key required.
import { createAgency, AgentFactory, AgentRuntime, CognitiveEngine, GovernancePolicy } from '@prompt-works/agency';
const responses = [{plan:['Return the verified answer']},{type:'finish',answer:'42'},{summary:'Simulated provider; no live inference.'}];
const manager = {selectStartup:()=> 'mock:demo',parseTarget:()=>({provider:'mock',model:'demo'}),complete:async()=>({text:JSON.stringify(responses.shift()),provider:'mock',model:'demo'})};
const agency = createAgency({manager});
const factory = new AgentFactory(agency);
factory.register({id:'demo',instructions:'Follow the JSON protocol.',tools:[]});
const agent = factory.create('demo');
const runtime = new AgentRuntime(agency,{policy:new GovernancePolicy({maxSteps:3})});
const engine = new CognitiveEngine(agency,runtime);
const report = await engine.run(agent.id,'Return 42',{criteria:[{id:'answer',description:'Answer equals 42',check:task=>task.answer==='42'}]});
console.log(JSON.stringify(report,null,2));
if(report.status!=='accepted') process.exitCode=1;
