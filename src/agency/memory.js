import {configureMemory} from './memory-crypto.js';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { DatabaseSync } from 'node:sqlite';
import { randomUUID, createHash } from 'node:crypto';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// Host-owned storage. Agent identity is asserted by trusted application code.
export class AgentMemoryStore {
  #db; #agency;
  constructor(agency, { file,memoryKey,migrateMemory } = {}) {
    if (typeof file !== 'string' || !file.trim() || file === ':memory:') throw new TypeError('Persistent memory file required');
    this.#agency = agency;
    const path = resolve(file);
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    closeSync(openSync(path, 'a', 0o600));
    this.#db = new DatabaseSync(path);
    try {
      this.#db.exec(`CREATE TABLE IF NOT EXISTS agency_memory_v1 (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL,
        content TEXT NOT NULL, created_at TEXT NOT NULL
      ); CREATE INDEX IF NOT EXISTS agency_memory_owner_v1 ON agency_memory_v1(owner, kind, created_at);`);
    configureMemory(this.#db,{memoryKey,migrateMemory});
    } catch (error) { this.#db.close(); throw error; }
  }
  forAgent(owner) {
    this.#agency.agents.get(owner);
    const check=()=>this.#agency.assertExecutable?.(owner);
    check();
    const db = this.#db;
    const insert=r=>db.prepare("INSERT INTO agency_memory_v1 VALUES (?,?,?,pw_write(?,?,?,?,'content'),?)")
      .run(r.id,owner,r.kind,r.content,r.id,owner,r.kind,r.createdAt);
    const kindCheck = kind => {
      if (!['working', 'episodic'].includes(kind)) throw new TypeError('Invalid memory kind');
    };
    // Structured records use the existing table, avoiding a destructive migration.
    const structured = (kind, key, payload, source, version) => {
      if (typeof key !== 'string' || !key.trim() || key.length > 200 ||
          typeof source !== 'string' || !source.trim() || source.length > 2000)
        throw new TypeError('Invalid knowledge identity or provenance');
      const content = JSON.stringify({schema:1,key,source,version,verified:false,...payload});
      if (content.length > 16000) throw new TypeError('Structured memory too large');
      const record = {id:randomUUID(),owner,kind,content,createdAt:new Date().toISOString()};
      insert(record);
      return record;
    };
    const methods={
      rememberFact({key, statement, source}) {
        if(typeof statement !== 'string' || !statement.trim() || statement.length > 8000) throw new TypeError('Invalid statement');
        return structured('semantic',key,{statement},source,1);
      },
      rememberProcedure({key, steps, source, version=1}) {
        if(!Number.isSafeInteger(version)||version<1||!Array.isArray(steps)||steps.length<1||steps.length>30||Array.from(steps).some(s=>typeof s!=='string'||!s.trim()||s.length>1000)) throw new TypeError('Invalid procedure');
        return structured('procedural',key,{steps:[...steps]},source,version);
      },
      rememberExperience(content) {
        if (typeof content !== "string" || !content.trim() || content.length > 16000) throw new TypeError("Invalid experience content");
        const record = {id:randomUUID(),owner,kind:"experience",content,createdAt:new Date().toISOString()};
        insert(record);
        return record;
      },
      remember({ kind, content }) {
        kindCheck(kind);
        if (typeof content !== 'string' || !content.trim() || content.length > 16000) throw new TypeError('Invalid memory content');
        const record = { id: randomUUID(), owner, kind, content, createdAt: new Date().toISOString() };
        insert(record);
        return record;
      },
      visible(id,content) {
        const row=db.prepare("SELECT pw_read(content,id,owner,kind,'content') AS content FROM agency_memory_v1 WHERE owner=? AND id=?").get(owner,id);
        return !!row && row.content===content;
      },
      search({ query = '', kind, limit = 20 } = {}) {
        if (kind !== undefined && !['semantic','procedural','experience'].includes(kind)) kindCheck(kind);
        if (typeof query !== 'string' || query.length > 1000 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new TypeError('Invalid memory search');
        return db.prepare(`SELECT id, owner, kind, pw_read(content,id,owner,kind,'content') AS content, created_at AS createdAt FROM agency_memory_v1
          WHERE owner = ? AND (? IS NULL OR kind = ?) AND instr(lower(pw_read(content,id,owner,kind,'content')), lower(?)) > 0
          ORDER BY created_at DESC, id DESC LIMIT ?`).all(owner, kind ?? null, kind ?? null, query, limit).map(row => ({...row}));
      },
      forget(id) {
        if (typeof id !== 'string') throw new TypeError('Invalid memory id');
        db.exec('BEGIN IMMEDIATE');
        try {
          const record = db.prepare("SELECT pw_read(content,id,owner,kind,'content') AS content FROM agency_memory_v1 WHERE owner = ? AND id = ?").get(owner,id);
          if (record && db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='agency_vectors_v1'").get()) {
            const digest = createHash('sha256').update(JSON.stringify([id,record.content])).digest('hex');
            db.prepare('DELETE FROM agency_vectors_v1 WHERE digest = ?').run(digest);
          }
          const deleted = db.prepare('DELETE FROM agency_memory_v1 WHERE owner = ? AND id = ?').run(owner,id).changes === 1;
          db.exec('COMMIT');
          return deleted;
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      },
    };
    return Object.freeze(Object.fromEntries(Object.entries(methods).map(([name,fn])=>
      [name,(...args)=>{check();return fn(...args);}])));
  }
  close() { this.#db.close(); }
}
