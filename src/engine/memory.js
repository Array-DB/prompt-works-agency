// SQLite-backed long-term memory for Prompt Works.
//
// DATABASE  ~/.promptworks-legacy/prompt-works.db
//   - settings: global persona and future scalar preferences
//   - preferences: global user preferences
//   - project_facts: facts keyed by git project root
//   - metadata: schema/migration markers
//
// Existing JSON memory files are migrated once and NEVER deleted:
//   ~/.promptworks-legacy/memory.json
//   <repo>/.promptworks-legacy/memory.json
//
// The database is operator data. Application installs/updates never ship or
// overwrite it. Schema upgrades are in-place transactions and create a backup
// before changing an existing database.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const HOME = os.homedir();
export const GLOBAL_DIR = path.join(HOME, '.promptworks-legacy');
export const DATABASE_FILE = path.join(GLOBAL_DIR, 'prompt-works.db');
// Kept for migration/backward compatibility only.
export const GLOBAL_FILE = path.join(GLOBAL_DIR, 'memory.json');
const PROJECT_SUBDIR = '.promptworks-legacy';
const PROJECT_FILE = 'memory.json';
const SCHEMA_VERSION = 1;

const DEFAULT_GLOBAL = { persona: 'g0', preferences: [] };
const DEFAULT_PROJECT = { facts: [] };
let db = null;

function shortId() { return Math.random().toString(36).slice(2, 8); }
function nowIso() { return new Date().toISOString(); }

function safeReadJson(file, fallback) {
  try {
    const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...structuredClone(fallback), ...obj };
  } catch {
    return structuredClone(fallback);
  }
}

function backupDatabaseBeforeSchemaChange(file) {
  if (!fs.existsSync(file)) return null;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
  const backup = `${file}.pre-migration-${stamp}.bak`;
  fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
  return backup;
}

function ensureDatabase() {
  if (db) return db;
  fs.mkdirSync(GLOBAL_DIR, { recursive: true, mode: 0o700 });
  const existed = fs.existsSync(DATABASE_FILE);
  const database = new DatabaseSync(DATABASE_FILE);
  database.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  const current = Number(database.prepare('PRAGMA user_version').get().user_version || 0);

  if (current > SCHEMA_VERSION) {
    database.close();
    throw new Error(`Prompt Works memory database schema ${current} is newer than this CLI supports (${SCHEMA_VERSION}).`);
  }

  if (current < SCHEMA_VERSION) {
    if (existed && current > 0) backupDatabaseBeforeSchemaChange(DATABASE_FILE);
    database.exec('BEGIN IMMEDIATE');
    try {
      database.exec(`
        CREATE TABLE IF NOT EXISTS metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS preferences (
          id TEXT PRIMARY KEY,
          text TEXT NOT NULL,
          added_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS project_facts (
          id TEXT PRIMARY KEY,
          project_root TEXT NOT NULL,
          text TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'manual',
          added_at TEXT NOT NULL,
          UNIQUE(project_root, text)
        );
        CREATE INDEX IF NOT EXISTS idx_project_facts_root ON project_facts(project_root);
        PRAGMA user_version = ${SCHEMA_VERSION};
      `);
      database.exec('COMMIT');
    } catch (err) {
      database.exec('ROLLBACK');
      database.close();
      throw err;
    }
  }

  db = database;
  migrateGlobalJsonOnce();
  return db;
}

