// Journal auto-stamper — in-process version.
//
// The sidecar I shipped earlier ran as a separate node process polling
// ~/.promptworks-legacy/sessions/ every 30 seconds. Inside the CLI itself we
// can do better: hook directly into the save lifecycle. When a session
// reaches a "stamp-worthy" moment (compact, exit, or a long idle),
// stamp it.
//
// Stamp policy (matches the sidecar):
//   - tag '(auto)' so operator can distinguish from manual ops-log entries
//   - never edit existing entries; we only append
//   - track stamped session IDs in ~/.promptworks-legacy/journal-watch.state.json
//     so we don't double-stamp a session that gets saved multiple times
//   - empty sessions (zero history) get marked stamped without writing
//     anything, to keep the state file from growing unbounded
//
// Stamp shape:
//   ## 2026-05-11 09:42 (auto)
//   _from session <id> — N turns_
//
//   - topics: "first user line"; "second user line" (≤5)
//   - files: a, b, c (≤8)
//   - commands: cmd1 ; cmd2 ; ... (last 5)
//
//   _ops-log this entry to promote it past the auto tag._
//
//   ---

import fs   from 'node:fs';
import os   from 'node:os';
import path from 'node:path';

const HOME         = os.homedir();
const PW_DIR       = path.join(HOME, '.promptworks-legacy');
const JOURNAL_FILE = path.join(PW_DIR, 'journal.md');
const STATE_FILE   = path.join(PW_DIR, 'journal-watch.state.json');

const MAX_TOPICS   = 5;
const MAX_FILES    = 8;
const MAX_COMMANDS = 5;

import {regular,locked,replace,checkDirectory} from './journalRetention.js';
function loadState(){
  if(!regular(STATE_FILE))return {stamped:[]};
  const state=JSON.parse(fs.readFileSync(STATE_FILE,'utf8'));
  if(!Array.isArray(state.stamped))throw Error('Invalid journal state');
  return state;
}
function saveState(state){replace(STATE_FILE,JSON.stringify(state,null,2));}

function summariseSession(session) {
  const history = session.history || [];
  const topics  = [];
  const files   = new Set();
  const commands = [];
  for (const msg of history) {
    if (msg.role === 'user' && typeof msg.content === 'string') {
      const t = msg.content.trim();
      if (t.length > 10 && topics.length < MAX_TOPICS && !t.startsWith('exit_code:')) {
        topics.push(t.slice(0, 80).replace(/\s+/g, ' '));
      }
    }
    if (msg.role === 'assistant' && Array.isArray(msg.content)) {
      for (const b of msg.content) {
        if (b.type === 'tool_use' && b.name === 'bash' && b.input?.command) {
          commands.push(b.input.command.split('\n')[0].slice(0, 80));
        }
        if (b.type === 'tool_use' && b.input?.path) files.add(String(b.input.path).replace(/[\r\n]/g,' '));
      }
    }
  }
  return {
    topics: topics.slice(0, MAX_TOPICS),
    files:  [...files].slice(0, MAX_FILES),
    commands: commands.slice(-MAX_COMMANDS),
    turnCount: history.length,
  };
}

function stampLines(sessionId, summary) {
  const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const lines = [
    '',
    `## ${ts} (auto)`,
    `_from session ${sessionId} — ${summary.turnCount} turns_`,
    '',
  ];
  if (summary.topics.length)   lines.push(`- topics: ${summary.topics.map((t) => `"${t}"`).join('; ')}`);
  if (summary.files.length)    lines.push(`- files: ${summary.files.join(', ')}`);
  if (summary.commands.length) lines.push(`- commands: ${summary.commands.join(' ; ')}`);
  if (!summary.topics.length && !summary.files.length && !summary.commands.length) {
    lines.push('- (no extractable activity)');
  }
  lines.push('');
  lines.push('_ops-log this entry to promote it past the auto tag._');
  lines.push('');
  lines.push('---');
  return lines;
}

// Stamp a single session if not already stamped. Returns true when a
// new entry was written, false when skipped (already stamped or empty).
export function stampSessionIfNew(sessionId, session) {
  if(typeof sessionId!=='string'||!/^[-.\w]+$/.test(sessionId)||!Array.isArray(session?.history))return false;
  try{return locked(()=>stamp(sessionId,session));}catch{return false;}
}
function stamp(sessionId,session){
  regular(JOURNAL_FILE);
  const state = loadState();
  if (state.stamped.includes(sessionId)) return false;
  const summary = summariseSession(session);
  // Mark empty sessions stamped so they don't get re-checked.
  if (summary.turnCount === 0) {
    state.stamped.push(sessionId);
    saveState(state);
    return false;
  }
  const lines = stampLines(sessionId, summary);
  try {
    fs.mkdirSync(path.dirname(JOURNAL_FILE), { recursive: true });
    fs.appendFileSync(JOURNAL_FILE, lines.join('\n') + '\n',{mode:0o600,flush:true});
  } catch {
    return false;
  }
  state.stamped.push(sessionId);
  saveState(state);
  return true;
}

