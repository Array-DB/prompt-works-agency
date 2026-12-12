// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { LessonEngine } from './lessons.js';

// Trusted host criteria; validation never grants execution authority.
export class LearningValidationEngine {
  #registry;
  constructor(registry) {
    if (!(registry instanceof LessonEngine)) throw new TypeError('Lesson registry required');
    this.#registry = registry;
  }
  async validate(agent, id, {criteria, signal, beforeRecord, maxDurationMs=30000}={}) {
    if (!Array.isArray(criteria) || criteria.length<1 || criteria.length>20 || Array.from(criteria).some(c=>typeof c?.id!=='string'||!c.id.trim()||c.id.length>200||typeof c.check!=='function') || new Set(criteria.map(c=>c.id)).size!==criteria.length || !Number.isSafeInteger(maxDurationMs)||maxDurationMs<1) throw new TypeError('Invalid validation criteria or duration');
    const checks=criteria.map(({id,check})=>({id,check}));
    const lesson=this.#registry.validationCandidate(agent,id);
    const deadline=performance.now()+maxDurationMs;
    const report={schema:1,id:randomUUID(),agent,lessonId:id,version:lesson.version,evidenceIds:[...lesson.evidenceIds],checks:[],status:'accepted',createdAt:new Date().toISOString()};
    const stopped=()=>signal?.aborted?'cancelled':performance.now()>=deadline?'exhausted':null;
    for(const criterion of checks){
      if(stopped()){report.status=stopped();break;}
      let passed=false;
      try{passed=(await criterion.check(lesson,{signal}))===true;}catch{report.status='failed';break;}
      report.checks.push({id:criterion.id,passed});
      if(!passed)report.status='rejected';
    }
    if(stopped())report.status=stopped();
    // Recheck ownership, latest version and evidence after asynchronous checks.
    try{this.#registry.validationCandidate(agent,id);}catch{report.status='stale';}
    beforeRecord?.();
    return this.#registry.recordValidation(report);
  }
}
