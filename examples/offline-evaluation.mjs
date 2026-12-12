// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {createAgency,AgentRuntime,AgencySupervisor,CollaborativeEvaluator} from '@prompt-works/agency';
let calls=0;
const agency=createAgency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:`Simulated result ${++calls}`})})}});
const supervisor=new AgencySupervisor(agency,new AgentRuntime(agency));
supervisor.registerTeam({id:'ground-zerro',members:[{agent:'assistant',role:'lead'},{agent:'developer',role:'developer'},{agent:'reviewer',role:'reviewer'}]});
const report=await supervisor.run('ground-zerro','Design a modular framework',{maxSteps:4,stages:[{from:'assistant',to:'developer',objective:'Propose architecture',maxSteps:2},{from:'developer',to:'reviewer',objective:'Review architecture',maxSteps:2}]});
console.log(JSON.stringify(report,null,2));
if(report.status!=='completed')process.exitCode=1;
const evaluation=await new CollaborativeEvaluator().evaluate(report,{criteria:[{id:'two-completed',check:r=>r.delegations.length===2&&r.delegations.every(d=>d.status==='completed')},{id:'handoff',check:r=>r.messages.length===1&&r.messages[0].body==='Simulated result 1'}]});
console.log(JSON.stringify(evaluation,null,2));
if(evaluation.status!=='accepted')process.exitCode=1;
