// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { AgentMemoryStore } from './memory.js';

// Trusted host integration: run cognitive evaluation before recording evidence.
export class ExperienceEngine {
  #engine; #store;
  constructor(engine, store) {
    if (typeof engine?.run !== 'function' || !(store instanceof AgentMemoryStore)) throw new TypeError('Cognitive engine and memory store required');
    this.#engine = engine; this.#store = store;
  }
  async run(agent, objective, options = {}) {
    const memory = this.#store.forAgent(agent);
    const report = await this.#engine.run(agent, objective, options);
    if (options.signal?.aborted || !['accepted','rejected'].includes(report.status)) return {report, experience:null};
    const task = report.task;
    const checks = report.evaluations;
    if (task?.agent !== agent || task.status !== 'completed' || typeof task.id !== 'string' || typeof task.answer !== 'string' || !Array.isArray(checks) || !checks.length || checks.length > 20 || checks.some(c=>typeof c?.id !== 'string' || !c.id.length || c.id.length > 200 || typeof c.passed !== 'boolean') || new Set(checks.map(c=>c.id)).size !== checks.length || (report.status === 'accepted') !== checks.every(c=>c.passed)) throw new Error('Inconsistent experience evidence');
    const evidence = {schema:1,type:'evaluated-experience',taskId:task.id,objective:objective.slice(0,2000),answer:task.answer.slice(0,4000),status:report.status,checks:checks.map(({id,passed})=>({id,passed})),reflection:typeof report.reflection === 'string'?report.reflection.slice(0,2000):null,reflectionVerified:false};
    // Reject oversized serialized evidence rather than silently truncate JSON.
    const experience = memory.rememberExperience(JSON.stringify(evidence));
    return {report,experience};
  }
  recall(agent,{query='',limit=10}={}) {
    if (!Number.isInteger(limit)||limit<1||limit>100) throw new RangeError('Invalid experience limit');
    return this.#store.forAgent(agent).search({kind:'experience',query,limit:100}).filter(record=>{
      try {const e=JSON.parse(record.content);return e.schema===1&&e.type==='evaluated-experience'&&e.status==='accepted'&&Array.isArray(e.checks)&&e.checks.length>0&&e.checks.length<=20&&typeof e.taskId==='string'&&e.taskId.length>0&&typeof e.objective==='string'&&typeof e.answer==='string'&&e.reflectionVerified===false&&e.checks.every(c=>typeof c?.id==='string'&&c.id.length>0&&c.id.length<=200&&c.passed===true)&&new Set(e.checks.map(c=>c.id)).size===e.checks.length;} catch{return false;}
    }).slice(0,limit);
  }
}
