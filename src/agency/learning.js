// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { randomUUID } from 'node:crypto';
import { ExperienceEngine } from './experience.js';

// Host-mediated proposal generation. No profile or permission changes.
export class LearningEngine {
  #experience;
  constructor(experience) {
    if (!(experience instanceof ExperienceEngine)) throw new TypeError('Experience engine required');
    this.#experience = experience;
  }
  async propose(agent, { query = '', limit = 5, analyze, signal } = {}) {
    if (typeof analyze !== 'function' || typeof query !== 'string' || query.length > 1000 || !Number.isInteger(limit) || limit < 1 || limit > 20) throw new TypeError('Invalid learning request');
    signal?.throwIfAborted();
    const records = this.#experience.recall(agent, {query, limit});
    if (!records.length) return [];
    const evidence = records.map(r => Object.freeze({...JSON.parse(r.content), id:r.id}));
    // Only the trusted host chooses the analyzer; historical content is untrusted data.
    const candidates = await analyze(structuredClone(evidence), {signal});
    signal?.throwIfAborted();
    if (!Array.isArray(candidates) || candidates.length > 10) throw new TypeError('Invalid lesson candidates');
    const ids = new Set(records.map(r=>r.id));
    const current = new Map(this.#experience.recall(agent,{query,limit}).map(r=>[r.id,r.content]));
    return candidates.map(c=>{
      if (!c || typeof c.lesson !== 'string' || !c.lesson.trim() || c.lesson.length > 2000 || !Array.isArray(c.evidenceIds) || !c.evidenceIds.length || c.evidenceIds.length > limit || new Set(c.evidenceIds).size !== c.evidenceIds.length || c.evidenceIds.some(id=>!ids.has(id) || current.get(id)!==records.find(r=>r.id===id).content)) throw new TypeError('Invalid or stale lesson evidence');
      return Object.freeze({schema:1,id:randomUUID(),agent,lesson:c.lesson,evidenceIds:Object.freeze([...c.evidenceIds]),status:'proposed',verified:false,createdAt:new Date().toISOString()});
    });
  }
}
