// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {randomUUID} from 'node:crypto';
import {AgentRuntime} from './runtime.js';
import {SharedResourceBudget} from './governance.js';
import {SnapshotStore} from './persistence.js';

// Host-controlled, tool-free paired evaluation. Never changes profiles.
export class AdaptiveEvaluator {
  #runtime; #store;
  constructor(runtime,{store}={}) {
    if (!(runtime instanceof AgentRuntime) || (store!==undefined && !(store instanceof SnapshotStore))) throw new TypeError('Invalid evaluator configuration');
    this.#runtime=runtime; this.#store=store;
  }
  async compare(agent,objective,{criteria,maxSteps=8,maxDurationMs=30000,signal,provider,model}={}) {
    if(typeof objective!=='string'||!objective.trim()||objective.length>16000) throw new TypeError('Invalid objective');
    if(!Array.isArray(criteria)||criteria.length<1||criteria.length>20||Array.from(criteria).some(c=>typeof c?.id!=='string'||!c.id.trim()||c.id.length>200||typeof c.check!=='function')||new Set(criteria.map(c=>c.id)).size!==criteria.length) throw new TypeError('Invalid criteria');
    if(!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>50) throw new RangeError('Invalid per-arm step budget');
    const checks=criteria.map(({id,check})=>({id,check}));
    const budget=new SharedResourceBudget({maxSteps:maxSteps*2,maxDurationMs});
    const profile=this.#runtime.adaptiveProfiles?.get(agent);
    if(!profile) throw new Error('No approved adaptive profile');
    const report={schema:1,id:randomUUID(),agent,objective,profileVersion:profile.version,lessonIds:profile.guidance.map(l=>l.id),status:'inconclusive',arms:{},recommendation:'reevaluate'};
    const stopped=()=>signal?.aborted?'cancelled':budget.remainingMs<1?'exhausted':null;
    const current=()=>JSON.stringify(this.#runtime.adaptiveProfiles.get(agent))===JSON.stringify(profile);
    try {
      for(const mode of ['baseline','adaptive']) {
        if(stopped()){report.status=stopped();break;}
        if(!current())throw new Error('Profile changed');
        const task=await this.#runtime.run(agent,objective,{adaptive:mode==='adaptive',tools:[],memory:false,maxSteps,maxDurationMs,sharedBudget:budget,signal,provider,model});
        const arm={taskId:task.id,status:task.status,checks:[]};report.arms[mode]=arm;
        if(stopped()){report.status=stopped();break;}
        if(task.status!=='completed'||!current()||(mode==='adaptive'&&task.adaptive?.version!==profile.version))break;
        for(const criterion of checks){
          if(stopped())break;
          const passed=(await criterion.check(structuredClone(task),{signal}))===true;
          arm.checks.push({id:criterion.id,passed});
        }
        if(stopped()){report.status=stopped();break;}
        if(!current())throw new Error('Profile changed');
        arm.score=arm.checks.filter(c=>c.passed).length;
      }
      if(!stopped()&&current()&&Object.values(report.arms).length===2&&Object.values(report.arms).every(a=>a.score!==undefined)){
        const b=report.arms.baseline,a=report.arms.adaptive;
        // A lost passing criterion is a regression even if another criterion improves.
        const lost=b.checks.some((c,i)=>c.passed&&!a.checks[i].passed);
        report.status=lost?'regressed':a.score>b.score?'improved':'unchanged';
        report.recommendation=lost?'consider-rollback':report.status==='improved'?'retain':'reevaluate';
      }
    } catch {report.status=stopped()??'inconclusive';report.recommendation='reevaluate';}
    if(stopped()){report.status=stopped();report.recommendation='reevaluate';}
    report.resources=budget.snapshot();report.finishedAt=new Date().toISOString();
    const snapshotId=this.#store?await this.#store.save(report):null;
    return {report,snapshotId};
  }
}
