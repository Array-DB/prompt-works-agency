// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Agency,AgentRuntime,CognitiveEngine,AgentMemoryStore,ExperienceEngine,LearningEngine,LessonEngine} from '../src/agency/index.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agency-learning-'));
const actions=[{plan:['calculate']},{type:'finish',answer:'42'},{summary:'Check arithmetic independently.'}];
const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})}});
const store=new AgentMemoryStore(agency,{file:join(dir,'memory.db')});
try {
 const experience=new ExperienceEngine(new CognitiveEngine(agency,new AgentRuntime(agency)),store);
 await experience.run('assistant','Calculate 6 times 7',{criteria:[{id:'exact',description:'Exact arithmetic answer',check:t=>t.answer==='42'}]});
 const learning=new LearningEngine(experience);
 const proposals=await learning.propose('assistant',{analyze:evidence=>[{lesson:'Verify arithmetic against an independent calculation.',evidenceIds:evidence.map(e=>e.id)}]});
 const registry=new LessonEngine(experience,{file:join(dir,'memory.db')});
 try {
  const first=registry.register('assistant',proposals[0]);
  const second=registry.register('assistant',{...proposals[0],lesson:'Verify arithmetic twice.'},{previousId:first.id});
  registry.retire('assistant',first.id,{confirm:true});
  console.log(JSON.stringify(registry.list('assistant'),null,2));
 } finally {registry.close();}
} finally {store.close();rmSync(dir,{recursive:true,force:true});}
