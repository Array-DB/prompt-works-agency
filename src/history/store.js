// Persistent input history for prompt-works chat.
// Format: one entry per line, plain text. Compatible with bash/zsh history
// for easy inspection.  Stored at ~/.promptworks-legacy/history.
//
// Capped at 1000 entries (oldest dropped). Adjacent duplicates and exact
// re-submissions of the most-recent entry are skipped.
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const HIST_FILE = path.join(os.homedir(), '.promptworks-legacy', 'history');
const MAX_ENTRIES = 1000;

export function loadHistory() {
  if(!fs.lstatSync(HIST_FILE,{throwIfNoEntry:false})?.isFile())return [];
  try {
    return fs.readFileSync(HIST_FILE, 'utf8')
      .split('\n')
      .map(s => s.trimEnd())
      .filter(Boolean).slice(-MAX_ENTRIES);
  } catch { return []; }
}

export function appendHistory(entry) {
  const clean = (entry || '').trim().replace(/[\r\n]+/g,' ');
  if (!clean) return;
  if (clean.startsWith('/')) return; // don't store slash commands
  const all = loadHistory();
  if (all.length && all[all.length - 1] === clean) return; // dedup adjacent
  all.push(clean);
  // Cap
  const start = Math.max(0, all.length - MAX_ENTRIES);
  const capped = all.slice(start);
  const parent=path.dirname(HIST_FILE);
  fs.mkdirSync(parent,{recursive:true,mode:0o700});
  if(!fs.lstatSync(parent).isDirectory())throw Error('Unsafe history directory');
  const tmp=HIST_FILE+'.'+randomUUID();
  try{
    fs.writeFileSync(tmp,capped.join('\n')+'\n',{flag:'wx',mode:0o600});
    fs.renameSync(tmp,HIST_FILE);
  }finally{fs.rmSync(tmp,{force:true});}
}

// Search history for the longest entry whose start matches `prefix`.
// Returns { match, suffix } where suffix is what would be appended.
// Returns null if nothing matches or prefix is empty.
export function suggestFromHistory(prefix, history) {
  if (!prefix) return null;
  // Walk newest-first so recent commands win on ties.
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.length > prefix.length && h.startsWith(prefix)) {
      return { match: h, suffix: h.slice(prefix.length) };
    }
  }
  return null;
}

export function historyFile() { return HIST_FILE; }
