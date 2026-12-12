// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {resolve,join} from 'node:path';
import {AgentMemoryStore} from './memory.js';
import {SharedMemoryStore} from './shared-memory.js';
import {MemoryRetriever} from './retrieval.js';
import {MemoryGovernance} from './memory-governance.js';

// Explicit local Ollama adapter; no cloud fallback or redirects.
export function ollamaEmbeddings({model,dimensions,fetcher=globalThis.fetch}={}) {
  if(typeof model!=='string'||!model.trim()||model.length>150||!Number.isInteger(dimensions)||dimensions<1||dimensions>4096||typeof fetcher!=='function')throw new TypeError('Invalid embedding configuration');
  return Object.freeze({id:`ollama:${model}`,dimensions,async embed(input,{signal}={}){
    const response=await fetcher('http://127.0.0.1:11434/api/embed',{method:'POST',redirect:'error',headers:{'content-type':'application/json'},body:JSON.stringify({model,input,truncate:false}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(30000)]):AbortSignal.timeout(30000)});
    if(!response.ok)throw new Error('Embedding request failed');
    const data=await response.json();
    if(!Array.isArray(data.embeddings)||data.embeddings.length!==1||!Array.isArray(data.embeddings[0])||data.embeddings[0].length!==dimensions||data.embeddings[0].some(x=>!Number.isFinite(x)))throw new Error('Invalid embedding response');
    return data.embeddings[0];
  }});
}
// Trusted host composition; shared grants remain explicit and session-local.
export class MemoryEngine {
  #resources=[]; #active=new Set(); #closed=false; #closing; #guard; #retention;
  constructor(agency,teams,{directory,provider,memoryKey,migrateMemory,guard=()=>{},retention=[]}={}) {
    if(typeof directory!=='string'||!directory.trim()||typeof guard!=='function'||!Array.isArray(retention)||retention.length>100)throw new TypeError('Invalid memory configuration');
    this.#guard=guard; this.#retention=structuredClone(retention);
    const file=join(resolve(directory),'memory.db');
    const own=x=>{this.#resources.push(x);return x;};
    try {this.private=own(new AgentMemoryStore(agency,{file,memoryKey,migrateMemory}));this.shared=own(new SharedMemoryStore(teams,{file,memoryKey,migrateMemory,guard}));this.governance=own(new MemoryGovernance({file,memoryKey}));this.retriever=provider?own(new MemoryRetriever({file,provider})):null;
      for(const rule of this.#retention)this.governance.preview(rule);
    }catch(e){for(const r of this.#resources.reverse())r.close();throw e;}
  }
  #check(agent){if(this.#closed)throw new Error('Memory engine closed');this.#guard(agent);}
  #wrap(agent,handle){return Object.freeze(Object.fromEntries(Object.entries(handle).map(([key,fn])=>[key,(...args)=>{this.#check(agent);return fn(...args);}])));}
  forAgent(agent){this.#check(agent);return this.#wrap(agent,this.private.forAgent(agent));}
  forMember(team,agent){this.#check(agent);return this.#wrap(agent,this.shared.forMember(team,agent));}
  async search(agent,{team,query,limit=10,hybrid=false,signal}={}){
    const handle=team?this.forMember(team,agent):this.forAgent(agent);signal?.throwIfAborted();
    if(!hybrid)return handle.search({query,limit});
    if(!this.retriever)throw new Error('Embedding provider required');
    const verify=team?this.shared.pinRead(team,agent):()=>this.#check(agent);
    const checked={visible:(id,content)=>{verify();return handle.visible(id,content);},search:options=>{verify();return handle.search(options);}};
    const p=this.retriever.search(checked,{query,limit,signal}).then(result=>{verify();return result;});this.#active.add(p);try{return await p;}finally{this.#active.delete(p);}
  }
  maintain({confirm=false}={}){if(this.#closed)throw new Error('Memory engine closed');return this.#retention.map(rule=>{const plan=this.governance.preview(rule);return confirm===true?this.governance.apply(plan,{confirm:true}):plan;});}
  inventory(agents){return agents.map(agent=>{try{const handle=this.forAgent(agent);return {agent,recent:handle.search({limit:100}).reduce((counts,r)=>(counts[r.kind]=(counts[r.kind]??0)+1,counts),{})};}catch{return {agent,unavailable:true};}});}
  close(){if(this.#closing)return this.#closing;this.#closed=true;this.#closing=(async()=>{await Promise.allSettled([...this.#active]);for(const r of this.#resources.reverse())r.close();})();return this.#closing;}
}
