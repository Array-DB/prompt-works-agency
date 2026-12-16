// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Experimental research composition. Trusted host, explicit approval, no AGI claim.
import {networkFor} from '../engine/network.js';
import {join,resolve} from 'node:path';
import {claimDirectory} from './ownership.js';
import {AgentDirectory} from './agent-directory.js';
import {createFoundation} from './foundation.js';
import {AgentMemoryStore} from './memory.js';
import {MemoryEngine} from './memory-engine.js';
import {CognitiveEngine} from './cognition.js';
import {ExperienceEngine} from './experience.js';
import {LearningEngine} from './learning.js';
import {LessonEngine} from './lessons.js';
import {LearningValidationEngine} from './learning-validation.js';
import {AdaptiveProfiles} from './adaptive-profiles.js';
import {BlueprintGenerator} from './blueprint-generator.js';
import {BenchmarkRegistry,ExperimentEngine,ResearchRegistry} from './research.js';
import {KnowledgeBase,augmentKnowledge} from './knowledge-skills.js';
import {SnapshotStore} from './persistence.js';

export async function createGroundZerro(config,{directory,embeddingProvider,retention,memoryKey,migrateMemory,...options}={}) {
  if(typeof directory!=='string'||!directory.trim())throw new TypeError('Persistent research directory required');
  const root=resolve(directory), resources=[];
  const reports=new SnapshotStore(join(root,'workflow-reports'));
  const owner=claimDirectory(root);
  let foundation;
  try {foundation=createFoundation(config,{...options,providerFile:join(root,'providers.db'),workflowFile:join(root,'workflows.db'),registryFile:join(root,'definitions.db'),traceFile:join(root,'traces.db'),lifecycleFile:join(root,'agents.db'),queueFile:join(root,'tasks.db'),workflowStore:reports,workflowCheckpointStore:new SnapshotStore(join(root,'workflow-checkpoints'))});} catch(error){owner.close();throw error;}
  let closing, closed=false; const active=new Set();
  const ensure=()=>{if(closed)throw new Error('Research foundation closed');};
  const own=x=>{resources.push(x);return x;};
  const track=fn=>async(...args)=>{ensure();const p=Promise.resolve().then(()=>fn(...args));active.add(p);try{return await p;}finally{active.delete(p);}};
  try {
    const directoryService=own(new AgentDirectory(foundation,{file:join(root,'directory.db')}));
    const memoryEngine=own(new MemoryEngine(foundation.agency,foundation.services.teams,{directory:root,provider:embeddingProvider,retention,memoryKey,migrateMemory,guard:id=>foundation.gateway.assertActive(id)}));
    const memory=memoryEngine.private;
    const knowledge=own(new KnowledgeBase(join(root,'knowledge.db')));
    const snapshots=new SnapshotStore(join(root,'reports'));
    const cognition=new CognitiveEngine(foundation.agency,foundation.gateway,{store:snapshots});
    const experience=new ExperienceEngine(cognition,memory);
    const lessons=own(new LessonEngine(experience,{file:join(root,'lessons.db'),guard:id=>foundation.gateway.assertActive(id)}));
    const profiles=own(new AdaptiveProfiles(foundation.agency,lessons,{file:join(root,'profiles.db')}));
    foundation.configureIntelligence({memory,profiles});
    const learning=new LearningEngine(experience), validation=new LearningValidationEngine(lessons);
    const generator=new BlueprintGenerator(foundation.agency,{allowedTools:[]});
    const proposals=new WeakSet();
    const benchmarks=new BenchmarkRegistry(), experiments=new ExperimentEngine(foundation.gateway,benchmarks,{store:snapshots});
    const check=id=>{ensure();foundation.gateway.assertActive(id);};
    let exchange;
    const stores=new Map(),tokens=new Set(),pending=new WeakSet();
    function createDataServer({agent,token,writable=false}={}){
      check(agent);
      if(typeof writable!=='boolean'||tokens.has(token)||!/^[a-z][a-z0-9-]{0,63}$/.test(agent))throw Error('Invalid data binding');
      if(!stores.has(agent))stores.set(agent,own(new KnowledgeBase(join(root,'knowledge-'+agent+'.db'))));
      exchange??=own(new AgentMemoryStore(foundation.agency,{file:join(root,'exchange.db'),memoryKey,migrateMemory}));
      const dataScope={memory:exchange.forAgent(agent),knowledge:stores.get(agent),guard:()=>check(agent),writable};
      const server=foundation.createServer({token,dataScope});
      tokens.add(token);
      return server;
    }
    return Object.freeze({foundation,createDataServer,network:agent=>{check(agent);return networkFor(root,agent,check);},agents:directoryService,workflowSummaries:track(()=>reports.workflowSummaries()),memory,memoryEngine,knowledge,lessons,profiles,benchmarks,research:new ResearchRegistry(snapshots),
      retrieveKnowledge:track((query,opts)=>augmentKnowledge(knowledge,query,opts)),
      runWithKnowledge:track(async(agent,objective,{retrieval={},requireCitations=false,...opts}={})=>{
        foundation.gateway.assertActive(agent);
        if(typeof requireCitations!=='boolean'||(opts.tools!==undefined&&(!Array.isArray(opts.tools)||opts.tools.length)))throw Error('Knowledge requests are tool-free');
        const evidence=await augmentKnowledge(knowledge,objective,{...retrieval,signal:opts.signal});
        foundation.gateway.assertActive(agent);
        if(requireCitations&&!evidence.sources.length)throw Error('Missing citation evidence');
        const report=await foundation.gateway.run(agent,evidence.prompt,requireCitations?{...opts,tools:[],outputMode:"citation"}:{...opts,tools:[]});
        foundation.gateway.assertActive(agent);
        if(requireCitations===true && report.status==='completed'){
          const citations=knowledge.citations(report.answer,evidence.sources);
          return {report,sources:evidence.sources,citations};
        }
        return {report,sources:evidence.sources};
      }),
      cognitive:track((agent,objective,opts)=>experience.run(agent,objective,opts)),
      proposeLessons:track(async(agent,opts)=>{
        check(agent);
        const items=await learning.propose(agent,opts);
        check(agent);
        for(const item of items)pending.add(item);
        return items;
      }),
      registerLesson(agent,item,{confirm=false}={}){
        check(agent);
        if(confirm!==true||!pending.has(item))throw Error('Reviewed proposal required');
        const result=lessons.register(agent,item);
        pending.delete(item);
        return result;
      },
      validateLesson:track((agent,id,opts)=>{check(agent);return validation.validate(agent,id,{...opts,beforeRecord:()=>check(agent)});}),
      proposeAgent:track(async(parent,objective,opts)=>{check(parent);const {proposal}=await generator.propose(parent,objective,opts);check(parent);proposals.add(proposal);return proposal;}),
      approveAgent(proposal,{confirm=false}={}){ensure();if(confirm!==true||!proposals.has(proposal))throw new Error('Known proposal and host approval required');check(proposal.parentId);const result=foundation.services.lifecycle.create(proposal.blueprint);proposals.delete(proposal);return result;},
      experiment:track((agent,ref,opts)=>experiments.run(agent,ref,opts)),
      close(){if(closing)return closing;closed=true;closing=(async()=>{try{await Promise.allSettled([...active]);await foundation.close();}finally{try{for(const r of resources.reverse())await r.close();}finally{owner.close();}}})();return closing;}
    });
  }catch(e){try{await foundation.close();}finally{try{for(const r of resources.reverse())await r.close();}finally{owner.close();}}throw e;}
}
