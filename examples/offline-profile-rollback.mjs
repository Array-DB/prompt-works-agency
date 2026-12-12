// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Agency,AgentRuntime,CognitiveEngine,AgentMemoryStore,ExperienceEngine,LearningEngine,LessonEngine,LearningValidationEngine,AdaptiveProfiles} from '../src/agency/index.js';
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
  const validation=new LearningValidationEngine(registry);
  const report=await validation.validate('assistant',first.id,{criteria:[{id:'independent-check',check:lesson=>lesson.lesson.includes('independent calculation')}]});
  const profiles=new AdaptiveProfiles(agency,registry,{file:join(dir,'memory.db')});
  try {const firstProfile=profiles.approve('assistant',{lessonIds:[first.id],confirm:true});const cleared=profiles.approve('assistant',{lessonIds:[],confirm:true,expectedVersion:firstProfile.version});const restored=profiles.rollback('assistant',firstProfile.version,{confirm:true,expectedVersion:cleared.version});console.log(JSON.stringify({restored,history:profiles.history('assistant').map(p=>({version:p.version,lessons:p.guidance.length}))},null,2));} finally {profiles.close();}
 } finally {registry.close();}
} finally {store.close();rmSync(dir,{recursive:true,force:true});}