function metadataGet(key) {
  return db.prepare('SELECT value FROM metadata WHERE key = ?').get(key)?.value ?? null;
}
function metadataSet(key, value) {
  db.prepare(`INSERT INTO metadata(key,value) VALUES(?,?)
              ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(key, String(value));
}

function migrateGlobalJsonOnce() {
  if (!db || metadataGet('migration.global_json.v1') === 'done') return;
  if (!fs.existsSync(GLOBAL_FILE)) {
    metadataSet('migration.global_json.v1', 'done');
    return;
  }
  const legacy = safeReadJson(GLOBAL_FILE, DEFAULT_GLOBAL);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (legacy.persona) {
      db.prepare(`INSERT INTO settings(key,value,updated_at) VALUES('persona',?,?)
                  ON CONFLICT(key) DO NOTHING`).run(String(legacy.persona), nowIso());
    }
    const insert = db.prepare('INSERT OR IGNORE INTO preferences(id,text,added_at) VALUES(?,?,?)');
    for (const p of legacy.preferences || []) {
      if (!p?.text) continue;
      insert.run(p.id || shortId(), String(p.text), p.addedAt || nowIso());
    }
    metadataSet('migration.global_json.v1', 'done');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function findProjectRoot(cwd = process.cwd()) {
  let dir = path.resolve(cwd);
  for (let i = 0; i < 64; i++) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

export function projectFile(cwd = process.cwd()) {
  const root = findProjectRoot(cwd);
  return root ? path.join(root, PROJECT_SUBDIR, PROJECT_FILE) : null;
}

function migrateProjectJsonOnce(root) {
  if (!root) return;
  const database = ensureDatabase();
  const key = `migration.project_json.v1:${root}`;
  if (metadataGet(key) === 'done') return;
  const file = path.join(root, PROJECT_SUBDIR, PROJECT_FILE);
  if (!fs.existsSync(file)) { metadataSet(key, 'done'); return; }
  if(!fs.lstatSync(path.dirname(file)).isDirectory()||!fs.lstatSync(file).isFile())throw Error('Unsafe project memory location');
  const legacy = safeReadJson(file, DEFAULT_PROJECT);
  database.exec('BEGIN IMMEDIATE');
  try {
    const insert = database.prepare(`INSERT OR IGNORE INTO project_facts(id,project_root,text,source,added_at)
                                     VALUES(?,?,?,?,?)`);
    for (const f of legacy.facts || []) {
      if (!f?.text) continue;
      insert.run(f.id || shortId(), root, String(f.text), f.source || 'manual', f.addedAt || nowIso());
    }
    metadataSet(key, 'done');
    database.exec('COMMIT');
  } catch (err) {
    database.exec('ROLLBACK');
    throw err;
  }
}

export function loadGlobal() {
  const database = ensureDatabase();
  const persona = database.prepare("SELECT value FROM settings WHERE key='persona'").get()?.value || 'g0';
  const preferences = database.prepare('SELECT id,text,added_at AS addedAt FROM preferences ORDER BY added_at,id').all();
  return { persona, preferences };
}

export function loadProject(cwd = process.cwd()) {
  const root = findProjectRoot(cwd);
  if (!root) return structuredClone(DEFAULT_PROJECT);
  migrateProjectJsonOnce(root);
  const facts = ensureDatabase().prepare(`SELECT id,text,source,added_at AS addedAt
                                          FROM project_facts WHERE project_root=? ORDER BY added_at,id`).all(root);
  return { facts };
}

export function loadAll(cwd = process.cwd()) {
  const projectRoot = findProjectRoot(cwd);
  return { global: loadGlobal(), project: loadProject(cwd), projectRoot };
}

export function setPersona(name) {
  const database = ensureDatabase();
  database.prepare(`INSERT INTO settings(key,value,updated_at) VALUES('persona',?,?)
                    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`)
    .run(String(name), nowIso());
  return loadGlobal();
}

export function addPreference(text) {
  const database = ensureDatabase();
  const entry = { id: shortId(), text: text.trim(), addedAt: nowIso() };
  database.prepare('INSERT INTO preferences(id,text,added_at) VALUES(?,?,?)').run(entry.id, entry.text, entry.addedAt);
  return entry;
}

export function removePreference(idOrAll) {
  const database = ensureDatabase();
  if (idOrAll === 'all') return Number(database.prepare('DELETE FROM preferences').run().changes);
  return Number(database.prepare('DELETE FROM preferences WHERE id=?').run(idOrAll).changes);
}

export function addFact(text, { source = 'manual', cwd = process.cwd() } = {}) {
  const root = findProjectRoot(cwd);
  if (!root) return null;
  migrateProjectJsonOnce(root);
  const trimmed = text.trim();
  const entry = { id: shortId(), text: trimmed, source, addedAt: nowIso() };
  const result = ensureDatabase().prepare(`INSERT OR IGNORE INTO project_facts(id,project_root,text,source,added_at)
                                           VALUES(?,?,?,?,?)`)
    .run(entry.id, root, entry.text, entry.source, entry.addedAt);
  return Number(result.changes) ? entry : null;
}

export function hasFact(text, { cwd = process.cwd() } = {}) {
  const root = findProjectRoot(cwd);
  if (!root) return false;
  migrateProjectJsonOnce(root);
  return !!ensureDatabase().prepare('SELECT 1 FROM project_facts WHERE project_root=? AND text=? LIMIT 1').get(root, text.trim());
}

export function removeFact(idOrAll, { cwd = process.cwd() } = {}) {
  const root = findProjectRoot(cwd);
  if (!root) return 0;
  migrateProjectJsonOnce(root);
  const database = ensureDatabase();
  if (idOrAll === 'all') return Number(database.prepare('DELETE FROM project_facts WHERE project_root=?').run(root).changes);
  return Number(database.prepare('DELETE FROM project_facts WHERE project_root=? AND id=?').run(root, idOrAll).changes);
}

export function memoryDatabasePath() { return DATABASE_FILE; }

// Tests/maintenance only: close the process-local handle cleanly.
export function closeMemoryDatabase() {
  if (!db) return;
  db.close();
  db = null;
}
