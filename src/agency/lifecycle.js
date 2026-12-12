// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted single-process host; durable state, never automatic replay.
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname } from 'node:path';
const validId = id => typeof id === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(id);
function database(file) {
  if(typeof file !== 'string'||!file||file===':memory:')throw new TypeError('Persistent file required');
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  closeSync(openSync(file,'a',0o600));
  return new DatabaseSync(file);
}
export class AgentLifecycle {
  #db; #agency;
  constructor(agency,{file,agents=[]}) {
    this.#agency=agency; this.#db=database(file);
    this.#db.exec('CREATE TABLE IF NOT EXISTS lifecycle_agents(id TEXT PRIMARY KEY, profile TEXT NOT NULL, state TEXT NOT NULL); CREATE TABLE IF NOT EXISTS creation_receipts(agent TEXT PRIMARY KEY, proposal TEXT UNIQUE NOT NULL)');
    try {
      for(const row of this.#db.prepare('SELECT * FROM lifecycle_agents').all()) {
        const profile=JSON.parse(row.profile);
        if(profile.id!==row.id || !['active','suspended','retired'].includes(row.state))throw Error('Stored identity mismatch');
        const existing=agency.agents.list().find(a=>a.id===row.id);
        if(existing && JSON.stringify(existing)!==JSON.stringify(profile))throw new Error('Stored identity mismatch');
        if(!existing)agency.agents.register(profile);
      }
      for(const id of agents)if(!this.get(id))this.enroll(id);
    } catch(e){this.#db.close();throw e;}
  }
  enroll(id){if(!validId(id))throw new TypeError('Invalid agent');const profile=this.#agency.agents.get(id);this.#db.prepare('INSERT INTO lifecycle_agents VALUES(?,?,?)').run(id,JSON.stringify(profile),'active');return this.get(id);}
  create({id,instructions,tools=[],role},{proposalId}={}){
    if(!validId(id)||typeof instructions!=='string'||!instructions.trim()||instructions.length>20000||
       !Array.isArray(tools)||tools.length||(role!==undefined&&!validId(role)))throw new TypeError('Expected tool-free agent profile');
    if(this.#agency.agents.list().some(a=>a.id===id))throw Error('Duplicate id: '+id);
    const profile={id,instructions,tools:[],...(role?{role}:{})};
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      this.#db.prepare("INSERT INTO lifecycle_agents VALUES(?,?,'active')").run(id,JSON.stringify(profile));
      if(proposalId!==undefined)this.#db.prepare('INSERT INTO creation_receipts VALUES(?,?)').run(id,proposalId);
      this.#db.exec('COMMIT');
    }catch(error){this.#db.exec('ROLLBACK');throw error;}
    this.#agency.agents.register(profile);
    return this.get(id);
  }
  proposalFor(id){return this.#db.prepare('SELECT proposal FROM creation_receipts WHERE agent=?').get(id)?.proposal;}
  get(id){const row=this.#db.prepare('SELECT id,state FROM lifecycle_agents WHERE id=?').get(id);return row?{...row}:null;}
  list(){return this.#db.prepare('SELECT id,state FROM lifecycle_agents ORDER BY id').all().map(r=>({...r}));}
  transition(id,state){const current=this.get(id);if(!current||current.state==='retired'||!['active','suspended','retired'].includes(state))throw new Error('Invalid lifecycle transition');this.#db.prepare('UPDATE lifecycle_agents SET state=? WHERE id=?').run(state,id);return this.get(id);}
  assertActive(id){if(this.get(id)?.state!=='active')throw new Error('Agent denied by lifecycle');}
  close(){this.#db.close();}
}
export class DurableTaskQueue {
  #db; #runtime; #active=new Map(); #closed=false; #concurrency; #capacity;
  constructor(runtime,{file,concurrency=2,capacity=100}={}){
    if(!Number.isInteger(concurrency)||concurrency<1||concurrency>8||!Number.isInteger(capacity)||capacity<concurrency||capacity>1000)throw new TypeError('Invalid queue limits');
    this.#runtime=runtime;this.#concurrency=concurrency;this.#capacity=capacity;this.#db=database(file);
    this.#db.exec("CREATE TABLE IF NOT EXISTS durable_jobs(id TEXT PRIMARY KEY, agent TEXT NOT NULL, objective TEXT NOT NULL, status TEXT NOT NULL, result TEXT, parent TEXT); UPDATE durable_jobs SET objective='' WHERE status IN ('completed','failed','cancelled','retried','exhausted'); UPDATE durable_jobs SET status='interrupted' WHERE status IN ('queued','running')");
  }
  #insert(agent,objective,parent,recovery=false){
    if(this.#closed || this.#db.prepare("SELECT count(*) AS n FROM durable_jobs WHERE status!='retried'").get().n>=this.#capacity+(recovery?1:0))
      throw new Error('Queue unavailable');
    this.#runtime.agency.agents.get(agent);
    this.#runtime.assertActive?.(agent);
    if(typeof objective!=='string'||!objective.trim()||objective.length>16000)throw new TypeError('Invalid objective');
    const id=randomUUID();
    this.#db.prepare('INSERT INTO durable_jobs VALUES(?,?,?,?,?,?)').run(id,agent,objective,'queued',null,parent);
    return id;
  }
  submit(agent,objective,parent=null){
    const id=this.#insert(agent,objective,parent);
    this.#pump();
    return this.get(id);
  }
  get(id){const r=this.#db.prepare('SELECT id,agent,status,result,parent FROM durable_jobs WHERE id=?').get(id);return r?{...r,result:r.result?JSON.parse(r.result):null}:null;}
  list(){return this.#db.prepare('SELECT id FROM durable_jobs ORDER BY rowid').all().map(r=>this.get(r.id));}
  cancel(id){const j=this.get(id);if(j?.status==='queued')this.#db.prepare("UPDATE durable_jobs SET status='cancelled',objective='' WHERE id=?").run(id);this.#active.get(id)?.controller.abort();return this.get(id);}
  remove(id){return !!this.#db.prepare("DELETE FROM durable_jobs WHERE id=? AND status NOT IN ('queued','running')").run(id).changes;}
  prune({keep=100,confirm=false}={}){
    if(!Number.isInteger(keep)||keep<0||keep>1000)throw Error('Invalid retention');
    const ids=this.#db.prepare("SELECT id FROM durable_jobs WHERE status IN ('completed','cancelled','exhausted','failed','retried') ORDER BY rowid DESC LIMIT -1 OFFSET ?").all(keep).map(r=>r.id);
    if(confirm!==true)return {ids,deleted:0};
    this.#db.exec('BEGIN IMMEDIATE');
    try{
      const remove=this.#db.prepare("DELETE FROM durable_jobs WHERE id=? AND status IN ('completed','cancelled','exhausted','failed','retried')");
      const deleted=ids.reduce((n,id)=>n+remove.run(id).changes,0);
      this.#db.exec('COMMIT');
      return {ids,deleted};
    }catch(error){this.#db.exec('ROLLBACK');throw error;}
  }
  inspect(id){const job=this.get(id);if(!job)throw new Error('Unknown job');return {job,interrupted:job.status==='interrupted',automaticReplay:false};}
  retry(id,{confirm=false}={}){
    // Commit both records before dispatch. A rejected insert leaves recovery intact.
    if(confirm!==true)throw new Error('Explicit interrupted-job confirmation required');
    let child;
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const job=this.#db.prepare("SELECT * FROM durable_jobs WHERE id=? AND status='interrupted'").get(id);
      if(!job)throw new Error('Explicit interrupted-job confirmation required');
      child=this.#insert(job.agent,job.objective,id,true);
      this.#db.prepare("UPDATE durable_jobs SET status='retried',objective='' WHERE id=?").run(id);
      this.#db.exec('COMMIT');
    } catch(error) {
      this.#db.exec('ROLLBACK');
      throw error;
    }
    this.#pump();
    return this.get(child);
  }
  #pump(){if(this.#closed)return;while(this.#active.size<this.#concurrency){const j=this.#db.prepare("SELECT * FROM durable_jobs WHERE status='queued' ORDER BY rowid LIMIT 1").get();if(!j)break;this.#db.prepare("UPDATE durable_jobs SET status='running' WHERE id=?").run(j.id);const controller=new AbortController();const entry={controller};this.#active.set(j.id,entry);entry.done=this.#execute(j,controller);}}
  async #execute(j,controller){let status='failed',result=null;try{const task=await this.#runtime.run(j.agent,j.objective,{tools:[],correlationId:j.id,signal:controller.signal});status=controller.signal.aborted?'cancelled':task.status;result=JSON.stringify({id:task.id,status,...(status==='completed'?{answer:task.answer}:{})});}catch{if(controller.signal.aborted)status='cancelled';}finally{this.#db.prepare("UPDATE durable_jobs SET status=?,result=?,objective='' WHERE id=?").run(status,result,j.id);this.#active.delete(j.id);this.#pump();}}
  close(){this.#closed=true;for(const j of this.list())this.cancel(j.id);}
  async dispose(){this.close();await Promise.allSettled([...this.#active.values()].map(e=>e.done));this.#db.close();}
}
// Model proposes a bounded plan; host must explicitly approve before execution.
export class LifecyclePlanner {
  #issued = new WeakSet();
  constructor(gateway,orchestrator){this.gateway=gateway;this.orchestrator=orchestrator;}
  async propose(agent,objective,{agents,maxSteps=8,signal,maxDurationMs=30000}={}){
    if(typeof objective!=='string'||!objective.trim()||objective.length>16000||!Array.isArray(agents)||!agents.length||agents.length>20||!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>100)throw new TypeError('Invalid plan request');
    signal?.throwIfAborted();
    const allowed=new Set(agents);
    for(const id of allowed)this.gateway.assertActive(id);
    const task=await this.gateway.run(agent,JSON.stringify({objective,agents:[...allowed],maxSteps,request:'Return a JSON array of stages with agent, objective, maxSteps as your finish answer.'}),{tools:[],signal,maxSteps:1,maxDurationMs});
    signal?.throwIfAborted();
    if(task.status!=='completed')throw new Error('Planning failed');const stages=JSON.parse(task.answer);
    if(!Array.isArray(stages)||!stages.length||stages.length>20||!stages.every(s=>s&&Object.keys(s).every(k=>['agent','objective','maxSteps'].includes(k))&&allowed.has(s.agent)&&typeof s.objective==='string'&&s.objective.trim()&&s.objective.length<=2000&&Number.isInteger(s.maxSteps)&&s.maxSteps>0)||stages.reduce((n,s)=>n+s.maxSteps,0)>maxSteps)throw new Error('Invalid proposed plan');
    const plan=Object.freeze({objective,maxSteps,stages:Object.freeze(stages.map(s=>Object.freeze({agent:s.agent,objective:s.objective,maxSteps:s.maxSteps})))});
    this.#issued.add(plan);
    return plan;
  }
  execute(plan,{confirm=false,signal,maxDurationMs=30000}={}) {
    if(confirm!==true)throw Error('Host approval required');
    if(!this.#issued.has(plan))throw Error('Unknown or consumed plan');
    signal?.throwIfAborted();
    for(const stage of plan.stages)this.gateway.assertActive(stage.agent);
    this.#issued.delete(plan);
    return this.orchestrator.run(plan.objective,{stages:plan.stages,maxSteps:plan.maxSteps,signal,maxDurationMs});
  }

  // The host preauthorizes one bounded, tool-free run including planning.
  async run(agent,objective,{agents,confirm=false,maxSteps=8,maxDurationMs=30000,signal}={}) {
    if(confirm!==true)throw Error('Host approval required');
    if(!Number.isInteger(maxSteps)||maxSteps<2||maxSteps>100||
        !Number.isSafeInteger(maxDurationMs)||maxDurationMs<1||maxDurationMs>2147483647)
      throw RangeError('Invalid planning budget');
    const deadline=performance.now()+maxDurationMs;
    const timeout=AbortSignal.timeout(maxDurationMs);
    const combined=signal?AbortSignal.any([signal,timeout]):timeout;
    const plan=await this.propose(agent,objective,{agents,maxSteps:maxSteps-1,signal:combined,maxDurationMs});
    const remaining=Math.floor(deadline-performance.now());
    if(remaining<1)throw Error('Planning deadline exceeded');
    const report=await this.execute(plan,{confirm:true,signal:combined,maxDurationMs:remaining});
    return {plan,report};
  }
}