// One-shot scanner for backfilling: walk every existing session file
// and stamp those not yet recorded. Used by the install script's first
// run and by `prompt-works journal scan`.
export function scanAll() {
  const dir = path.join(PW_DIR, 'sessions');
  if (!fs.existsSync(dir)) return { scanned: 0, stamped: 0 };
  checkDirectory();
  if(!fs.lstatSync(dir).isDirectory())throw Error("Unsafe session directory");
  let scanned = 0, stamped = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    scanned++;
    const id = f.slice(0, -5);
    let session;
    try { if(!regular(path.join(dir,f)))continue; session = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); }
    catch { continue; }
    if (stampSessionIfNew(id, session)) stamped++;
  }
  return { scanned, stamped };
}

// For the journal CLI: read the journal and return a compact view.
export function journalSnapshot() {
  if (!fs.existsSync(JOURNAL_FILE)) return { exists: false };
  checkDirectory();regular(JOURNAL_FILE);
  const text = fs.readFileSync(JOURNAL_FILE, 'utf8');
  const lines = text.split('\n');
  const headers = lines.filter((l) => l.startsWith('## '));
  const st = fs.statSync(JOURNAL_FILE);
  return {
    exists: true,
    path: JOURNAL_FILE,
    size: st.size,
    line_count: lines.length,
    entry_count: headers.length,
    last_entries: headers.slice(-5),
    last_modified: st.mtimeMs,
  };
}

// v1.5.3: read the most recent journal entries and return them as a system-
// prompt context block. This is what closes the "cross-session memory" loop
// that v1.5.0 advertised — the auto-stamper *writes* journal.md, and this
// function *reads* it back into Claude's view at the start of each turn.
//
// We deliberately keep this cheap: bounded number of entries, bounded total
// characters, no parsing — just slice the markdown and let Claude read it.
//
// Format of an entry (matches what stampSessionIfNew writes):
//
//   ## 2026-05-11 09:42 (auto)
//   _from session 20260511-091245 — 37 turns_
//
//   - topics: "deploy nova-cinema to pi"; "fix parseTitleYear"
//   - files: ~/homelab/nova-cinema/server.js, public/index.html
//   - commands: ssh array@pi 'docker ps' ; rsync -av ./public/ pi:...
//
//   _ops-log this entry to promote it past the auto tag._
//
//   ---
const JOURNAL_CTX_MAX_ENTRIES = 5;
const JOURNAL_CTX_MAX_CHARS   = 4000;

export function buildJournalContext({ maxEntries = JOURNAL_CTX_MAX_ENTRIES,
                                      maxChars   = JOURNAL_CTX_MAX_CHARS } = {}) {
  if (!fs.existsSync(JOURNAL_FILE)) return null;
  let text;
  try { checkDirectory();regular(JOURNAL_FILE);text = fs.readFileSync(JOURNAL_FILE, 'utf8'); }
  catch { return null; }
  if (!text.trim()) return null;

  // Entries are separated by `\n## ` headers. Splitting and re-prefixing
  // the marker keeps the bodies intact (including the trailing `---`).
  const parts = text.split(/\n(?=## )/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  // Take the most recent N, then trim to a character budget by dropping
  // older entries first if needed.
  let recent = parts.slice(-maxEntries);
  let joined = recent.join('\n\n');
  while (joined.length > maxChars && recent.length > 1) {
    recent = recent.slice(1);
    joined = recent.join('\n\n');
  }
  // If even one entry is over budget, hard-truncate with a marker.
  if (joined.length > maxChars) {
    joined = joined.slice(0, maxChars - 20) + '\n…[truncated]';
  }

  return [
    'Recent session journal — auto-stamped summaries of recent prompt-works',
    'sessions in this environment. Use these for continuity (what was being',
    'worked on, what files were touched, what commands ran). They are short',
    'summaries, not full transcripts: do not assume the user remembers every',
    'detail — confirm if anything is ambiguous. Entries tagged "(auto)" are',
    'machine-generated; entries without that tag were promoted by the operator.',
    '',
    joined,
  ].join('\n');
}
