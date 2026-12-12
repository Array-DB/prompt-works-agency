// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-controlled creation ledger, specialization, lifecycle and bounded evaluation.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname } from 'node:path';
import { AgentFactory } from './factory.js';
import { SharedResourceBudget } from './governance.js';
const idOK = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(x);
const uuidOK = x => typeof x === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const textOK = (x,n) => typeof x === 'string' && x.trim() && x.length <= n;
const toolsOK = x => Array.isArray(x) && x.length <= 100 && Array.from(x).every(idOK) && new Set(x).size === x.length;
const bounded = (x,n) => Number.isSafeInteger(x) && x>=1 && x<=n;
export class SpecializationRegistry {
  #roles = new Map();
  register({id, instructions}) {
    if (!idOK(id)||!textOK(instructions,4000)||this.#roles.has(id)) throw new Error('Invalid or duplicate specialization');
    const role=Object.freeze({id,instructions}); this.#roles.set(id,role); return role;
  }
  apply(blueprint,id) {
    const role=this.#roles.get(id); if(!role) throw new Error('Unknown specialization');
    const instructions=`${blueprint.instructions}\n\nHost specialization: ${role.instructions}`;
    if(!textOK(instructions,20000)) throw new Error('Specialization too long');
    return Object.freeze({...blueprint,instructions,tools:Object.freeze([...blueprint.tools])});
  }
}
export class GeneratedAgents {
  #db; #agency; #runtime; #factory; #allowed; #parents; #quota; #capabilities; #roles; #steps; #duration; #budget;
  constructor(agency,runtime,{file,allowedParents=[],allowedTools=[],maxChildren=5,maxSteps=8,maxDurationMs=30000,capabilityRegistry,specializations,sharedBudget}={}) {
    if(!textOK(file,4096)||file===':memory:'||!toolsOK(allowedParents)||!toolsOK(allowedTools)||!bounded(maxChildren,100)||!bounded(maxSteps,100)||!bounded(maxDurationMs,300000)) throw new TypeError('Invalid creation policy');
    if(runtime.agency!==agency) throw new Error('Runtime agency mismatch');
    if(sharedBudget!==undefined && !(sharedBudget instanceof SharedResourceBudget)) throw new TypeError('Invalid shared budget');
    this.#agency=agency; this.#runtime=runtime; this.#allowed=[...allowedTools]; this.#parents=new Set(allowedParents); this.#quota=maxChildren; this.#steps=maxSteps; this.#duration=maxDurationMs; this.#capabilities=capabilityRegistry; this.#roles=specializations; this.#budget=sharedBudget;
    this.#factory=new AgentFactory(agency,{allowedTools});
    mkdirSync(dirname(file),{recursive:true,mode:0o700}); closeSync(openSync(file,'a',0o600)); this.#db=new DatabaseSync(file);
    this.#db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS agency_generated_v1 (id TEXT PRIMARY KEY,parent TEXT NOT NULL,status TEXT NOT NULL,proposal TEXT NOT NULL,child TEXT UNIQUE,blueprint TEXT,created TEXT NOT NULL); CREATE TABLE IF NOT EXISTS agency_generated_events_v1 (id TEXT PRIMARY KEY,proposal TEXT NOT NULL,event TEXT NOT NULL,created TEXT NOT NULL)');
  }
  #tx(fn){this.#db.exec('BEGIN IMMEDIATE');try{const result=fn();this.#db.exec('COMMIT');return result;}catch(e){this.#db.exec('ROLLBACK');throw e;}}
  #event(id,event){this.#db.prepare('INSERT INTO agency_generated_events_v1 VALUES (?,?,?,?)').run(randomUUID(),id,event,new Date().toISOString());}
  #validate(p){
    if(!p||p.schema!==1||p.status!=='proposed'||!uuidOK(p.id)||!this.#parents.has(p.parentId)||!textOK(p.objective,8000)||!idOK(p.blueprint?.id)||p.blueprint.version!==1||!textOK(p.blueprint.instructions,20000)||!toolsOK(p.blueprint.tools)) throw new Error('Invalid or unauthorized proposal');
    const parent=this.#agency.agents.get(p.parentId);
    if(p.blueprint.tools.some(t=>!this.#allowed.includes(t)||!(parent.tools??[]).includes(t))) throw new Error('Creation permission denied');
    for(const t of p.blueprint.tools)this.#agency.tools.get(t);
    if(p.capabilities!==undefined){const c=this.#capabilities?.compose(p.parentId,p.capabilities,{allowedTools:this.#allowed});if(!c||p.blueprint.tools.some(t=>!c.tools.includes(t)))throw new Error('Capability denied');}
    return {schema:1,id:p.id,parentId:p.parentId,objective:p.objective,status:'proposed',blueprint:{id:p.blueprint.id,version:1,instructions:p.blueprint.instructions,tools:[...p.blueprint.tools]},...(p.capabilities!==undefined?{capabilities:[...p.capabilities]}:{})};
  }
  submit(proposal){const p=this.#validate(proposal);return this.#tx(()=>{this.#db.prepare('INSERT INTO agency_generated_v1 VALUES (?,?,?,?,NULL,NULL,?)').run(p.id,p.parentId,'pending',JSON.stringify(p),new Date().toISOString());this.#event(p.id,'submitted');return this.get(p.id);});}
  get(id){const row=this.#db.prepare('SELECT * FROM agency_generated_v1 WHERE id=?').get(id);if(!row)throw new Error('Unknown proposal');return {id:row.id,parentId:row.parent,status:row.status,childId:row.child,proposal:JSON.parse(row.proposal),blueprint:row.blueprint?JSON.parse(row.blueprint):null};}
  list(parentId){return this.#db.prepare('SELECT id FROM agency_generated_v1 WHERE parent=? ORDER BY created,id').all(parentId).map(r=>this.get(r.id));}
  events(id){this.get(id);return this.#db.prepare('SELECT event,created FROM agency_generated_events_v1 WHERE proposal=? ORDER BY rowid').all(id);}
  reject(id,{confirm=false}={}){if(confirm!==true)throw new Error('Confirmation required');return this.#tx(()=>{if(this.get(id).status!=='pending')throw new Error('Proposal already decided');this.#db.prepare("UPDATE agency_generated_v1 SET status='rejected' WHERE id=?").run(id);this.#event(id,'rejected');return this.get(id);});}
  create(id,{confirm=false,specialization}={}){
    if(confirm!==true)throw new Error('Confirmation required');
    // Reserve durably before factory side effects. Interrupted reservations are never replayed.
    const blueprint=this.#tx(()=>{const r=this.get(id);if(r.status!=='pending')throw new Error('Proposal already decided');const p=this.#validate(r.proposal);const count=this.#db.prepare("SELECT count(*) AS n FROM agency_generated_v1 WHERE parent=? AND status IN ('creating','active','retired','failed')").get(r.parentId).n;if(count>=this.#quota)throw new Error('Creation quota exceeded');let b={...p.blueprint,id:`generated-${id}`};if(specialization!==undefined){if(!this.#roles)throw new Error('Specializations not configured');b=this.#roles.apply(b,specialization);}this.#db.prepare("UPDATE agency_generated_v1 SET status='creating',blueprint=? WHERE id=?").run(JSON.stringify(b),id);this.#event(id,'creation-reserved');return b;});
    let child;try{this.#factory.register(blueprint);child=this.#factory.create(blueprint.id);}catch(e){this.#tx(()=>{this.#db.prepare("UPDATE agency_generated_v1 SET status='failed' WHERE id=?").run(id);this.#event(id,'creation-failed');});throw e;}
    return this.#tx(()=>{this.#db.prepare("UPDATE agency_generated_v1 SET status='active',child=? WHERE id=?").run(child.id,id);this.#event(id,'created');return this.get(id);});
  }
  restore(id,{confirm=false}={}){
    if(confirm!==true)throw new Error('Confirmation required');
    const r=this.get(id);if(r.status!=='active')throw new Error('Agent not active');
    const p=this.#validate(r.proposal),b=r.blueprint;
    if(!b||b.id!==`generated-${id}`||b.version!==1||!textOK(b.instructions,20000)||JSON.stringify(b.tools)!==JSON.stringify(p.blueprint.tools)||!/^agent-[a-f0-9-]{36}$/.test(r.childId))throw new Error('Invalid stored child');
    const existing=this.#agency.agents.list().find(a=>a.id===r.childId);
    if(existing){if(existing.instructions!==b.instructions||JSON.stringify(existing.tools)!==JSON.stringify(b.tools)||existing.blueprint!==b.id||existing.version!==b.version)throw new Error('Child identity mismatch');return existing;}
    const child=this.#agency.agents.register({id:r.childId,instructions:b.instructions,tools:b.tools,blueprint:b.id,version:b.version});this.#event(id,'restored');return child;
  }
  retire(id,{confirm=false}={}){if(confirm!==true)throw new Error('Confirmation required');return this.#tx(()=>{if(this.get(id).status!=='active')throw new Error('Agent not active');this.#db.prepare("UPDATE agency_generated_v1 SET status='retired' WHERE id=?").run(id);this.#event(id,'retired');return this.get(id);});}
  async run(id,objective,{maxSteps=this.#steps,maxDurationMs=this.#duration,signal}={}){
    const r=this.get(id);if(r.status!=='active')throw new Error('Agent not active');this.#validate(r.proposal);
    if(!textOK(objective,16000)||!bounded(maxSteps,this.#steps)||!bounded(maxDurationMs,this.#duration))throw new Error('Execution budget denied');
    signal?.throwIfAborted(); const child=this.#agency.agents.get(r.childId);if(child.instructions!==r.blueprint.instructions||JSON.stringify(child.tools)!==JSON.stringify(r.blueprint.tools))throw new Error('Child identity mismatch');
    this.#event(id,'execution-started');const task=await this.#runtime.run(r.childId,objective,{maxSteps,maxDurationMs,signal,tools:[],sharedBudget:this.#budget});this.#event(id,'execution-finished');return task;
  }
  async evaluate(id,objective,{criteria,signal,maxSteps=this.#steps,maxDurationMs=this.#duration,store}={}){
    if(!Array.isArray(criteria)||!bounded(criteria.length,20)||!Array.from(criteria).every(c=>idOK(c?.id)&&typeof c.check==='function')||new Set(criteria.map(c=>c.id)).size!==criteria.length||!bounded(maxDurationMs,this.#duration))throw new Error('Invalid evaluation criteria or budget');
    const checks=criteria.map(c=>({id:c.id,check:c.check}));const deadline=performance.now()+maxDurationMs;
    const task=await this.run(id,objective,{signal,maxSteps,maxDurationMs});const report={schema:1,id:randomUUID(),proposalId:id,childId:task.agent,taskId:task.id,status:'not-evaluated',checks:[]};
    const stopped=()=>signal?.aborted?'cancelled':performance.now()>=deadline?'exhausted':this.get(id).status!=='active'?'stale':null;
    if(task.status==='completed'){report.status='accepted';for(const c of checks){let stop=stopped();if(stop){report.status=stop;break;}let status;try{status=await c.check(structuredClone(task))===true?'passed':'rejected';}catch{status='error';}stop=stopped();if(stop){report.status=stop;break;}report.checks.push({id:c.id,status});if(status==='error')report.status='failed';else if(status==='rejected'&&report.status!=='failed')report.status='rejected';}}
    const snapshotId=store?await store.save(report):null;this.#event(id,'evaluated');return {report,snapshotId};
  }
  close(){this.#db.close();}
}
