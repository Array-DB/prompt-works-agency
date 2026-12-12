// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,BenchmarkRegistry,ExperimentEngine,ResearchRegistry,SnapshotStore} from '../src/agency/index.js';
const dir=await mkdtemp(join(tmpdir(),'research-demo-'));
try {
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})}});
 const benchmarks=new BenchmarkRegistry();benchmarks.register({id:'arithmetic',cases:[{id:'multiply',objective:'6 times 7',check:t=>t.answer==='42'}]});
 const store=new SnapshotStore(dir),engine=new ExperimentEngine(new AgentRuntime(agency),benchmarks,{store});
 const a=await engine.run('assistant','arithmetic@1',{repeats:3}),b=await engine.run('assistant','arithmetic@1',{repeats:3});
 console.log(JSON.stringify({metrics:a.report.metrics,comparison:await new ResearchRegistry(store).compare(a.snapshotId,b.snapshotId)},null,2));
} finally {await rm(dir,{recursive:true,force:true});}
