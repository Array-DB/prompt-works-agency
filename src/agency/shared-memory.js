import {configureMemory} from './memory-crypto.js';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { AgentTeams } from './teams.js';

// Trusted host owns membership and grants. Grants are session-local and deny by default.
export class SharedMemoryStore {
  #db; #teams; #guard; #grants = new Map();
  constructor(teams, {file,memoryKey,migrateMemory,guard} = {}) {
    if (!(teams instanceof AgentTeams) || typeof file !== 'string' || !file.trim() || file === ':memory:') throw new TypeError('Team registry and persistent file required');
    this.#teams = teams; this.#guard=guard;
    const path = resolve(file);
    mkdirSync(dirname(path), {recursive:true, mode:0o700});
    closeSync(openSync(path,'a',0o600));
    this.#db = new DatabaseSync(path);
    try { this.#db.exec(`CREATE TABLE IF NOT EXISTS agency_shared_memory_v1 (
      id TEXT PRIMARY KEY, team TEXT NOT NULL, author TEXT NOT NULL,
      content TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL
    ); CREATE INDEX IF NOT EXISTS agency_shared_team_v1 ON agency_shared_memory_v1(team,created_at);`); configureMemory(this.#db,{memoryKey,migrateMemory}); }
    catch(error) { this.#db.close(); throw error; }
  }
  #member(team, agent) {
    this.#guard?.(agent);
    if (!this.#teams.get(team).members.some(m => m?.agent === agent)) throw new Error('Shared memory member denied');
  }
  grant(team, agent, {read=false, write=false} = {}) {
    this.#member(team,agent);
    if(typeof read !== 'boolean' || typeof write !== 'boolean') throw new TypeError('Invalid shared memory permissions');
    this.#grants.set(JSON.stringify([team,agent]),{read,write});
  }
  revoke(team,agent) { return this.#grants.delete(JSON.stringify([team,agent])); }
  #authorize(team,agent,permission) {
    this.#member(team,agent);
    if (!this.#grants.get(JSON.stringify([team,agent]))?.[permission]) throw new Error('Shared memory permission denied');
  }
  pinRead(team,agent){
    this.#authorize(team,agent,'read');
    const key=JSON.stringify([team,agent]);
    const grant=this.#grants.get(key);
    return ()=>{
      this.#authorize(team,agent,'read');
      if(this.#grants.get(key)!==grant)throw Error('Shared memory grant changed');
    };
  }
  forMember(team,agent) {
    this.#member(team,agent);
    return Object.freeze({
      remember: ({content,source}) => {
        this.#authorize(team,agent,'write');
        if(typeof content !== 'string' || !content.trim() || content.length>16000 || typeof source !== 'string' || !source.trim() || source.length>2000) throw new TypeError('Invalid shared memory record');
        const record={id:randomUUID(),team,author:agent,content,source,createdAt:new Date().toISOString()};
        this.#db.prepare("INSERT INTO agency_shared_memory_v1 VALUES (?,?,?,pw_write(?,?,?,?,'content'),pw_write(?,?,?,?,'source'),?)")
          .run(record.id,team,agent,content,record.id,team,agent,source,record.id,team,agent,record.createdAt);
        return record;
      },
      visible: (id,content) => {
        this.#authorize(team,agent,'read');
        const row=this.#db.prepare("SELECT pw_read(content,id,team,author,'content') AS content FROM agency_shared_memory_v1 WHERE team=? AND id=?").get(team,id);
        return !!row && row.content===content;
      },
      search: ({query='',limit=20}={}) => {
        this.#authorize(team,agent,'read');
        if(typeof query !== 'string' || query.length>1000 || !Number.isInteger(limit) || limit<1 || limit>100) throw new TypeError('Invalid shared memory search');
        return this.#db.prepare("SELECT id,team,author,pw_read(content,id,team,author,'content') AS content,pw_read(source,id,team,author,'source') AS source,created_at AS createdAt FROM agency_shared_memory_v1 WHERE team=? AND instr(lower(pw_read(content,id,team,author,'content')),lower(?))>0 ORDER BY created_at DESC,id DESC LIMIT ?").all(team,query,limit).map(r=>({...r}));
      },
    });
  }
  close() { this.#grants.clear(); this.#db.close(); }
}
