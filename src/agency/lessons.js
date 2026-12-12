// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { DatabaseSync } from 'node:sqlite';
import { ExperienceEngine } from './experience.js';
import { mkdirSync, openSync, closeSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

// Trusted host registry. Validation records are host-controlled; no approval or activation authority.
export class LessonEngine {
  #db; #experience; #guard;
  constructor(experience, {file,guard} = {}) {
    if (!(experience instanceof ExperienceEngine) || typeof file !== 'string' || !file.trim() || file === ':memory:') throw new TypeError('Experience engine and persistent file required');
    this.#experience = experience; this.#guard=guard;
    const path = resolve(file);
    mkdirSync(dirname(path), {recursive:true, mode:0o700});
    closeSync(openSync(path,'a',0o600));
    this.#db = new DatabaseSync(path);
    try { this.#db.exec(`CREATE TABLE IF NOT EXISTS agency_lessons_v1 (
      id TEXT PRIMARY KEY, agent TEXT NOT NULL, family TEXT NOT NULL, version INTEGER NOT NULL,
      lesson TEXT NOT NULL, evidence TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL,
      UNIQUE(agent,family,version), UNIQUE(agent,lesson,evidence)
    ); CREATE TABLE IF NOT EXISTS agency_lesson_validations_v1 (id TEXT PRIMARY KEY, agent TEXT NOT NULL, lesson_id TEXT NOT NULL, report TEXT NOT NULL)`); } catch(error) { this.#db.close(); throw error; }
  }
  #record(row) {
    if (!row) return null;
    return Object.freeze({schema:1,id:row.id,agent:row.agent,family:row.family,version:row.version,lesson:row.lesson,evidenceIds:Object.freeze(JSON.parse(row.evidence)),status:row.status,verified:row.status==='validated',createdAt:row.created_at});
  }
  register(agent, proposal, {previousId} = {}) {
    if (!proposal || proposal.schema !== 1 || proposal.agent !== agent || proposal.status !== 'proposed' || proposal.verified !== false || typeof proposal.lesson !== 'string' || !proposal.lesson.trim() || proposal.lesson.length > 2000 || !Array.isArray(proposal.evidenceIds) || proposal.evidenceIds.length < 1 || proposal.evidenceIds.length > 20 || Array.from(proposal.evidenceIds).some(id=>typeof id !== 'string') || new Set(proposal.evidenceIds).size !== proposal.evidenceIds.length) throw new TypeError('Invalid lesson proposal');
    const current = new Set(this.#experience.recall(agent,{limit:100}).map(r=>r.id));
    if (proposal.evidenceIds.some(id=>!current.has(id))) throw new Error('Unavailable lesson evidence');
    const evidence = JSON.stringify([...proposal.evidenceIds].sort());
    const lesson = proposal.lesson.trim();
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      if (this.#db.prepare('SELECT id FROM agency_lessons_v1 WHERE agent=? AND lesson=? AND evidence=?').get(agent,lesson,evidence)) throw new Error('Duplicate lesson');
      const id=randomUUID(); let family=id, version=1;
      if (previousId !== undefined) {
        const previous=this.#db.prepare('SELECT * FROM agency_lessons_v1 WHERE agent=? AND id=?').get(agent,previousId);
        if (!previous || !['proposed','validated','rejected'].includes(previous.status)) throw new Error('Invalid previous lesson');
        family=previous.family;
        const latest=this.#db.prepare('SELECT max(version) AS version FROM agency_lessons_v1 WHERE agent=? AND family=?').get(agent,family).version;
        if (previous.version !== latest) throw new Error('Stale lesson version');
        version=latest+1;
      }
      this.#db.prepare('INSERT INTO agency_lessons_v1 VALUES (?,?,?,?,?,?,?,?)').run(id,agent,family,version,lesson,evidence,'proposed',new Date().toISOString());
      const result=this.get(agent,id);
      this.#db.exec('COMMIT'); return result;
    } catch(error) {this.#db.exec('ROLLBACK');throw error;}
  }
  get(agent,id) { this.#guard?.(agent);return this.#record(this.#db.prepare('SELECT * FROM agency_lessons_v1 WHERE agent=? AND id=?').get(agent,id)); }
  list(agent,{status,limit=20}={}) {
    this.#guard?.(agent);
    if ((status!==undefined && !['proposed','retired','validated','rejected'].includes(status)) || !Number.isInteger(limit)||limit<1||limit>100) throw new TypeError('Invalid lesson filter');
    return this.#db.prepare('SELECT * FROM agency_lessons_v1 WHERE agent=? AND (? IS NULL OR status=?) ORDER BY created_at DESC, version DESC, id LIMIT ?').all(agent,status??null,status??null,limit).map(r=>this.#record(r));
  }
  retire(agent,id,{confirm=false}={}) {
    this.#guard?.(agent);
    if(confirm!==true) throw new Error('Explicit retirement confirmation required');
    return this.#db.prepare("UPDATE agency_lessons_v1 SET status='retired' WHERE agent=? AND id=? AND status IN ('proposed','validated','rejected')").run(agent,id).changes===1;
  }
  validationCandidate(agent,id) {
    const lesson=this.get(agent,id);
    if (!lesson || lesson.status!=='proposed') throw new Error('Unavailable proposed lesson');
    const latest=this.#db.prepare('SELECT max(version) AS version FROM agency_lessons_v1 WHERE agent=? AND family=?').get(agent,lesson.family).version;
    if(latest!==lesson.version) throw new Error('Stale lesson version');
    const evidence=new Set(this.#experience.recall(agent,{limit:100}).map(r=>r.id));
    if(lesson.evidenceIds.some(id=>!evidence.has(id))) throw new Error('Unavailable lesson evidence');
    return lesson;
  }
  // Recheck eligibility before any host-approved profile association.
  validatedCandidate(agent,id) {
    const lesson=this.get(agent,id);
    if (!lesson || lesson.status!=='validated') throw new Error('Unavailable validated lesson');
    const latest=this.#db.prepare('SELECT max(version) AS version FROM agency_lessons_v1 WHERE agent=? AND family=?').get(agent,lesson.family).version;
    if(latest!==lesson.version) throw new Error('Stale lesson version');
    const evidence=new Set(this.#experience.recall(agent,{limit:100}).map(r=>r.id));
    if(lesson.evidenceIds.some(id=>!evidence.has(id))) throw new Error('Unavailable lesson evidence');
    const report=this.validationReports(agent,id).find(r=>r.status==='accepted' && r.schema===1 && r.agent===agent && r.lessonId===id && r.version===lesson.version && JSON.stringify(r.evidenceIds)===JSON.stringify(lesson.evidenceIds) && Array.isArray(r.checks) && r.checks.length>0 && r.checks.every(c=>c.passed===true));
    if(!report) throw new Error('Unavailable validation report');
    return Object.freeze({...lesson,validationId:report.id});
  }
  // Trusted host only. Reports are not cryptographically authenticated.
  recordValidation(report) {
    const {agent,lessonId,id,status,checks}=report;
    if(!['accepted','rejected','failed','cancelled','exhausted','stale'].includes(status) || !Array.isArray(checks) || checks.length>20 || checks.some(c=>typeof c.id!=='string'||typeof c.passed!=='boolean') || new Set(checks.map(c=>c.id)).size!==checks.length || (status==='accepted'&&(!checks.length||!checks.every(c=>c.passed))) || (status==='rejected'&&!checks.some(c=>!c.passed))) throw new TypeError('Invalid validation report');
    if(['accepted','rejected'].includes(status)) this.validationCandidate(agent,lessonId);
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const lesson=this.get(agent,lessonId);
      if(!lesson || lesson.version!==report.version || JSON.stringify(lesson.evidenceIds)!==JSON.stringify(report.evidenceIds)) throw new Error('Invalid report lesson');
      if(['accepted','rejected'].includes(status)) {
        const latest=this.#db.prepare('SELECT max(version) AS version FROM agency_lessons_v1 WHERE agent=? AND family=?').get(agent,lesson.family).version;
        if(latest!==lesson.version || lesson.status!=='proposed') throw new Error('Stale lesson version');
        this.#db.prepare('UPDATE agency_lessons_v1 SET status=? WHERE agent=? AND id=?').run(status==='accepted'?'validated':'rejected',agent,lessonId);
      }
      this.#db.prepare('INSERT INTO agency_lesson_validations_v1 VALUES (?,?,?,?)').run(id,agent,lessonId,JSON.stringify(report));
      this.#db.exec('COMMIT'); return JSON.parse(JSON.stringify(report));
    } catch(error){this.#db.exec('ROLLBACK');throw error;}
  }
  validationReports(agent,lessonId) {
    this.#guard?.(agent);
    return this.#db.prepare('SELECT report FROM agency_lesson_validations_v1 WHERE agent=? AND lesson_id=? ORDER BY rowid DESC LIMIT 100').all(agent,lessonId).map(r=>JSON.parse(r.report));
  }
  close(){this.#db.close();}
}
