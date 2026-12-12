// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Agency, BlueprintGenerator, AgentFactory} from '../src/agency/index.js';
// Deterministic provider: no credentials or network needed.
const agency = new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({id:'documentation-reviewer',instructions:'Review supplied documentation for clarity.',tools:[]})})}});
const generator = new BlueprintGenerator(agency);
const {proposal} = await generator.propose('assistant','Create a documentation review specialist.');
// Explicit host decision in this demonstration only.
const factory = new AgentFactory(agency);
factory.register(proposal.blueprint);
const agent = factory.create(proposal.blueprint.id);
console.log(JSON.stringify({proposal,approvedAgent:agent.id},null,2));
