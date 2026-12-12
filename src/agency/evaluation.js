// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {Worker} from 'node:worker_threads';
import { performance } from 'node:perf_hooks';

// A trusted checker can cooperate via its signal. A stalled promise must not
// prevent deadline enforcement. Synchronous host code still runs in-process.
async function boundedCheck(check,report,deadline,signal){
  const timerController=new AbortController();
  const combined=signal?AbortSignal.any([signal,timerController.signal]):timerController.signal;
  let timer,abort;
  try {
    const interrupted=new Promise((_,reject)=>{
      abort=()=>reject(combined.reason);
      combined.addEventListener('abort',abort,{once:true});
    });
    const expire=()=>{
      const remaining=deadline-performance.now();
      if(remaining<=0)timerController.abort();
      else timer=setTimeout(expire,Math.min(2147483647,Math.ceil(remaining)));
    };
    expire();
    const evaluation=Promise.resolve().then(()=>{
      combined.throwIfAborted();
      return check(report,{signal:combined});
    });
    return await Promise.race([interrupted,evaluation]);
  } finally {
    clearTimeout(timer);
    combined.removeEventListener('abort',abort);
  }
}

// Trusted host checks only. Model output never supplies executable criteria.
export class CollaborativeEvaluator {
  async evaluate(report, {criteria, signal, maxDurationMs=30000}={}) {
    if (!Array.isArray(criteria) || !criteria.length || criteria.length>20 || criteria.some(c=>typeof c?.id!=='string'||!c.id.trim()||typeof c.check!=='function') || new Set(criteria.map(c=>c.id)).size!==criteria.length) throw new TypeError('Unique host evaluation criteria required');
    if (!Number.isSafeInteger(maxDurationMs)||maxDurationMs<1) throw new RangeError('Invalid evaluation duration');
    if (!report || report.schema!==1 || typeof report.id!=='string' || !Array.isArray(report.delegations)||!Array.isArray(report.messages)||!['completed','failed','cancelled','exhausted'].includes(report.status)) throw new TypeError('Invalid collaborative report');
    const source=structuredClone(report);
    if(source.delegations.some(d=>!d||!['completed','failed','cancelled','exhausted','pending','running'].includes(d.status))) throw new TypeError('Invalid delegation record');
    if(source.status==='completed' && (!source.delegations.length || source.delegations.some(d=>d.status!=='completed'))) throw new TypeError('Inconsistent completed report');
    const checks=criteria.map(c=>({id:c.id,check:c.check}));
    const deadline=performance.now()+maxDurationMs;
    const result={schema:1,reportId:source.id,status:'running',checks:[],metrics:{delegations:source.delegations.length,completed:source.delegations.filter(d=>d.status==='completed').length,messages:source.messages.length,reservedSteps:source.resources?.allocatedSteps??null}};
    const stopped=()=>signal?.aborted?'cancelled':performance.now()>=deadline?'exhausted':null;
    if(source.status!=='completed') return {...result,status:'not-evaluated',failure:source.status};
    for(const criterion of checks){
      const stop=stopped(); if(stop)return {...result,status:stop};
      try {
        const passed=await boundedCheck(criterion.check,structuredClone(source),deadline,signal)===true;
        const stop=stopped(); if(stop)return {...result,status:stop};
        result.checks.push({id:criterion.id,status:passed?'passed':'rejected'});
      } catch {
        const stop=stopped(); if(stop)return {...result,status:stop};
        result.checks.push({id:criterion.id,status:'error'});
      }
    }
    result.status=result.checks.some(c=>c.status==='error')?'failed':result.checks.every(c=>c.status==='passed')?'accepted':'rejected';
    return result;
  }
}

// CPU deadlines for trusted local modules. Worker threads are not an OS sandbox.
export function workerCriterion(id,module){
  if(!(module instanceof URL)||module.protocol!=='file:'||module.host||module.search||module.hash)
    throw Error('Expected local evaluation module URL');
  const href=module.href;
  return Object.freeze({id,check(report,{signal}){
    signal.throwIfAborted();
    return new Promise((resolve,reject)=>{
      const worker=new Worker(new URL('./check-worker.js',import.meta.url),{
        workerData:{module:href,report},execArgv:[],env:{},
        resourceLimits:{maxOldGenerationSizeMb:64,maxYoungGenerationSizeMb:16}
      });
      let done=false;
      function finish(error,value){
        if(done)return;
        done=true;
        signal.removeEventListener('abort',cancel);
        worker.terminate().then(()=>error?reject(error):resolve(value),reject);
      }
      const cancel=()=>finish(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
      worker.once('message',value=>finish(null,value===true));
      worker.once('error',finish);
      worker.once('exit',()=>finish(Error('Checker exited without result')));
      if(signal.aborted)cancel();
    });
  }});
}
