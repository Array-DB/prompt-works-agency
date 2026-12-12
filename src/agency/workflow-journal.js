// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted single-process host. Persistent scheduling, claims and recovery.
import {DatabaseSync} from 'node:sqlite';
import {openSync,closeSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {verify,randomUUID,createHash} from 'node:crypto';
import {WorkflowEngine} from './developer-workflows.js';
import {parseWorkflowYAML} from './production.js';

function authorize(confirm,actor){
  if(confirm!==true || typeof actor!=='string' || !/^[a-zA-Z0-9._@-]{1,100}$/.test(actor))
    throw Error('Explicit host confirmation and actor required');
}

export class WorkflowJournal {
  #timer;
  #db; #engine; #active=new Map(); #closed=false;
  #keys; #keyset;
  constructor(file,engine,approvalKeys){
    if(approvalKeys!==undefined){
      if(!(approvalKeys instanceof Map)||!approvalKeys.size)throw Error('Approval keys required');
      this.#keys=new Map(approvalKeys);
      const identities=[];
      for(const [actor,key] of this.#keys){
        authorize(true,actor);
        if(key?.type!=='public'||key.asymmetricKeyType!=='ed25519')throw Error('Expected Ed25519 public key');
        identities.push([actor,key.export({type:'spki',format:'pem'})]);
      }
      this.#keyset=createHash('sha256').update(JSON.stringify(identities.sort())).digest('hex');
    }
    if(typeof file!=='string'||!file||file===':memory:')throw Error('Persistent journal required');
    mkdirSync(dirname(file),{recursive:true,mode:0o700});
    closeSync(openSync(file,'a',0o600));
    this.#engine=engine;
    this.#db=new DatabaseSync(file);
    this.#db.exec(`
      CREATE TABLE IF NOT EXISTS workflow_v1(
        id TEXT PRIMARY KEY, state TEXT NOT NULL, due INTEGER, event TEXT,
        data TEXT NOT NULL, updated INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS workflow_due ON workflow_v1(state,due);
      UPDATE workflow_v1 SET state='interrupted' WHERE state='running';
    `);
  }
  #read(id){
    if(this.#closed)throw Error('Journal closed');
    const row=this.#db.prepare('SELECT * FROM workflow_v1 WHERE id=?').get(id);
    if(!row)throw Error('Unknown workflow');
    return {...row,data:JSON.parse(row.data)};
  }
  #write(row,state){
    const changed=this.#db.prepare('UPDATE workflow_v1 SET data=?,state=?,updated=? WHERE id=? AND state=?')
      .run(JSON.stringify(row.data),state,Date.now(),row.id,row.state).changes;
    if(!changed)throw Error('Workflow claim conflict');
    row.state=state;
  }
  schedule(source,{actor,confirm,due=Date.now(),event=null,maxSteps=40,maxDurationMs=30000,key=randomUUID()}={}){
    authorize(confirm,actor);
    if(this.#closed || !Number.isSafeInteger(due)||due<0 ||
       (event!==null && (typeof event!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(event))) ||
       typeof key!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(key) ||
       !Number.isInteger(maxSteps)||maxSteps<1||maxSteps>100||
       !Number.isInteger(maxDurationMs)||maxDurationMs<1||maxDurationMs>3600000)
      throw Error('Invalid workflow schedule');
    const stages=parseWorkflowYAML(source);
    if(stages.reduce((n,s)=>n+s.maxSteps*(1+(s.retries??0)),0)>maxSteps)throw Error('Workflow exceeds step budget');
    for(const stage of stages)this.#engine.runtime.assertActive(stage.agent);
    const data={keyset:this.#keyset,stages,maxSteps,maxDurationMs,attempts:{},audit:[{actor,decision:'scheduled',at:Date.now()}]};
    this.#db.prepare('INSERT INTO workflow_v1 VALUES(?,?,?,?,?,?)')
      .run(key,'scheduled',due,event,JSON.stringify(data),Date.now());
    return key;
  }
  scheduleTask({agent,objective,due,key,confirm}){
    if(typeof agent!=='string'||typeof objective!=='string'||!objective.trim()||objective.length>8000||
       !Number.isSafeInteger(due)||due<0||typeof key!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(key))
      throw Error('Invalid scheduled task');
    const source=['- id: task','  agent: '+JSON.stringify(agent),'  objective: '+JSON.stringify(objective),'  maxSteps: 1'].join('\n');
    return this.schedule(source,{actor:'studio',confirm,event:'studio-once',maxSteps:1,due,key});
  }
  cancelTask(id){
    if(this.#read(id).event!=='studio-once')throw Error('Not a Studio task');
    this.cancel(id,{confirm:true,actor:'studio'});
  }
  list(){
    return this.#db.prepare('SELECT id,state,due,event,updated FROM workflow_v1 ORDER BY updated DESC LIMIT 100').all();
  }
  inspect(id){
    const {state,data}=this.#read(id);
    return {id,state,audit:data.audit,snapshotId:data.snapshotId,
      attempts:Object.entries(data.attempts).map(([key,value])=>({key,status:value.status}))};
  }
  cancel(id,{confirm,actor}={}){
    authorize(confirm,actor);
    const row=this.#read(id);
    if(row.state==='running'){this.#active.get(id)?.controller.abort();return;}
    if(!['scheduled','interrupted'].includes(row.state))throw Error('Cannot cancel terminal workflow');
    row.data={audit:[...row.data.audit,{actor,decision:'cancelled',at:Date.now()}],attempts:{}};
    this.#write(row,'cancelled');
  }
  start({actor,confirm,intervalMs=1000,event=null,approve,onError}={}){
    authorize(confirm,actor);
    if(this.#timer||this.#closed||typeof onError!=='function'||!Number.isInteger(intervalMs)||
       intervalMs<100||intervalMs>3600000)throw Error('Invalid scheduler configuration');
    let busy=false;
    const tick=async()=>{
      if(busy||this.#closed)return;
      busy=true;
      try { await this.dispatch({actor,confirm,approve,event}); }
      catch(error){this.stop();onError(error);}
      finally {busy=false;}
    };
    this.#timer=setInterval(tick,intervalMs);
    return ()=>this.stop();
  }
  stop(){clearInterval(this.#timer);this.#timer=undefined;}
  async dispatch({event=null,confirm,actor,approve,signal}={}){
    authorize(confirm,actor);
    if(this.#closed)throw Error('Journal closed');
    const rows=this.#db.prepare("SELECT id FROM workflow_v1 WHERE state='scheduled' AND event IS ? AND due<=? ORDER BY due,rowid LIMIT 20").all(event,Date.now());
    const results=[];
    for(const {id} of rows){
      signal?.throwIfAborted();
      const row=this.#read(id);
      if(row.state==='scheduled')results.push(await this.#claim(row,{actor,approve,signal}));
    }
    return results;
  }
  async resume(id,{confirm,actor,approve,signal,reconcile}={}){
    authorize(confirm,actor);
    const row=this.#read(id);
    if(row.state!=='interrupted')throw Error('Only interrupted workflows may resume');
    const uncertain=Object.entries(row.data.attempts).filter(([,v])=>v.status==='pending');
    if(uncertain.length){
      const [key]=uncertain[0];
      if(uncertain.length!==1||reconcile?.key!==key||reconcile.decision!=='abandon')
        throw Error('Uncertain attempt requires explicit abandonment');
      // Treat the attempt as terminal. Never invoke it or its retry policy again.
      row.data.attempts[key]={id:null,status:'cancelled',answer:null};
      row.data.audit.push({actor,key,decision:'abandoned',at:Date.now()});
    }
    return this.#claim(row,{actor,approve,signal});
  }
  #claim(row,{actor,approve,signal}){
    if(row.data.keyset&&this.#keyset!==row.data.keyset)throw Error('Approval keyset mismatch');
    signal?.throwIfAborted();
    if(this.#closed||this.#active.size>=4)throw Error('Workflow capacity unavailable');
    for(const stage of row.data.stages)this.#engine.runtime.assertActive(stage.agent);
    row.data.audit.push({actor,decision:row.state==='scheduled'?'started':'resumed',at:Date.now()});
    row.data.reportId??=randomUUID();
    row.data.deadline??=Date.now()+row.data.maxDurationMs;
    this.#write(row,'running');
    const controller=new AbortController();
    const combined=signal?AbortSignal.any([signal,controller.signal]):controller.signal;
    const done=Promise.resolve().then(()=>this.#execute(row,actor,approve,combined))
      .finally(()=>this.#active.delete(row.id));
    this.#active.set(row.id,{controller,done});
    return done;
  }
  async #execute(row,actor,approve,signal){
    const data=row.data;
    const engine=this.#engine;
    try {
      // A hard exit after the final snapshot link must not create another report.
      if(engine.store?.saveWorkflow){
        let snapshot;
        try {snapshot=await engine.store.load(data.reportId);}
        catch(error){if(error.code!=='ENOENT')throw error;}
        if(snapshot){
          if(snapshot.id!==data.reportId || !['completed','failed','cancelled','exhausted'].includes(snapshot.status))
            throw Error('Invalid final report');
          return this.#finish(row,snapshot.status,data.reportId);
        }
      }
      const remaining=Math.min(data.maxDurationMs,data.deadline-Date.now());
      if(remaining<=0)return this.#finish(row,'exhausted');
      const result=await engine.run(data.stages,{
        runId:data.reportId,maxSteps:data.maxSteps,maxDurationMs:remaining,signal,
        approve:async stage=>{
          const prior=data.audit.find(a=>a.stage===stage.id && ['approved','denied'].includes(a.decision));
          if(prior&&(!this.#keys||prior.decision==='denied'))return prior.decision==='approved';
          let allowed=false;
          try {
            if(typeof approve==='function'){
              const timeout=AbortSignal.timeout(Math.max(1,data.deadline-Date.now()));
              const gate=AbortSignal.any([signal,timeout]);
              gate.throwIfAborted();
              const stopped=new Promise(resolve=>gate.addEventListener('abort',()=>resolve(false),{once:true}));
              const challenge=this.#keys?JSON.stringify({purpose:'agency-stage-approval-v1',actor,workflow:row.id,
                nonce:randomUUID(),deadline:data.deadline,stage,plan:data.stages}):undefined;
              const response=await Promise.race([stopped,approve(structuredClone(stage),gate,challenge)]);
              if(!gate.aborted&&Date.now()<data.deadline){
                if(!this.#keys)allowed=response===true;
                else if(this.#keys.has(actor)&&Buffer.isBuffer(response)&&response.length===64)
                  allowed=verify(null,Buffer.from(challenge),this.#keys.get(actor),response);
              }
            }
          }
          finally {
            data.audit.push({stage:stage.id,actor,decision:allowed?'approved':'denied',at:Date.now()});
            this.#write(row,'running');
          }
          return allowed;
        },
        journal:{
          before:(key,steps,budget)=>{
            const prior=data.attempts[key];
            if(prior){
              if(prior.status==='pending')throw Error('Uncertain workflow attempt');
              budget.reserve(steps);
              return prior;
            }
            data.attempts[key]={status:'pending'};
            this.#write(row,'running');
          },
          after:(key,task)=>{
            data.attempts[key]={id:task.id,status:task.status,answer:task.answer??null};
            this.#write(row,'running');
          }
        }
      });
      return this.#finish(row,result.report.status,result.snapshotId);
    } catch(error){
      this.#write(row,'interrupted');
      throw error;
    }
  }
  #finish(row,state,snapshotId){
    row.data.snapshotId=snapshotId;
    delete row.data.stages;
    for(const attempt of Object.values(row.data.attempts))delete attempt.answer;
    this.#write(row,state);
    return {id:row.id,state,snapshotId,audit:row.data.audit,
      attempts:Object.entries(row.data.attempts).map(([key,v])=>({key,status:v.status}))};
  }
  async close(){
    this.stop();
    this.#closed=true;
    for(const {controller} of this.#active.values())controller.abort();
    await Promise.allSettled([...this.#active.values()].map(entry=>entry.done));
    this.#db.close();
  }
}
