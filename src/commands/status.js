// `prompt-works status` — one-glance dashboard.
//
// Reads ~/.promptworks-legacy/ and reports the state of journal, sessions, and
// the network store. Used both as a CLI surface and as a quick health check.

import fs   from 'node:fs';
import os   from 'node:os';
import path from 'node:path';

import { listHosts, NETWORK_FILE } from '../engine/network.js';
import { journalSnapshot } from '../engine/journalWatch.js';

const HOME         = os.homedir();
const PW_DIR       = path.join(HOME, '.promptworks-legacy');
const SESSIONS_DIR = path.join(PW_DIR, 'sessions');

function ageSec(t) { return t == null ? null : Math.round((Date.now() - t) / 1000); }
function human(s) {
  if (s == null)   return '—';
  if (s < 60)      return `${s}s ago`;
  if (s < 3600)    return `${Math.round(s / 60)}m ago`;
  if (s < 86400)   return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

function sessionsSnap() {
  if (!fs.existsSync(SESSIONS_DIR)) return { exists: false };
  const files = fs.readdirSync(SESSIONS_DIR).filter((f) => f.endsWith('.json'));
  let total = 0, newest = 0;
  for (const f of files) {
    const st = fs.statSync(path.join(SESSIONS_DIR, f));
    total += st.size;
    if (st.mtimeMs > newest) newest = st.mtimeMs;
  }
  return {
    exists: true, path: SESSIONS_DIR,
    count: files.length, total_bytes: total,
    newest_age_s: ageSec(newest),
  };
}

function networkSnap() {
  if (!fs.existsSync(NETWORK_FILE)) return { exists: false };
  const all    = listHosts({ all: true  });
  const recent = listHosts({ all: false });
  const manual = all.filter((h) => h.source === 'manual');
  const st = fs.statSync(NETWORK_FILE);
  return {
    exists: true, path: NETWORK_FILE,
    total: all.length, recent: recent.length, manual: manual.length,
    last_modified_age_s: ageSec(st.mtimeMs),
  };
}

export async function runStatus(opts = {}) {
  const snap = {
    pw_dir:   PW_DIR,
    journal:  journalSnapshot(),
    sessions: sessionsSnap(),
    network:  networkSnap(),
  };
  if (opts.json) { console.log(JSON.stringify(snap, null, 2)); return; }

  const out = [];
  out.push(`prompt-works state — ${snap.pw_dir}\n`);

  out.push('journal:');
  if (!snap.journal.exists) out.push('  (not initialised)');
  else {
    out.push(`  ${snap.journal.path}`);
    out.push(`  ${snap.journal.entry_count} entries · ${snap.journal.line_count} lines · last modified ${human(ageSec(snap.journal.last_modified))}`);
    for (const h of snap.journal.last_entries) out.push(`    ${h}`);
  }

  out.push('');
  out.push('sessions:');
  if (!snap.sessions.exists) out.push('  (none)');
  else {
    const mb = (snap.sessions.total_bytes / 1e6).toFixed(1);
    out.push(`  ${snap.sessions.count} sessions · ${mb}MB · newest ${human(snap.sessions.newest_age_s)}`);
  }

  out.push('');
  out.push('network state:');
  if (!snap.network.exists) out.push('  (not initialised — run: prompt-works network ingest)');
  else {
    out.push(`  ${snap.network.recent} recent / ${snap.network.total} total · ${snap.network.manual} manual`);
    out.push(`  last modified ${human(snap.network.last_modified_age_s)}`);
  }

  console.log(out.join('\n'));
}
