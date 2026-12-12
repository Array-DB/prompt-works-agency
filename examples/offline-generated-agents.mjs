// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,BlueprintGenerator,GeneratedAgents,SpecializationRegistry,SnapshotStore} from '../src/agency/index.js';
const dir=await mkdtemp(join(tmpdir(),'agency-demo-'));
const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async ({messages})=>({text:JSON.parse(messages[0].content).task?JSON.stringify({id:'reviewer',instructions:'Review documentation',tools:[]}):JSON.stringify({type:'finish',answer:'Documentation reviewed'})})}});
const roles=new SpecializationRegistry();roles.register({id:'documentation',instructions:'Check clarity and accuracy'});
const engine=new GeneratedAgents(agency,new AgentRuntime(agency),{file:join(dir,'ledger.db'),allowedParents:['assistant'],specializations:roles});
try{const {proposal}=await new BlueprintGenerator(agency).propose('assistant','Create documentation specialist');engine.submit(proposal);const child=engine.create(proposal.id,{confirm:true,specialization:'documentation'});const {report}=await engine.evaluate(proposal.id,'Review documentation',{criteria:[{id:'review',check:t=>t.answer==='Documentation reviewed'}],store:new SnapshotStore(join(dir,'reports'))});engine.retire(proposal.id,{confirm:true});console.log(JSON.stringify({childId:child.childId,parentId:child.parentId,evaluation:report.status,checks:report.checks,lifecycle:engine.get(proposal.id).status,events:engine.events(proposal.id)},null,2));}finally{engine.close();await rm(dir,{recursive:true,force:true});}
