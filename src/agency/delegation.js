// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { randomUUID } from 'node:crypto';
import { SharedResourceBudget } from './governance.js';
import { performance } from 'node:perf_hooks';

// One host-owned delegation session. No model-controlled scheduling or tools.
export class DelegationEngine {
  #runtime; #members; #records = new Map(); #budget; #depth; #deadline; #allocated = 0; #busy = false; #shared;
  constructor(runtime, team, {maxSteps=20,maxDepth=3,maxDurationMs=30000,sharedBudget}={}) {
    if (!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>100||!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>10||!Number.isSafeInteger(maxDurationMs)||maxDurationMs<1) throw new RangeError('Invalid delegation limits');
    if(sharedBudget!==undefined && !(sharedBudget instanceof SharedResourceBudget)) throw new TypeError('Invalid shared budget');
    this.#shared=sharedBudget;
    this.#runtime=runtime; this.#members=new Set(team.members.map(m=>m.agent)); this.#budget=maxSteps; this.#depth=maxDepth; this.#deadline=performance.now()+maxDurationMs;
  }
  get remainingSteps(){return Math.min(this.#budget-this.#allocated,this.#shared?.remainingSteps??Infinity);}
  list(){return structuredClone([...this.#records.values()]);}
  #checkLineage(record){
    for(let current=record;current;current=this.#records.get(current.parentId)){
      for(const agent of [current.from,current.to]){
        this.#runtime.assertActive?.(agent);
        this.#runtime.agency?.assertExecutable?.(agent);
      }
    }
  }
  assign({from,to,objective,parentId=null,maxSteps=1}) {
    if (!this.#members.has(from)||!this.#members.has(to)||from===to) throw new Error('Delegation member denied');
    if(typeof objective!=='string'||!objective.trim()||objective.length>16000||!Number.isInteger(maxSteps)||maxSteps<1) throw new TypeError('Invalid delegation');
    const parent=parentId===null?null:this.#records.get(parentId);
    if(parentId!==null&&(!parent||parent.to!==from||parent.status!=='completed')) throw new Error('Invalid delegation parent');
    const depth=parent?parent.depth+1:1;
    if(depth>this.#depth) throw new RangeError('Delegation depth exceeded');
    if(maxSteps>this.remainingSteps||performance.now()>=this.#deadline) throw new RangeError('Delegation budget exceeded');
    const record={id:randomUUID(),parentId,depth,from,to,objective,maxSteps,status:'pending'};
    this.#checkLineage(record);
    this.#shared?.reserve(maxSteps);
    this.#allocated+=maxSteps; this.#records.set(record.id,record); return structuredClone(record);
  }
  async execute(id,{signal}={}) {
    const record=this.#records.get(id);
    if(!record||record.status!=='pending'||this.#busy) throw new Error('Delegation unavailable');
    const remaining=Math.min(Math.floor(this.#deadline-performance.now()),this.#shared?.remainingMs??Infinity);
    if(signal?.aborted||remaining<1){record.status=signal?.aborted?'cancelled':'exhausted';return structuredClone(record);}
    this.#busy=true; record.status='running';
    try {
      this.#checkLineage(record);
      const task=await this.#runtime.run(record.to,record.objective,{maxSteps:record.maxSteps,maxDurationMs:remaining,tools:[],signal});
      this.#checkLineage(record);
      record.status=signal?.aborted?'cancelled':(performance.now()>=this.#deadline||this.#shared?.remainingMs===0)?'exhausted':task.status;
      if(record.status==='completed')record.task=task;
    } catch(error){record.status=signal?.aborted?'cancelled':'failed';record.error=String(error.message??error);}
    finally{this.#busy=false;}
    return structuredClone(record);
  }
}
