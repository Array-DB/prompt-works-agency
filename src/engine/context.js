// Context & memory: PromptWorks.md loading, session persistence, history compaction.
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const HOME        = os.homedir();
const SESSION_DIR = path.join(HOME, '.promptworks-legacy', 'sessions');

// Walk up from cwd to filesystem root (or home) looking for PromptWorks.md files.
// Files found further from cwd are listed first; cwd-local wins on conflict
// because it appears last in the concatenated system prompt.
export function loadPromptWorksMd(cwd) {
  const found = [];
  const contextPath = dir => {
    for(const name of ['PromptWorks.md','CLAUDE.md','AGENTS.md']){
      const file=path.join(dir,name);
      const stat=fs.lstatSync(file,{throwIfNoEntry:false});
      if(!stat)continue;
      // An unsafe higher-priority file cannot redirect or select a fallback.
      if(!stat.isFile() || (name==='AGENTS.md' && stat.size>32000))return;
      return file;
    }
  };
  const globalPath=contextPath(path.join(HOME,'.promptworks-legacy'));
  if(globalPath)found.push({path:globalPath,content:fs.readFileSync(globalPath,'utf8')});

  const chain = [];
  let dir = fs.realpathSync(cwd);
  // Stop at the nearest repository, including Git worktrees (.git file).
  // Outside home, only walk ancestors when a repository contains cwd.
  const insideHome = dir===HOME || dir.startsWith(HOME+path.sep);
  let repository=false;
  while (true) {
    chain.unshift(dir);  // ancestors first, cwd last
    if(fs.lstatSync(path.join(dir,'.git'),{throwIfNoEntry:false})){
      repository=true;
      break;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    if (insideHome && (parent===HOME || dir===HOME)) break;
    dir = parent;
  }
  if(!insideHome&&!repository)chain.splice(0,chain.length-1);
  for (const d of chain) {
    const p = contextPath(d);
    if (p) {
      found.push({ path: p, content: fs.readFileSync(p, 'utf8') });
    }
  }
  return found;
}

export function contextsFromPromptWorksMd(files) {
  return files.map(f => `# From ${f.path}\n${f.content}`);
}

// ── sessions ────────────────────────────────────────────────────────────────
export function sessionPath(id) {
  if(typeof id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(id))throw TypeError('Invalid session ID');
  if(fs.lstatSync(SESSION_DIR,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('Unsafe session directory');
  return path.join(SESSION_DIR, `${id}.json`);
}

export function saveSession(id, data) {
  const target=sessionPath(id);
  fs.mkdirSync(SESSION_DIR,{recursive:true,mode:0o700});
  const tmp=target+'.tmp.'+randomUUID();
  const fd=fs.openSync(tmp,'wx',0o600);
  try {
    try {fs.writeFileSync(fd,JSON.stringify(data,null,2));fs.fsyncSync(fd);}
    finally {fs.closeSync(fd);}
    fs.renameSync(tmp,target);
  }catch(error){fs.rmSync(tmp,{force:true});throw error;}
}

export function loadSession(id) {
  const p = sessionPath(id);
  const stat=fs.lstatSync(p,{throwIfNoEntry:false});
  if(!stat)return null;
  if(!stat.isFile())throw Error('Unsafe session file');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

export function listSessions(limit = 10) {
  if (!fs.existsSync(SESSION_DIR)) return [];
  if(!fs.lstatSync(SESSION_DIR).isDirectory())throw Error('Unsafe session directory');
  const files = fs.readdirSync(SESSION_DIR,{withFileTypes:true}).filter(f=>f.isFile()).map(f=>f.name)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      const full = path.join(SESSION_DIR, f);
      const stat = fs.statSync(full);
      let meta = {};
      try { meta = JSON.parse(fs.readFileSync(full, 'utf8')); } catch {}
      return {
        id: f.replace(/\.json$/, ''),
        mtime: stat.mtime,
        turns: meta.history?.length || 0,
        cwd: meta.cwd || '',
        model: meta.model || '',
      };
    })
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, limit);
  return files;
}

export function makeSessionId() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}-${randomUUID()}`;
}

// ── compaction ──────────────────────────────────────────────────────────────
// Keep the last `keep` turns verbatim; collapse everything before into a
// single system note that summarises topics/files touched/commands run.
export function compactHistory(history, { keep = 10 } = {}) {
  if(!Array.isArray(history)||!Number.isSafeInteger(keep)||keep<1)throw TypeError('Invalid compaction request');
  if (history.length <= keep) return { history, summary: null, droppedTurns: 0 };

  let start=history.length-keep;
  // Do not separate tool results from the preceding assistant request.
  if(start>0 && history[start]?.role==='user' && Array.isArray(history[start].content) &&
    history[start].content.some(b=>b?.type==='tool_result') && history[start-1]?.role==='assistant')start--;
  if(!start)return {history,summary:null,droppedTurns:0};
  const tail=history.slice(start);
  const head=history.slice(0,start);
  const summary = summariseHead(head);
  const note = {
    role: 'user',
    content: `[session compacted] Earlier in this session (${head.length} turns), the following happened:\n\n${summary}\n\nFrom here the conversation continues.`,
  };
  return { history: [note, ...tail], summary, droppedTurns: head.length };
}

// Quick byte-based token estimator. Real Claude tokens are roughly
// 1 token ≈ 3.5–4 characters of English text, slightly less for code.
// We use 3.5 to stay conservative (over-estimate). Good enough for
// "are we close to the threshold" decisions without an extra API call.
export function estimateTokens(history, system = '') {
  let chars = 0;
  if (typeof system === 'string') chars += system.length;
  else if (Array.isArray(system)) {
    for (const b of system) if (b?.text) chars += b.text.length;
  }
  for (const msg of history) {
    if (typeof msg.content === 'string') chars += msg.content.length;
    else if (Array.isArray(msg.content)) {
      for (const b of msg.content) {
        if (b.type === 'text')        chars += (b.text || '').length;
        else if (b.type === 'tool_use')    chars += JSON.stringify(b.input || {}).length + 50;
        else if (b.type === 'tool_result') chars += String(b.content || '').length;
      }
    }
  }
  return Math.round(chars / 3.5);
}

// Decision: should we auto-compact?
//   - threshold defaults to 50_000 tokens (~25% of Opus's 200K window — safe
//     room for the model to think and respond without bumping into 400s).
//   - hysteresis: don't compact again right after, even if still above
//     threshold, until at least 5 new turns have been added.
export function shouldAutoCompact(history, lastCompactedAtTurn, options = {}) {
  const threshold = options.threshold ?? 50_000;
  const hysteresisTurns = options.hysteresisTurns ?? 5;
  const minTurns = options.minTurns ?? 12;
  if (history.length < minTurns) return false;
  if (lastCompactedAtTurn != null && (history.length - lastCompactedAtTurn) < hysteresisTurns) return false;
  return estimateTokens(history) > threshold;
}

function summariseHead(msgs) {
  const commands = [];
  const filesRead = new Set();
  const filesEdited = new Set();
  const topics = [];

  for (const m of msgs) {
    if (m.role === 'user' && typeof m.content === 'string') {
      if (m.content.length > 10 && topics.length < 5) topics.push(m.content.slice(0, 80).replace(/\s+/g, ' '));
    }
    if (m.role === 'assistant' && Array.isArray(m.content)) {
      for (const b of m.content) {
        if (b.type === 'tool_use') {
          if (b.name === 'bash') commands.push(b.input?.command?.slice(0, 60) || '');
          else if (b.name === 'read_file')  filesRead.add(b.input?.path);
          else if (b.name === 'write_file' || b.name === 'edit_file') filesEdited.add(b.input?.path);
        }
      }
    }
  }

  const lines = [];
  if (topics.length)        lines.push(`User asked about: ${topics.map(t => `"${t}"`).join('; ')}`);
  if (filesRead.size)       lines.push(`Files read: ${[...filesRead].join(', ')}`);
  if (filesEdited.size)     lines.push(`Files created or edited: ${[...filesEdited].join(', ')}`);
  if (commands.length)      lines.push(`Commands run (${commands.length}): ${commands.slice(-5).join(' ; ')}`);
  if (!lines.length)        lines.push('(no summarisable activity)');
  return lines.join('\n').slice(0,8000);
}
