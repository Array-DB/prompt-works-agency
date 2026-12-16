// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-side controls; not an OS sandbox or a provider billing guarantee.
import { realpath, open } from 'node:fs/promises';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { constants } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { performance } from 'node:perf_hooks';
import { GovernancePolicy } from './governance.js';
const integer = n => Number.isSafeInteger(n) && n >= 0;
export class SecurityPolicy extends GovernancePolicy {
  #agents;
  constructor({agents=[], ...options}={}) {
    super(options);
    if (!Array.isArray(agents) || !Array.from(agents).every(a=>typeof a==='string' && a.length)) throw new TypeError('Invalid agents');
    this.#agents=new Set(agents);
  }
  authorizeAgent(agent, tools, steps, duration) {
    if (!this.#agents.has(agent)) throw new Error('Agent denied');
    return this.authorize(tools,steps,duration);
  }
}
// Read-only interface for trusted, non-concurrently-mutated project trees.
export class ProjectReader {
  #root; #limit;
  constructor(root,{maxBytes=65536}={}) {
    if(typeof root!=='string'||!root||!integer(maxBytes)||maxBytes<1||maxBytes>1048576)throw new TypeError('Invalid reader');
    this.#root=resolve(root); this.#limit=maxBytes;
  }
  async read(path) {
    if(typeof path!=='string'||!path||isAbsolute(path)||path.split(/[\\/]/).includes('..'))throw new Error('Path denied');
    const root=await realpath(this.#root), target=await realpath(resolve(root,path));
    const rel=relative(root,target);
    if(!rel||rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel))throw new Error('Path denied');
    const fd=await open(target,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try {
      const stat=await fd.stat(); if(!stat.isFile()||stat.nlink!==1||stat.size>this.#limit)throw new Error('File denied');
      const buffer=Buffer.alloc(this.#limit+1); let offset=0;
      while(offset<buffer.length){const {bytesRead}=await fd.read(buffer,offset,buffer.length-offset,null);if(!bytesRead)break;offset+=bytesRead;}
      if(offset>this.#limit)throw new Error('File too large'); return buffer.subarray(0,offset).toString('utf8');
    } finally {await fd.close();}
  }
}
// Conservative host reservations in integer microdollars; no refunds.
export class UsageBudget {
  #tokens; #money; #deadline; #usedTokens=0; #usedMoney=0;
  constructor({maxTokens,maxMicroUSD,maxDurationMs=30000}) {
    if(!integer(maxTokens)||!integer(maxMicroUSD)||!integer(maxDurationMs)||!maxDurationMs)throw new TypeError('Invalid budget');
    this.#tokens=maxTokens;this.#money=maxMicroUSD;this.#deadline=performance.now()+maxDurationMs;
  }
  reserve({tokens,microUSD}) {
    if(!integer(tokens)||!integer(microUSD)||tokens>this.#tokens-this.#usedTokens||microUSD>this.#money-this.#usedMoney||performance.now()>=this.#deadline)throw new Error('Usage budget denied');
    this.#usedTokens+=tokens;this.#usedMoney+=microUSD;
  }
  snapshot(){return Object.freeze({reservedTokens:this.#usedTokens,reservedMicroUSD:this.#usedMoney,remainingTokens:this.#tokens-this.#usedTokens,remainingMicroUSD:this.#money-this.#usedMoney,remainingMs:Math.max(0,Math.floor(this.#deadline-performance.now()))});}
}
// Metadata only, bounded in-memory trace buffer.
export class TraceCollector {
  #events=[]; #limit; #db; #closed=false;
  constructor({limit=1000,file}={}){
    if(!integer(limit)||limit<1||limit>10000)throw new TypeError('Invalid trace limit');
    this.#limit=limit;
    if(file){
      mkdirSync(dirname(file),{recursive:true,mode:0o700});
      this.#db=new DatabaseSync(file);
      try {
        this.#db.exec('CREATE TABLE IF NOT EXISTS traces (seq INTEGER PRIMARY KEY, event TEXT NOT NULL)');
        this.#db.prepare('DELETE FROM traces WHERE seq NOT IN (SELECT seq FROM traces ORDER BY seq DESC LIMIT ?)').run(limit);
        this.#events=this.#db.prepare('SELECT event FROM traces ORDER BY seq').all().map(row=>Object.freeze(JSON.parse(row.event)));
      } catch(error){this.#db.close();throw error;}
    }
  }
  record({type,task}) {
    if(this.#closed)throw new Error('Trace collector closed');
    if(!['started','tool.pending','tool.completed','finished'].includes(type)||!task||typeof task.id!=='string'||!task.id||task.id.length>256||typeof task.status!=='string'||task.status.length>80||(task.correlationId!==undefined&&(typeof task.correlationId!=='string'||task.correlationId.length>256))||!Array.isArray(task.steps))throw new TypeError('Invalid trace event');
    const at=performance.now(), timestamp=new Date().toISOString();
    const started=type==='finished'?this.#events.find(e=>e.taskId===task.id&&e.type==='started'):null;
    const elapsed=started?Date.parse(timestamp)-Date.parse(started.timestamp):null;
    const event=Object.freeze({type,taskId:task.id,...(task.correlationId?{correlationId:task.correlationId}:{}),status:task.status,steps:task.steps.length,at,timestamp,...(type==='finished'?{durationMs:elapsed!==null&&elapsed>=0?elapsed:null}:{})});
    if(this.#db){
      this.#db.exec('BEGIN IMMEDIATE');
      try {
        this.#db.prepare('INSERT INTO traces(event) VALUES (?)').run(JSON.stringify(event));
        this.#db.prepare('DELETE FROM traces WHERE seq NOT IN (SELECT seq FROM traces ORDER BY seq DESC LIMIT ?)').run(this.#limit);
        const events=this.#db.prepare('SELECT event FROM traces ORDER BY seq').all().map(row=>Object.freeze(JSON.parse(row.event)));
        this.#db.exec('COMMIT');
        this.#events=events;
      }catch(error){this.#db.exec('ROLLBACK');throw error;}
    }
    if(!this.#db){this.#events.push(event);if(this.#events.length>this.#limit)this.#events.shift();}
  }
  list(){return [...this.#events];}
  metrics(){
    const finished=this.#events.filter(e=>e.type==='finished');
    const durations=finished.map(e=>e.durationMs).filter(Number.isFinite).sort((a,b)=>a-b);
    const percentile=q=>durations.length?durations[Math.ceil(q*durations.length)-1]:null;
    return {
      events:this.#events.length,finished:finished.length,
      completed:finished.filter(e=>e.status==='completed').length,
      failed:finished.filter(e=>e.status==='failed').length,
      cancelled:finished.filter(e=>e.status==='cancelled').length,
      exhausted:finished.filter(e=>e.status==='exhausted').length,
      durationSamples:durations.length,missingDurations:finished.length-durations.length,
      meanDurationMs:durations.length?durations.reduce((a,b)=>a+b,0)/durations.length:null,
      p50Ms:percentile(0.5),p95Ms:percentile(0.95),p99Ms:percentile(0.99)
    };
  }
  close(){if(this.#closed)return;this.#db?.close();this.#closed=true;}
}
export function securityDiagnostics({policy,reader,budget,traces}={}) {
  return Object.freeze({agentPolicy:policy instanceof SecurityPolicy,projectReader:reader instanceof ProjectReader,usageReservations:budget instanceof UsageBudget,traceCollector:traces instanceof TraceCollector,osSandbox:false,providerHardLimits:false,independentReview:false});
}
