// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-approved guidance only; never modifies the agent registry or executes lessons.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { LessonEngine } from './lessons.js';

export class AdaptiveProfiles {
  #db; #agency; #lessons;
  constructor(agency, lessons, {file}={}) {
    if(typeof agency?.agents?.get!=='function' || !(lessons instanceof LessonEngine) || typeof file!=='string' || !file.trim() || file===':memory:') throw new TypeError('Agency, lesson registry and persistent file required');
    this.#agency=agency; this.#lessons=lessons;
    const path=resolve(file); mkdirSync(dirname(path),{recursive:true,mode:0o700}); closeSync(openSync(path,'a',0o600));
    this.#db=new DatabaseSync(path);
    try {this.#db.exec('CREATE TABLE IF NOT EXISTS agency_adaptive_profiles_v1 (agent TEXT PRIMARY KEY, base TEXT NOT NULL, guidance TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS agency_profile_history_v1 (agent TEXT NOT NULL, version INTEGER NOT NULL, base TEXT NOT NULL, guidance TEXT NOT NULL, updated_at TEXT NOT NULL, restored_from INTEGER, PRIMARY KEY(agent,version))');} catch(e){this.#db.close();throw e;}
  }
  #base(agent) {
    this.#agency.assertExecutable?.(agent);
    const a=this.#agency.agents.get(agent);
    if(typeof a.instructions!=='string') throw new TypeError('Invalid base instructions');
    return {instructions:a.instructions,tools:[...(a.tools??[])],provider:a.provider??null,model:a.model??null};
  }
  #guidance(agent,ids) {
    return ids.map(id=>{const l=this.#lessons.validatedCandidate(agent,id);return Object.freeze({id:l.id,family:l.family,version:l.version,lesson:l.lesson,validationId:l.validationId,evidenceIds:l.evidenceIds});});
  }
  #latest(agent) {
    return this.#db.prepare('SELECT * FROM agency_profile_history_v1 WHERE agent=? ORDER BY version DESC LIMIT 1').get(agent);
  }
  #seed(agent) {
    const row=this.#db.prepare('SELECT * FROM agency_adaptive_profiles_v1 WHERE agent=?').get(agent);
    if(row&&!this.#latest(agent)) this.#db.prepare('INSERT INTO agency_profile_history_v1 VALUES (?,?,?,?,?,NULL)').run(agent,1,row.base,row.guidance,row.updated_at);
  }
  #record(row) {
    const base=JSON.parse(row.base), guidance=JSON.parse(row.guidance);
    return Object.freeze({schema:1,agent:row.agent,version:row.version,restoredFrom:row.restored_from,base:Object.freeze({...base,tools:Object.freeze(base.tools)}),guidance:Object.freeze(guidance.map(l=>Object.freeze({...l,evidenceIds:Object.freeze(l.evidenceIds)}))),updatedAt:row.updated_at});
  }
  #transaction(fn) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {const result=fn();this.#db.exec('COMMIT');return result;} catch(e){this.#db.exec('ROLLBACK');throw e;}
  }
  #write(agent,base,guidance,expectedVersion,restoredFrom=null) {
    const current=this.#latest(agent)?.version??0;
    if(expectedVersion!==undefined&&expectedVersion!==current) throw new Error('Stale profile version');
    const version=current+1, updatedAt=new Date().toISOString();
    this.#db.prepare('INSERT INTO agency_profile_history_v1 VALUES (?,?,?,?,?,?)').run(agent,version,JSON.stringify(base),JSON.stringify(guidance),updatedAt,restoredFrom);
    this.#db.prepare('INSERT INTO agency_adaptive_profiles_v1 VALUES (?,?,?,?) ON CONFLICT(agent) DO UPDATE SET base=excluded.base,guidance=excluded.guidance,updated_at=excluded.updated_at').run(agent,JSON.stringify(base),JSON.stringify(guidance),updatedAt);
    return this.#record(this.#latest(agent));
  }
  approve(agent,{lessonIds,confirm=false,expectedVersion}={}) {
    if(confirm!==true) throw new Error('Explicit profile approval confirmation required');
    if(!Array.isArray(lessonIds)||lessonIds.length>10||Array.from(lessonIds).some(id=>typeof id!=='string'||!id)||new Set(lessonIds).size!==lessonIds.length) throw new TypeError('Invalid lesson identities');
    const base=this.#base(agent), guidance=this.#guidance(agent,lessonIds);
    return this.#transaction(()=>{this.#seed(agent);return this.#write(agent,base,guidance,expectedVersion);});
  }
  get(agent) {
    const base=this.#base(agent);
    return this.#transaction(()=>{
      this.#seed(agent);const row=this.#latest(agent);if(!row)return null;
      if(JSON.stringify(base)!==row.base)throw new Error('Base agent configuration changed');
      const guidance=this.#guidance(agent,JSON.parse(row.guidance).map(l=>l.id));
      if(JSON.stringify(guidance)!==row.guidance)throw new Error('Approved guidance changed');
      return this.#record(row);
    });
  }
  history(agent,{limit=100,beforeVersion=Number.MAX_SAFE_INTEGER}={}) {
    this.#base(agent);
    if(!Number.isInteger(limit)||limit<1||limit>100||!Number.isSafeInteger(beforeVersion)||beforeVersion<1)throw new TypeError('Invalid history options');
    return this.#transaction(()=>{this.#seed(agent);return Object.freeze(this.#db.prepare('SELECT * FROM agency_profile_history_v1 WHERE agent=? AND version<? ORDER BY version DESC LIMIT ?').all(agent,beforeVersion,limit).map(r=>this.#record(r)));});
  }
  rollback(agent,version,{confirm=false,expectedVersion}={}) {
    if(confirm!==true)throw new Error('Explicit rollback confirmation required');
    this.#agency.assertExecutable?.(agent);
    if(!Number.isSafeInteger(version)||version<1||!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw new TypeError('Version and expectedVersion required');
    const base=this.#base(agent);
    return this.#transaction(()=>{
      this.#seed(agent);const row=this.#db.prepare('SELECT * FROM agency_profile_history_v1 WHERE agent=? AND version=?').get(agent,version);
      if(!row)throw new Error('Unknown profile version');
      if(row.base!==JSON.stringify(base))throw new Error('Base agent configuration changed');
      const guidance=this.#guidance(agent,JSON.parse(row.guidance).map(l=>l.id));
      if(JSON.stringify(guidance)!==row.guidance)throw new Error('Approved guidance changed');
      return this.#write(agent,base,guidance,expectedVersion,version);
    });
  }
  close(){this.#db.close();}
}
