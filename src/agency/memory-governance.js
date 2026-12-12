import {configureMemory} from './memory-crypto.js';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { statSync } from 'node:fs';
const kinds = ['working','episodic','semantic','procedural','experience','shared'];
const digest = r => createHash('sha256').update(JSON.stringify([r.id,r.content])).digest('hex');
// Trusted host maintenance only. Never expose this object as an agent tool.
export class MemoryGovernance {
  #db; #plans = new WeakMap();
  constructor({file,memoryKey}={}) {
    if(typeof file !== 'string' || !file.trim() || !statSync(resolve(file)).isFile()) throw new TypeError('Existing database required');
    this.#db = new DatabaseSync(resolve(file));
    try {configureMemory(this.#db,{memoryKey});}catch(error){this.#db.close();throw error;}
  }
  #table(name) { return !!this.#db.prepare('SELECT 1 FROM sqlite_master WHERE type=\'table\' AND name=?').get(name); }
  preview({scope, owner, retentionDays={}, deduplicate=false, limit=100, now=Date.now()}={}) {
    if(!['private','shared'].includes(scope)||typeof owner!=='string'||!owner.trim()||typeof deduplicate!=='boolean'||!Number.isInteger(limit)||limit<1||limit>1000||!Number.isSafeInteger(now)||Math.abs(now)>8.64e15||!retentionDays||typeof retentionDays!=='object'||Array.isArray(retentionDays)) throw new TypeError('Invalid maintenance options');
    for(const [kind,days] of Object.entries(retentionDays)) if(!kinds.includes(kind)||!Number.isInteger(days)||days<1||days>36500) throw new TypeError('Invalid retention policy');
    const table=scope==='private'?'agency_memory_v1':'agency_shared_memory_v1';
    const column=scope==='private'?'owner':'team';
    const rows=this.#table(table)?this.#db.prepare(`SELECT *, pw_read(content,id,${column},${scope==='shared'?'author':'kind'},'content') AS decoded, ${scope==='shared'?"'shared'":"kind"} AS category FROM ${table} WHERE ${column}=? ORDER BY created_at DESC,id DESC LIMIT 10001`).all(owner):[];
    if(rows.length>10000) throw new Error('Maintenance scope exceeds 10000 records');
    const seen=new Map(), selected=[];
    for(const r of rows){
      const days=Object.hasOwn(retentionDays,r.category)?retentionDays[r.category]:undefined;
      const expired=days!==undefined && Date.parse(r.created_at)<now-days*86400000;
      // Only exact episodic duplicates; never collapse structured evidence or active working records.
      const key=r.decoded;
      const duplicate=deduplicate&&r.category==='episodic'&&seen.has(key);
      if(!expired&&!duplicate&&r.category==='episodic') seen.set(key,r);
      if((expired||duplicate)&&selected.length<limit) selected.push({row:r,reason:expired?'expired':'duplicate',anchor:expired?null:seen.get(key)});
    }
    const plan=Object.freeze({scope,owner,records:Object.freeze(selected.map(({row,reason})=>Object.freeze({id:row.id,kind:row.category,reason}))) });
    this.#plans.set(plan,{table,column,selected}); return plan;
  }
  apply(plan,{confirm=false}={}) {
    if(confirm!==true||!this.#plans.has(plan)) throw new Error('Explicit confirmation and original preview required');
    const {table,column,selected}=this.#plans.get(plan);
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      let deleted=0,vectorsDeleted=0;
      for(const {row,anchor} of selected){
        if(anchor){const survivor=this.#db.prepare(`SELECT * FROM ${table} WHERE id=? AND ${column}=?`).get(anchor.id,plan.owner);if(!survivor||Object.keys(survivor).some(k=>survivor[k]!==anchor[k]))throw new Error('Maintenance duplicate anchor is stale');}
        const current=this.#db.prepare(`SELECT * FROM ${table} WHERE id=? AND ${column}=?`).get(row.id,plan.owner);
        if(!current||Object.keys(current).some(k=>current[k]!==row[k])) throw new Error('Maintenance preview is stale');
        deleted+=this.#db.prepare(`DELETE FROM ${table} WHERE id=? AND ${column}=?`).run(row.id,plan.owner).changes;
        if(this.#table('agency_vectors_v1')) vectorsDeleted+=this.#db.prepare('DELETE FROM agency_vectors_v1 WHERE digest=?').run(digest({id:row.id,content:row.decoded})).changes;
      }
      this.#db.exec('COMMIT'); this.#plans.delete(plan); return {deleted,vectorsDeleted};
    } catch(e){this.#db.exec('ROLLBACK');throw e;}
  }
  close(){this.#db.close();this.#plans=new WeakMap();}
}
