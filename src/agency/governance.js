// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { performance } from 'node:perf_hooks';
export {AuditLog} from './audit-log.js';

// Host policy only; never supplied by model output.
export class GovernancePolicy {
  #tools; #maxSteps; #maxDurationMs;
  constructor({ allowedTools = [], maxSteps = 100, maxDurationMs = 300000 } = {}) {
    if (!Array.isArray(allowedTools) || Array.from(allowedTools).some(x => typeof x !== 'string' || !x.length)) throw new TypeError('Invalid allowedTools');
    if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100 || !Number.isSafeInteger(maxDurationMs) || maxDurationMs < 1) throw new RangeError('Invalid governance budget');
    this.#tools = new Set(allowedTools); this.#maxSteps = maxSteps; this.#maxDurationMs = maxDurationMs;
  }
  authorize(tools, maxSteps, maxDurationMs) {
    if (!Array.isArray(tools) || Array.from(tools).some(id => typeof id !== "string" || !id.length)) throw new TypeError("Invalid tools");
    if (!Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > 100 || !Number.isSafeInteger(maxDurationMs) || maxDurationMs < 1) throw new RangeError("Invalid governance budget");
    if (tools.some(id => !this.#tools.has(id))) throw new Error('Governance tool permission denied');
    return { maxSteps: Math.min(maxSteps, this.#maxSteps), maxDurationMs: Math.min(maxDurationMs, this.#maxDurationMs) };
  }
}
export class ResourceGovernor {
  constructor(maxDurationMs) { this.deadline = performance.now() + maxDurationMs; }
  get expired() { return performance.now() >= this.deadline; }
}
// Inspection only: pending actions may already have produced side effects.
export class RecoveryManager {
  constructor(store) { this.store = store; }
  async inspect(id) {
    const task = await this.store.load(id);
    if (task.id !== id || !Array.isArray(task.steps)) throw new Error('Invalid checkpoint');
    if (!['running','completed','failed','cancelled','exhausted'].includes(task.status) || task.steps.some(step => !step || !['pending','completed'].includes(step.status))) throw new Error('Invalid checkpoint');
    const uncertain = task.steps.some(step => step.status === 'pending');
    return {task, interrupted:task.status === 'running', uncertain, automaticReplay:false};
  }
}

// Shared, conservative reservations. No refund or transferable execution authority.
export class SharedResourceBudget {
  #limit; #allocated = 0; #deadline;
  constructor({maxSteps=100,maxDurationMs=300000}={}) {
    if (!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>100||!Number.isSafeInteger(maxDurationMs)||maxDurationMs<1) throw new RangeError('Invalid shared budget');
    this.#limit=maxSteps; this.#deadline=performance.now()+maxDurationMs;
  }
  get remainingSteps(){return this.#limit-this.#allocated;}
  get remainingMs(){return Math.max(0,Math.floor(this.#deadline-performance.now()));}
  reserve(steps){
    if(!Number.isInteger(steps)||steps<1||steps>this.remainingSteps||this.remainingMs<1) throw new RangeError('Shared budget exceeded');
    this.#allocated+=steps;
  }
  snapshot(){return {maxSteps:this.#limit,allocatedSteps:this.#allocated,remainingSteps:this.remainingSteps,remainingMs:this.remainingMs};}
}
