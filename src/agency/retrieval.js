// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-supplied embedding adapter. Only authorized, currently visible records are ranked.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

function normalize(vector, dimensions) {
  if (!Array.isArray(vector) || vector.length !== dimensions || Array.from(vector).some(v => typeof v !== 'number' || !Number.isFinite(v))) throw new TypeError('Invalid embedding vector');
  const scale = Math.max(...vector.map(Math.abs));
  if (!scale) throw new TypeError('Zero embedding vector');
  const scaled = vector.map(v => v / scale);
  const norm = Math.hypot(...scaled);
  return scaled.map(v => v / norm);
}
export class MemoryRetriever {
  #db; #embed; #model; #dimensions;
  constructor({file, provider} = {}) {
    if (typeof file !== 'string' || !file.trim() || file === ':memory:' || typeof provider?.id !== 'string' || !provider.id.trim() || provider.id.length > 200 || !Number.isInteger(provider.dimensions) || provider.dimensions < 1 || provider.dimensions > 4096 || typeof provider.embed !== 'function') throw new TypeError('Invalid embedding configuration');
    this.#model = provider.id; this.#dimensions = provider.dimensions; this.#embed = provider.embed.bind(provider);
    const path = resolve(file); mkdirSync(dirname(path), {recursive:true,mode:0o700}); closeSync(openSync(path,'a',0o600));
    this.#db = new DatabaseSync(path);
    try { this.#db.exec('CREATE TABLE IF NOT EXISTS agency_vectors_v1 (model TEXT, dimensions INTEGER, digest TEXT, vector TEXT NOT NULL, PRIMARY KEY(model,dimensions,digest))'); } catch(e) { this.#db.close(); throw e; }
  }
  async search(memory, {query, limit=10, candidates=100, keywordWeight=0.25, signal} = {}) {
    if (typeof memory?.search !== 'function' || typeof query !== 'string' || !query.trim() || query.length > 1000 || !Number.isInteger(candidates) || candidates<1 || candidates>100 || !Number.isInteger(limit) || limit<1 || limit>candidates || !Number.isFinite(keywordWeight) || keywordWeight<0 || keywordWeight>1) throw new TypeError('Invalid retrieval options');
    signal?.throwIfAborted();
    // Reserve room for old literal hits before admitting recent semantic candidates.
    const shortlist = () => {
      const byId = new Map();
      for (const record of memory.search({query,limit:candidates})) byId.set(record.id,record);
      if(byId.size<candidates) for(const record of memory.search({limit:candidates})){
        byId.set(record.id,record);
        if(byId.size>=candidates) break;
      }
      return [...byId.values()];
    };
    const visibleNow = record => typeof memory.visible==='function'
      ? memory.visible(record.id,record.content)
      : shortlist().some(r=>r.id===record.id && r.content===record.content);
    const records = shortlist();
    if (!records.length) return [];
    const q = normalize(await this.#embed(query,{signal}),this.#dimensions);
    const results=[];
    for (const record of records) {
      signal?.throwIfAborted();
      // Recheck access after each asynchronous operation; revoked handles throw.
      if (!visibleNow(record)) continue;
      const digest=createHash('sha256').update(JSON.stringify([record.id,record.content])).digest('hex');
      const args=[this.#model,this.#dimensions,digest];
      const cached=this.#db.prepare('SELECT vector FROM agency_vectors_v1 WHERE model=? AND dimensions=? AND digest=?').get(...args);
      const v=normalize(cached ? JSON.parse(cached.vector) : await this.#embed(record.content,{signal}),this.#dimensions);
      signal?.throwIfAborted();
      if (!visibleNow(record)) continue;
      if (!cached) this.#db.prepare('INSERT OR IGNORE INTO agency_vectors_v1 VALUES (?,?,?,?)').run(...args,JSON.stringify(v));
      const similarity=Math.max(-1,Math.min(1,v.reduce((sum,x,i)=>sum+x*q[i],0)));
      const terms=[...new Set(query.trim().toLowerCase().split(/\s+/u))];
      const keyword=terms.filter(t=>record.content.toLowerCase().includes(t)).length/terms.length;
      results.push({...record,similarity,score:(1-keywordWeight)*(similarity+1)/2+keywordWeight*keyword});
    }
    const visible=new Map(shortlist().map(r=>[r.id,r.content]));
    return results.filter(r=>visible.get(r.id)===r.content).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,limit);
  }
  close(){this.#db.close();}
}

// Offline distributional embedding. Each reference passage is a context axis.
// Token vectors share weight when terms co-occur across the training corpus.
export function contextEmbeddings(passages){
  if(!Array.isArray(passages)||passages.length<2||passages.length>1024||
    Array.from(passages).some(s=>typeof s!=='string'||!s.trim()||s.length>4096)||
    passages.join('').length>1000000)throw Error('Invalid context corpus');
  const tokens=text=>new Set(text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)??[]);
  const contexts=new Map();
  passages.forEach((s,i)=>{
    for(const word of tokens(s)){
      if(!contexts.has(word))contexts.set(word,[]);
      contexts.get(word).push(i);
    }
  });
  const dimensions=passages.length+64;
  const id='context-v1-'+createHash('sha256').update(JSON.stringify(passages)).digest('hex');
  return Object.freeze({id,dimensions,embed(text,{signal}={}){
    signal?.throwIfAborted();
    if(typeof text!=='string'||text.length>100000)throw Error('Invalid embedding input');
    const vector=Array(dimensions).fill(0);
    for(const term of tokens(text)){
      const rows=contexts.get(term);
      if(!rows)continue;
      const weight=Math.log((passages.length+1)/rows.length)/Math.sqrt(rows.length);
      for(const row of rows)vector[row]+=weight;
    }
    // Unknown terms get sparse hashed features instead of one shared vector.
    if(!vector.some(Boolean)){
      const words=tokens(text);
      if(!words.size)words.add(text);
      for(const word of words){
        const hash=createHash('sha256').update(word).digest();
        vector[dimensions-64+hash[0]%64]+=1;
      }
    }
    return vector;
  }});
}
