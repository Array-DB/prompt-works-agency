// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-defined, bounded, tool-free benchmark experiments.
import {randomUUID, createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {SharedResourceBudget} from './governance.js';
const validId = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(x);
const bounded = (x,n) => Number.isSafeInteger(x)&&x>=1&&x<=n;
export class BenchmarkRegistry {
  #suites = new Map();
  register({id,version=1,cases}) {
    if(!validId(id)||!bounded(version,1000000)||!Array.isArray(cases)||!bounded(cases.length,20)||!Array.from(cases).every(c=>validId(c?.id)&&typeof c.objective==='string'&&c.objective.trim()&&c.objective.length<=16000&&typeof c.check==='function')||new Set(cases.map(c=>c.id)).size!==cases.length) throw new Error('Invalid benchmark');
    const ref=`${id}@${version}`; if(this.#suites.has(ref))throw new Error('Benchmark already registered');
    const suite=Object.freeze({ref,cases:Object.freeze(cases.map(c=>Object.freeze({id:c.id,objective:c.objective,check:c.check})))});this.#suites.set(ref,suite);return suite;
  }
  get(ref){const suite=this.#suites.get(ref);if(!suite)throw new Error('Unknown benchmark');return suite;}
}
export function researchMetrics(results,planned){
  const passed=results.filter(r=>r.status==='passed').length;
  return {planned,attempted:results.length,passed,completed:results.filter(r=>['passed','rejected','check-error'].includes(r.status)).length,successRate:passed/planned,elapsedMs:results.reduce((n,r)=>n+r.elapsedMs,0)};
}
export class ExperimentEngine {
  constructor(runtime,benchmarks,{store}={}){this.runtime=runtime;this.benchmarks=benchmarks;this.store=store;}
  async run(agent,ref,{repeats=1,maxSteps=2,maxDurationMs=30000,provider,model,signal}={}){
    const suite=this.benchmarks.get(ref);this.runtime.agency.agents.get(agent);
    const planned=suite.cases.length*repeats;
    if(!bounded(repeats,5)||!bounded(maxSteps,100)||!bounded(planned*maxSteps,100)||!bounded(maxDurationMs,300000))throw new Error('Invalid experiment budget');
    const budget=new SharedResourceBudget({maxSteps:planned*maxSteps,maxDurationMs});const results=[];let status='completed';
    const profile=this.runtime.agency.agents.get(agent);
    const configuration={agent,benchmark:ref,repeats,maxSteps,maxDurationMs,provider:provider??profile.provider??null,model:model??profile.model??null,cases:suite.cases.map(c=>({id:c.id,objective:c.objective}))};
    const fingerprint=createHash('sha256').update(JSON.stringify(configuration)).digest('hex');
    outer: for(let repeat=1;repeat<=repeats;repeat++)for(const c of suite.cases){
      if(signal?.aborted||budget.remainingMs<=0){status=signal?.aborted?'cancelled':'exhausted';break outer;}
      const start=performance.now();let outcome,taskId=null;
      try{const task=await this.runtime.run(agent,c.objective,{maxSteps,maxDurationMs:Math.max(1,Math.floor(budget.remainingMs)),sharedBudget:budget,tools:[],memory:false,adaptive:false,provider,model,signal});taskId=task.id;outcome=task.status;if(outcome==='completed'){try{outcome=await c.check(structuredClone(task))===true?'passed':'rejected';}catch{outcome='check-error';}}}catch{outcome='execution-error';}
      if(signal?.aborted||budget.remainingMs<=0){status=signal?.aborted?'cancelled':'exhausted';outcome=status;}
      results.push({caseId:c.id,repeat,taskId,status:outcome,elapsedMs:Math.round(performance.now()-start)});if(status!=='completed')break outer;
    }
    const report={schema:1,id:randomUUID(),configuration,fingerprint,status,results,metrics:researchMetrics(results,planned),resources:budget.snapshot(),finishedAt:new Date().toISOString()};
    return {report,snapshotId:this.store?await this.store.save(report):null};
  }
}
export class ResearchRegistry {
  constructor(store){this.store=store;}
  async load(id){const r=await this.store.load(id);if(r?.schema!==1||!r.configuration||!Array.isArray(r.results)||!r.metrics||typeof r.fingerprint!=='string')throw new Error('Invalid research report');return r;}
  async compare(a,b){const [baseline,candidate]=await Promise.all([this.load(a),this.load(b)]);const comparable=r=>JSON.stringify([r.configuration.benchmark,r.configuration.cases,r.configuration.repeats,r.configuration.maxSteps,r.configuration.maxDurationMs]);if(comparable(baseline)!==comparable(candidate)||baseline.status!=='completed'||candidate.status!=='completed')throw new Error('Incompatible experiments');return {baseline:baseline.id,candidate:candidate.id,successRateDelta:candidate.metrics.successRate-baseline.metrics.successRate,elapsedMsDelta:candidate.metrics.elapsedMs-baseline.metrics.elapsedMs};}
}
