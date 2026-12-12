import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,indexProject,scaffoldProject,WorkflowEngine,SnapshotStore} from '../src/agency/index.js';
const dir=await mkdtemp(join(tmpdir(),'agency-demo-'));
try {
 const project=await scaffoldProject(dir,'demo',{confirm:true});
 const index=await indexProject(project.root);
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Simulated review complete'})})}});
 const engine=new WorkflowEngine(new AgentRuntime(agency),{store:new SnapshotStore(join(dir,'reports'))});
 const {report}=await engine.run([{id:'review',agent:'assistant',objective:'Review project',maxSteps:1,approval:true},{id:'tests',agent:'developer',objective:'Suggest tests',maxSteps:1,dependsOn:['review']}],{approve:()=>true});
 console.log(JSON.stringify({indexed:index.files.length,workflow:report.status,stages:report.stages.map(s=>s.status),resources:report.resources},null,2));
} finally {await rm(dir,{recursive:true,force:true});}
