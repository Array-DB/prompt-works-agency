// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {dirname} from 'node:path';
import {normalizeUsage} from './provider-tools.js';
const valid=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x);
export class ProviderIntelligence {
  #pins=new Map();
  #priority; #monitor; #checks=new Map(); #closed=false;
  #db; #routes=new Map(); #health=new Map(); #preferences=new Map();
  constructor(agency,{file=':memory:',priority='latency'}={}){
    if(!['latency','cost'].includes(priority))throw Error('Invalid routing priority');
    this.#priority=priority;
    this.agency=agency;if(file!==':memory:'){mkdirSync(dirname(file),{recursive:true,mode:0o700});closeSync(openSync(file,'a',0o600));}this.#db=new DatabaseSync(file);this.#db.exec('CREATE TABLE IF NOT EXISTS provider_attempts(route TEXT, status TEXT, input INTEGER, output INTEGER, usd REAL, latency REAL, created TEXT)');}
  register({id,provider,model,capabilities=[],inputRate,outputRate}){if(!valid(id)||!valid(provider)||this.#routes.has(id)||typeof model!=='string'||!model.trim()||model.length>256||!Array.isArray(capabilities)||!Array.from(capabilities).every(valid)||[inputRate,outputRate].some(v=>v!==undefined&&(!Number.isFinite(v)||v<0)))throw Error('Invalid route');const r=Object.freeze({id,provider,model,capabilities:Object.freeze([...capabilities]),inputRate,outputRate});this.#routes.set(id,r);return r;}
  prefer(agent,route){this.agency.agents.get(agent);if(!this.#routes.has(route))throw Error('Unknown route');this.#preferences.set(agent,route);}
  eligible(agent,required=[]){
    if(!Array.isArray(required)||!Array.from(required).every(valid))throw Error('Invalid capabilities');
    const preferred=this.#preferences.get(agent);
    const latency=r=>this.#health.get(r.id)?.latencyMs??Infinity;
    const cost=r=>r.inputRate===undefined||r.outputRate===undefined?Infinity:r.inputRate+r.outputRate;
    return [...this.#routes.values()].filter(r=>required.every(c=>r.capabilities.includes(c))&&
      this.#health.get(r.id)?.available!==false).sort((a,b)=>
        Number(b.id===preferred)-Number(a.id===preferred)||
        (this.#priority==='cost'?cost(a)-cost(b):0)||latency(a)-latency(b));
  }
  async probe(id,check,{timeoutMs=5000,signal}={}){
    const route=this.#routes.get(id);
    if(this.#closed||!route||typeof check!=='function'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)
      throw Error('Invalid probe');
    signal?.throwIfAborted();
    const controller=new AbortController();
    const combined=signal?AbortSignal.any([signal,controller.signal]):controller.signal;
    const start=performance.now();
    const timer=setTimeout(()=>controller.abort(),timeoutMs);
    this.#checks.get(id)?.abort();
    this.#checks.set(id,controller);
    let available=false;
    try{
      const interrupted=new Promise(resolve=>combined.addEventListener('abort',()=>resolve(false),{once:true}));
      available=await Promise.race([interrupted,check(route,{signal:combined})])===true&&!combined.aborted;
    }catch{ /* Do not persist provider error text. */ }
    finally{clearTimeout(timer);}
    const health=Object.freeze({available,latencyMs:performance.now()-start,checkedAt:new Date().toISOString()});
    if(this.#checks.get(id)===controller){
      this.#checks.delete(id);
      if(!this.#closed&&!signal?.aborted)this.#health.set(id,health);
    }
    signal?.throwIfAborted();
    return health;
  }
  monitor(check,{intervalMs=60000,timeoutMs=5000}={}){
    if(this.#closed||this.#monitor||typeof check!=='function'||!Number.isInteger(intervalMs)||
      intervalMs<100||intervalMs>2147483647||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60000)
      throw Error('Invalid or active monitor');
    const controller=new AbortController();
    const signal=controller.signal;
    let timer;
    const stop=()=>{
      if(signal.aborted)return;
      clearTimeout(timer);
      this.#monitor=undefined;
      controller.abort();
    };
    this.#monitor=stop;
    const cycle=async()=>{
      const results=await Promise.allSettled([...this.#routes.keys()].map(id=>this.probe(id,check,{signal,timeoutMs})));
      if(!signal.aborted)timer=setTimeout(cycle,intervalMs).unref();
      return results;
    };
    return Object.freeze({ready:cycle(),stop});
  }
  #record(r,status,usage,start){const {input,output}=normalizeUsage(usage??{});const usd=status==='completed'&&input!==null&&output!==null&&r.inputRate!==undefined&&r.outputRate!==undefined?(input*r.inputRate+output*r.outputRate)/1e6:null;this.#db.prepare('INSERT INTO provider_attempts VALUES(?,?,?,?,?,?,?)').run(r.id,status,input,output,usd,performance.now()-start,new Date().toISOString());}
  pin(agent,route){
    this.agency.agents.get(agent);
    if(this.#pins.has(agent)||!this.#routes.has(route))throw Error('Invalid or already pinned route');
    this.#pins.set(agent,route);
  }
  async run(agent,prompt,{required=[],fallback=false,provider,model,signal,outputMode}={}){
    signal?.throwIfAborted();
    this.agency.assertExecutable(agent);
    const pin=this.#pins.get(agent);
    const profile=this.agency.agents.get(agent);
    const routes=this.eligible(agent,required).filter(r=>
      (!pin||r.id===pin)&&(!provider||provider===r.provider)&&(!model||model===r.model)&&
      (!profile.provider||profile.provider===r.provider)&&(!profile.model||profile.model===r.model));
    if(!routes.length)throw Error('No eligible route');
    for(const r of routes){
      signal?.throwIfAborted();
      if(this.#health.get(r.id)?.available===false)continue;
      const start=performance.now();
      let result;
      try{
        result=await this.agency.run(agent,prompt,{provider:r.provider,model:r.model,signal,strictTarget:true,...(outputMode?{outputMode}:{})});
      }catch(error){
        this.#record(r,signal?.aborted?'cancelled':'failed',null,start);
        signal?.throwIfAborted();
        // Connection refusal happens before dispatch. Never replay ambiguous timeouts.
        const refused=error?.cause?.code==='ECONNREFUSED'&&error.cause.syscall==='connect';
        if(fallback!==true||(!refused&&![429,503,502,504].includes(Number(error.status))))throw error;
        continue;
      }
      if(result.provider!==r.provider||result.model!==r.model){
        this.#record(r,'mismatch',null,start);
        throw Error('Provider target mismatch');
      }
      this.#record(r,'completed',result.usage,start);
      return result;
    }
    throw Error('Eligible providers unavailable');
  }
  diagnostics(){return [...this.#routes.values()].map(r=>({id:r.id,provider:r.provider,model:r.model,capabilities:r.capabilities,health:this.#health.get(r.id)??null}));}
  metrics(){return this.#db.prepare("SELECT route,count(*) attempts,sum(status='completed') completed,sum(input) input,sum(output) output,sum(usd) estimatedUSD,count(usd) pricedAttempts,avg(latency) averageLatencyMs FROM provider_attempts GROUP BY route ORDER BY route").all();}
  close(){
    if(this.#closed)return;
    this.#closed=true;
    this.#monitor?.();
    for(const c of this.#checks.values())c.abort();
    this.#checks.clear();
    this.#db.close();
  }
}
