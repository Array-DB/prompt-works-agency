// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Agency,AgentRuntime,CognitiveEngine,AgentMemoryStore,ExperienceEngine} from '../src/agency/index.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agency-experience-'));
const actions=[{plan:['calculate']},{type:'finish',answer:'42'},{summary:'Check arithmetic independently.'}];
const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})}});
const store=new AgentMemoryStore(agency,{file:join(dir,'memory.db')});
try {
 const engine=new ExperienceEngine(new CognitiveEngine(agency,new AgentRuntime(agency)),store);
 const result=await engine.run('assistant','Calculate 6 times 7',{criteria:[{id:'arithmetic',description:'Exact arithmetic result',check:task=>task.answer==='42'}]});
 console.log(JSON.stringify({status:result.report.status,evidence:JSON.parse(result.experience.content),recalled:engine.recall('assistant').length},null,2));
} finally {store.close();rmSync(dir,{recursive:true,force:true});}
