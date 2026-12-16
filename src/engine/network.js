// Network state — passive memory of hosts/endpoints the operator's
// commands have touched.
//
// Mirrors the design of cassius's network.js:
//   - parses every executed bash command for ssh/scp/sftp/rsync/
//     ssh-copy-id/curl/wget/ping/ping6/nmap/traceroute/tracepath/mtr/
//     nc/ncat targets
//   - records them in ~/.promptworks-legacy/network.json with last-seen,
//     last-result (ok/fail/unknown), provenance (auto/manual)
//   - 500-host cap, 30-day freshness window, manual entries protected
//     from eviction
//   - atomic tmpfile+rename writes
//
// Consumed by:
//   - src/exec/bash.js calls observeCommand() after every bash invocation
//   - src/engine/context.js calls buildNetworkContext() to inject known
//     hosts into the system prompt as a context block
//   - src/commands/network.js exposes list/add/tag/forget/ingest as
//     `prompt-works network …`

import fs   from 'node:fs';
import {AsyncLocalStorage} from 'node:async_hooks';
import {randomUUID} from 'node:crypto';
const tenantFile=new AsyncLocalStorage();
import os   from 'node:os';
import path from 'node:path';

const HOME              = os.homedir();
export const NETWORK_FILE = path.join(HOME, '.promptworks-legacy', 'network.json');
const HISTORY_FILE      = path.join(HOME, '.promptworks-legacy', 'history');
const SESSIONS_DIR      = path.join(HOME, '.promptworks-legacy', 'sessions');

const DEFAULT_NETWORK = { hosts: [] };
const MAX_HOSTS    = 500;
const RECENT_DAYS  = 30;
const PROMPT_LIMIT = 12;

// ── atomic JSON I/O ──────────────────────────────────────────────────────
function safeReadJson(p, fallback) {
  try {
    const obj = JSON.parse(fs.readFileSync(p, 'utf8'));
    // structuredClone, NOT shallow spread — otherwise nested arrays/
    // objects from the fallback get aliased across calls. This is the
    // bug that bit us during the Cassius port.
    return { ...structuredClone(fallback), ...obj };
  } catch { return structuredClone(fallback); }
}

function safeWriteJson(p, data) {
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    const tmp = p + '.tmp.' + randomUUID();
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2),{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(tmp, p);
    return true;
  } catch { return false; }
}

// ── command parser ───────────────────────────────────────────────────────
// Common English words that look like bare hostnames after `ssh` or
// `ping` but are actually parts of natural-language phrases recorded
// in ~/.promptworks-legacy/history. The history file mixes real commands
// with user prompts ("how to ssh into my pi?"), so we guard.
const ENGLISH_NOISE_HOSTS = new Set([
  'into', 'onto', 'from', 'with', 'over', 'under', 'through',
  'the', 'a', 'an', 'this', 'that', 'these', 'those',
  'my', 'your', 'our', 'their', 'his', 'her', 'its',
  'how', 'why', 'what', 'when', 'where', 'which', 'who',
  'and', 'or', 'but', 'so', 'if', 'then', 'else',
  'just', 'only', 'also', 'too', 'still', 'now', 'here', 'there',
  'pls', 'please', 'thanks', 'thx',
]);

export function canonicalHost(h) {
  return (h || '').toLowerCase().trim().replace(/\.$/, '');
}

export function isCapturableHost(h) {
  if (!h) return false;
  if (h.length < 2 || h.length > 253) return false;
  if (h.startsWith('-')) return false;
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '0.0.0.0') return false;
  if (/^127\.\d+\.\d+\.\d+$/.test(h)) return false;
  if (!/[a-z0-9]/i.test(h)) return false;
  if (ENGLISH_NOISE_HOSTS.has(h.toLowerCase()) && !/[.\-0-9]/.test(h)) return false;
  return true;
}

function tokenize(line) {
  const tokens = [];
  let cur = '';
  let inSingle = false, inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inSingle) { if (c === "'") inSingle = false; else cur += c; }
    else if (inDouble) { if (c === '"') inDouble = false; else cur += c; }
    else if (c === "'") inSingle = true;
    else if (c === '"') inDouble = true;
    else if (/\s/.test(c)) { if (cur) { tokens.push(cur); cur = ''; } }
    else cur += c;
  }
  if (cur) tokens.push(cur);
  return tokens;
}

function splitPipeline(line) {
  const noHeredoc = line.replace(/<<-?\s*['"]?(\w+)['"]?[\s\S]*?\n\1\s*$/gm, '');
  return noHeredoc.split(/\s*(?:\|\||&&|;|\|)\s*/).map((s) => s.trim()).filter(Boolean);
}

function tryUrl(s) {
  if (!s || typeof s !== 'string') return null;
  if (!/^[a-z][a-z0-9.+-]*:\/\//i.test(s)) return null;
  try { return new URL(s); } catch { return null; }
}

function parseUserHostColon(s) {
  if (!s || typeof s !== 'string') return null;
  const colon = s.indexOf(':');
  if (colon < 0) return null;
  const left  = s.slice(0, colon);
  const right = s.slice(colon + 1);
  if (left.includes('/') || left.startsWith('-')) return null;
  if (right && /^\d+$/.test(right)) return null;
  let user = null, host = left;
  if (left.includes('@')) {
    const at = left.indexOf('@');
    user = left.slice(0, at);
    host = left.slice(at + 1);
  }
  if (!isCapturableHost(host)) return null;
  return { user, host };
}

const SSH_ARG_FLAGS = new Set([
  '-p','-i','-l','-o','-F','-J','-D','-L','-R','-W','-w',
  '-S','-c','-m','-Q','-e','-b','-B','-E','-I',
]);

function parseSshTokens(tokens, via = 'ssh') {
  let port = null, user = null, key = null, host = null;
  let i = 1;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === '-p' || t === '-P') {
      const n = parseInt(tokens[++i], 10); if (Number.isFinite(n)) port = n; i++; continue;
    }
    if (t === '-i') { key  = tokens[++i] || null; i++; continue; }
    if (t === '-l') { user = tokens[++i] || null; i++; continue; }
    if (SSH_ARG_FLAGS.has(t)) { i += 2; continue; }
    if (t.startsWith('-')) { i++; continue; }
    host = t; break;
  }
  if (!host) return null;
  const u = tryUrl(host);
  if (u && /^ssh:?$/.test(u.protocol.replace(':', ''))) {
    return {
      host: u.hostname,
      port: u.port ? parseInt(u.port, 10) : (port || 22),
      user: u.username ? decodeURIComponent(u.username) : user,
      key, via,
    };
  }
  if (host.includes('@')) {
    const at = host.indexOf('@');
    if (!user) user = host.slice(0, at);
    host = host.slice(at + 1);
  }
  if (!isCapturableHost(host)) return null;
  return { host, port: port || 22, user, key, via };
}

function parseScpTokens(tokens) {
  let port = null, key = null;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '-P') { const n = parseInt(tokens[++i], 10); if (Number.isFinite(n)) port = n; continue; }
    if (t === '-i') { key = tokens[++i] || null; continue; }
    if (['-l','-c','-F','-J','-o','-S'].includes(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    const hp = parseUserHostColon(t);
    if (hp) return { host: hp.host, port: port || 22, user: hp.user, key, via: 'scp' };
  }
  return null;
}

function parseRsyncTokens(tokens) {
  let port = null, key = null;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '-e') { i++; continue; }
    if (t === '--port') { const n = parseInt(tokens[++i], 10); if (Number.isFinite(n)) port = n; continue; }
    if (t.startsWith('-')) continue;
    const u = tryUrl(t);
    if (u && u.protocol.startsWith('rsync')) {
      if (isCapturableHost(u.hostname)) {
        return { host: u.hostname, port: u.port ? parseInt(u.port, 10) : (port || 873),
                 user: u.username || null, key, via: 'rsync' };
      }
    }
    const hp = parseUserHostColon(t);
    if (hp) return { host: hp.host, port: port || 22, user: hp.user, key, via: 'rsync' };
  }
  return null;
}

function parsePingTokens(tokens) {
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (['-c','-i','-W','-t','-s','-I','-M'].includes(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    if (isCapturableHost(t)) return { host: t, port: null, user: null, key: null, via: 'ping' };
  }
  return null;
}

function parseNmapTokens(tokens) {
  const argFlags = new Set([
    '-p','-iL','-iR','-exclude','--exclude-file','-oA','-oN','-oX','-oS','-oG',
    '-D','-S','-e','-g','--data','--data-string','--data-length',
    '--source-port','--ttl','--datadir','--script','--script-args',
    '--max-retries','--host-timeout','-A','-T',
  ]);
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (argFlags.has(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    if (isCapturableHost(t) || /^\d+\.\d+\.\d+\.\d+(\/\d{1,2})?$/.test(t)) {
      return { host: t, port: null, user: null, key: null, via: 'nmap' };
    }
  }
  return null;
}

function parseTracerouteTokens(tokens) {
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith('-')) {
      if (['--port','-p','-f','-g','-i','-m','-N','-q','-s','-t','-U','-w','-z'].includes(t)) i++;
      continue;
    }
    if (isCapturableHost(t)) return { host: t, port: null, user: null, key: null, via: 'traceroute' };
  }
  return null;
}

function parseMtrTokens(tokens) {
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (['-c','-i','-P','--port','-s','-T','-U','-G','-Z','-a'].includes(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    if (isCapturableHost(t)) return { host: t, port: null, user: null, key: null, via: 'mtr' };
  }
  return null;
}

function parseNcTokens(tokens) {
  let listen = false, port = null, host = null;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '-l' || t === '--listen') { listen = true; continue; }
    if (['-p','-s','-w','-i','-q','-T','-X','-x','-e','-c'].includes(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    if (!host) { host = t; continue; }
    const n = parseInt(t, 10);
    if (Number.isFinite(n) && !port) port = n;
  }
  if (listen || !host || !isCapturableHost(host)) return null;
  return { host, port: port || null, user: null, key: null, via: 'nc' };
}

function parseHttpTokens(tokens, via) {
  const curlFlags = new Set([
    '-o','-O','-X','-d','-H','-A','-e','-u','-K','-w','-b','-c','-D','-F','-G','-I',
    '-m','-r','-T','-y','-Y','-z','-Z','--data','--data-raw','--data-binary',
    '--data-urlencode','--header','--user','--output','--user-agent','--cookie',
    '--cookie-jar','--max-time','--connect-timeout','--retry','--proxy','--cacert',
    '--cert','--key','--form','--form-string','--referer','--config',
  ]);
  const wgetFlags = new Set([
    '-O','-o','-a','-P','-A','-R','-D','-I','-X','-U','-T','--user','--password',
    '--http-user','--http-password','--ca-cert','--ca-directory','--certificate',
    '--private-key','--proxy-user','--proxy-password','--bind-address','--limit-rate',
    '--wait','--waitretry','--read-timeout','--connect-timeout','--dns-timeout',
    '--tries','--max-redirect','--directory-prefix','--header','--output-document',
    '--output-file',
  ]);
  const argFlags = via === 'wget' ? wgetFlags : curlFlags;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (argFlags.has(t)) { i++; continue; }
    if (t.startsWith('-')) continue;
    const u = tryUrl(t);
    if (!u) continue;
    const proto = u.protocol.replace(':', '');
    if (!['http','https','ftp'].includes(proto)) continue;
    if (!isCapturableHost(u.hostname)) continue;
    return {
      host: u.hostname,
      port: u.port ? parseInt(u.port, 10) : (proto === 'https' ? 443 : proto === 'http' ? 80 : 21),
      user: u.username ? decodeURIComponent(u.username) : null,
      key: null, via: proto,
    };
  }
  return null;
}

export function parseCommand(line) {
  if (!line || typeof line !== 'string') return [];
  const out = [];
  for (const piece of splitPipeline(line)) {
    const tokens = tokenize(piece);
    if (tokens.length === 0) continue;
    // strip env-var assignments at the front
    let head = 0;
    while (head < tokens.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[head])) head++;
    if (head > 0) tokens.splice(0, head);
    // strip sudo wrapper
    if (tokens[0] === 'sudo') {
      let i = 1;
      while (i < tokens.length) {
        const t = tokens[i];
        if (['-u','-U','-g','-h','-p','-r'].includes(t)) { i += 2; continue; }
        if (t.startsWith('-')) { i++; continue; }
        break;
      }
      tokens.splice(0, i);
    }
    if (tokens.length === 0) continue;
    const bin = path.basename(tokens[0]);
    let rec = null;
    switch (bin) {
      case 'ssh':         rec = parseSshTokens(tokens, 'ssh');         break;
      case 'sftp':        rec = parseSshTokens(tokens, 'sftp');        break;
      case 'ssh-copy-id': rec = parseSshTokens(tokens, 'ssh-copy-id'); break;
      case 'scp':         rec = parseScpTokens(tokens);                break;
      case 'rsync':       rec = parseRsyncTokens(tokens);              break;
      case 'ping':
      case 'ping6':       rec = parsePingTokens(tokens);               break;
      case 'nmap':        rec = parseNmapTokens(tokens);               break;
      case 'traceroute':
      case 'traceroute6':
      case 'tracepath':   rec = parseTracerouteTokens(tokens);         break;
      case 'mtr':         rec = parseMtrTokens(tokens);                break;
      case 'nc':
      case 'ncat':        rec = parseNcTokens(tokens);                 break;
      case 'curl':        rec = parseHttpTokens(tokens, 'curl');       break;
      case 'wget':        rec = parseHttpTokens(tokens, 'wget');       break;
      default: rec = null;
    }
    if (rec && isCapturableHost(rec.host)) out.push(rec);
  }
  return out;
}

const FAIL_MARKERS = /(connection\s+(?:refused|reset|closed)|no\s+route\s+to\s+host|host\s+unreachable|network\s+is\s+unreachable|permission\s+denied|timed?\s*out|operation\s+timed\s+out|name\s+or\s+service\s+not\s+known|could\s+not\s+resolve|getaddrinfo|certificate\s+(?:verify|problem)|ssl\s+(?:handshake|error)|broken\s+pipe|host\s+key\s+verification\s+failed|too\s+many\s+authentication\s+failures|kex_exchange_identification)/i;

export function classifyResult({ exitCode, stderr, stdout } = {}) {
  if (exitCode === 0) return 'ok';
  if (exitCode == null) return 'unknown';
  const tail = ((stderr || '') + (stdout || '')).slice(-4096);
  if (FAIL_MARKERS.test(tail)) return 'fail';
  return 'fail';
}

// ── store ────────────────────────────────────────────────────────────────
function shortId() { return Math.random().toString(36).slice(2, 8); }
function uniqueId(existing) {
  let id; do { id = shortId(); } while (existing.some((h) => h.id === id));
  return id;
}

function sameEndpoint(a, b) {
  if (canonicalHost(a.host) !== canonicalHost(b.host)) return false;
  if ((a.port || null) !== (b.port || null)) return false;
  const SSH_FAM = new Set(['ssh','sftp','scp','ssh-copy-id','rsync']);
  if (SSH_FAM.has(a.via) && SSH_FAM.has(b.via)) return true;
  return a.via === b.via;
}

function upsert(data, partial, { status = 'unknown', now = new Date().toISOString() } = {}) {
  const existing = data.hosts.find((h) => sameEndpoint(h, partial));
  if (existing) {
    existing.lastSeen   = now;
    existing.lastResult = status;
    if (partial.user && !existing.user) existing.user = partial.user;
    if (partial.key  && !existing.key)  existing.key  = partial.key;
    if (existing.via !== 'ssh' && partial.via === 'ssh') existing.via = 'ssh';
    return existing;
  }
  const entry = {
    id:         uniqueId(data.hosts),
    host:       partial.host,
    port:       partial.port || null,
    user:       partial.user || null,
    key:        partial.key  || null,
    via:        partial.via  || 'unknown',
    tags:       [],
    notes:      '',
    firstSeen:  now,
    lastSeen:   now,
    lastResult: status,
    source:     'auto',
  };
  data.hosts.push(entry);
  return entry;
}

function evictIfNeeded(data) {
  if (data.hosts.length <= MAX_HOSTS) return;
  const auto   = data.hosts.filter((h) => h.source === 'auto')
                           .sort((a, b) => new Date(a.lastSeen) - new Date(b.lastSeen));
  const manual = data.hosts.filter((h) => h.source !== 'auto');
  const drop   = data.hosts.length - MAX_HOSTS;
  data.hosts   = [...manual, ...auto.slice(drop)];
}

// ── public API ───────────────────────────────────────────────────────────
function saveNetwork(data){
  const file=tenantFile.getStore();
  if(!safeWriteJson(file??NETWORK_FILE,data)&&file)throw Error('Network persistence failed');
}
export function loadNetwork(){
  const file=tenantFile.getStore();
  if(!file)return safeReadJson(NETWORK_FILE,DEFAULT_NETWORK);
  const st=fs.lstatSync(file,{throwIfNoEntry:false});
  if(!st)return {hosts:[]};
  if(!st.isFile()||st.nlink!==1||st.size>16777216)throw Error('Unsafe network store');
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Array.isArray(data.hosts))throw Error('Invalid network store');
  return data;
}
// No global history import or command execution on an agent-bound handle.
export function networkFor(directory,agent,guard){
  if(typeof agent!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(agent))throw Error('Invalid network owner');
  const file=path.join(directory,'network-'+agent+'.json');
  const run=fn=>{guard(agent);return tenantFile.run(file,fn);};
  return Object.freeze({
    observe({cmd,exitCode}){
      if(typeof cmd!=='string'||cmd.length>8192||!Number.isInteger(exitCode))throw Error('Invalid observation');
      return run(()=>observeCommand({cmd,exitCode}));
    },
    list:()=>run(()=>listHosts({all:true})),
    context:()=>run(()=>buildNetworkContext()),
    forget(host,{confirm}={}){
      if(typeof host!=='string'||!host||confirm!==true)throw Error('Explicit confirmation required');
      return run(()=>removeHost(host));
    }
  });
}

export function observeCommand({ cmd, exitCode, stdout, stderr } = {}) {
  if (!cmd || typeof cmd !== 'string') return [];
  const partials = parseCommand(cmd);
  if (partials.length === 0) return [];
  const status = classifyResult({ exitCode, stdout, stderr });
  const data = loadNetwork();
  const now = new Date().toISOString();
  const touched = [];
  for (const p of partials) touched.push(upsert(data, p, { status, now }));
  evictIfNeeded(data);
  saveNetwork(data);
  return touched;
}

export function addHost({ host, port, user, key, via, tags = [], notes = '' } = {}) {
  if (!host || !isCapturableHost(host)) return null;
  const data = loadNetwork();
  const tagList = Array.isArray(tags) ? tags
                : typeof tags === 'string' ? tags.split(',').map((t) => t.trim()).filter(Boolean)
                : [];
  const now = new Date().toISOString();
  const cHost = canonicalHost(host);
  const port0 = port || null;
  let existing;
  if (via) {
    existing = data.hosts.find((h) => sameEndpoint(h, { host, port: port0, via }));
  } else if (port0) {
    existing = data.hosts.find((h) => canonicalHost(h.host) === cHost && (h.port || null) === port0);
  } else {
    // Bare host — pick the most recently seen entry for that host
    // regardless of port. Lets `network add pi --tag homelab` promote
    // the auto entry the parser captured at port 22.
    existing = data.hosts
      .filter((h) => canonicalHost(h.host) === cHost)
      .sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen))[0];
  }
  if (existing) {
    existing.source = 'manual';
    if (notes) existing.notes = notes;
    for (const tag of tagList) if (!existing.tags.includes(tag)) existing.tags.push(tag);
    if (user) existing.user = user;
    if (key)  existing.key  = key;
    if (via)  existing.via  = via;
    saveNetwork(data);
    return existing;
  }
  const entry = {
    id:         uniqueId(data.hosts),
    host, port: port0, user: user || null, key: key || null,
    via:        via || 'manual',
    tags:       tagList, notes,
    firstSeen:  now, lastSeen: now,
    lastResult: 'unknown',
    source:     'manual',
  };
  data.hosts.push(entry);
  saveNetwork(data);
  return entry;
}

export function removeHost(idOrHostOrAll) {
  if (!idOrHostOrAll) return 0;
  const data = loadNetwork();
  if (idOrHostOrAll === 'all') {
    const n = data.hosts.length;
    data.hosts = [];
    saveNetwork(data);
    return n;
  }
  const before = data.hosts.length;
  const target = canonicalHost(idOrHostOrAll);
  data.hosts = data.hosts.filter((h) =>
    h.id !== idOrHostOrAll && canonicalHost(h.host) !== target);
  saveNetwork(data);
  return before - data.hosts.length;
}

export function tagHost(idOrHost, tags) {
  const data = loadNetwork();
  const target = canonicalHost(idOrHost);
  const hits = data.hosts.filter((h) => h.id === idOrHost || canonicalHost(h.host) === target);
  if (hits.length === 0) return 0;
  const tagList = Array.isArray(tags) ? tags
                : typeof tags === 'string' ? tags.split(',').map((t) => t.trim()).filter(Boolean)
                : [];
  for (const h of hits) for (const tag of tagList) if (!h.tags.includes(tag)) h.tags.push(tag);
  saveNetwork(data);
  return hits.length;
}

export function listHosts({ filter = '', all = false } = {}) {
  const data = loadNetwork();
  let hosts = [...data.hosts];
  if (!all) {
    const cutoff = Date.now() - RECENT_DAYS * 86_400_000;
    hosts = hosts.filter((h) =>
      h.source === 'manual' || new Date(h.lastSeen).getTime() >= cutoff);
  }
  if (filter) {
    const f = filter.toLowerCase();
    hosts = hosts.filter((h) =>
      h.host.toLowerCase().includes(f) ||
      (h.user || '').toLowerCase().includes(f) ||
      (h.via  || '').toLowerCase().includes(f) ||
      (h.tags || []).some((t) => t.toLowerCase().includes(f)));
  }
  hosts.sort((a, b) => new Date(b.lastSeen) - new Date(a.lastSeen));
  return hosts;
}

export function buildNetworkContext({ limit = PROMPT_LIMIT } = {}) {
  const hosts = listHosts({ all: false }).slice(0, limit);
  if (hosts.length === 0) return null;
  const fmt = (h) => {
    const head = (h.user ? `${h.user}@` : '') + h.host
              + (h.port && h.port !== 22 && h.port !== 80 && h.port !== 443 ? `:${h.port}` : '');
    const meta = [h.via];
    if (h.lastResult === 'fail') meta.push('last: FAIL');
    if (h.tags?.length)          meta.push(`tags: ${h.tags.join(',')}`);
    if (h.key)                   meta.push(`key: ${h.key}`);
    if (h.notes)                 meta.push(h.notes.slice(0, 40));
    return `- ${head}  (${meta.join(' · ')})`;
  };
  return [
    'Known hosts and endpoints (auto-captured from previous commands):',
    ...hosts.map(fmt),
  ].join('\n');
}

// ── ingest: replay history + sessions to seed the store ──────────────────
export function ingest({ limit = Infinity } = {}) {
  const data = loadNetwork();
  const now = new Date().toISOString();
  let count = 0;

  if (fs.existsSync(HISTORY_FILE)) {
    const lines = fs.readFileSync(HISTORY_FILE, 'utf8').split(/\r?\n/);
    for (const raw of lines.slice(-Math.min(lines.length, 5000))) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const partials = parseCommand(line);
      for (const p of partials) {
        upsert(data, p, { status: 'unknown', now });
        if (++count >= limit) break;
      }
      if (count >= limit) break;
    }
  }

  if (count < limit && fs.existsSync(SESSIONS_DIR)) {
    const files = fs.readdirSync(SESSIONS_DIR).filter((f) => f.endsWith('.json')).sort();
    for (const f of files) {
      const full = path.join(SESSIONS_DIR, f);
      let session;
      try { session = JSON.parse(fs.readFileSync(full, 'utf8')); }
      catch { continue; }
      const history = session.history || [];
      const calls = new Map();
      for (const msg of history) {
        if (msg.role === 'assistant' && Array.isArray(msg.content)) {
          for (const b of msg.content) {
            if (b.type === 'tool_use' && b.name === 'bash' && b.input?.command) {
              calls.set(b.id, { cmd: b.input.command });
            }
          }
        }
        if (msg.role === 'user' && Array.isArray(msg.content)) {
          for (const b of msg.content) {
            if (b.type === 'tool_result' && b.tool_use_id && calls.has(b.tool_use_id)) {
              const text = typeof b.content === 'string' ? b.content
                         : Array.isArray(b.content) ? b.content.map((x) => x.text || '').join('')
                         : '';
              const m = text.match(/^exit_code:\s*(-?\d+)/m);
              const stderrMatch = text.match(/--- stderr ---\n([\s\S]*?)(?:\n--- |$)/);
              const entry = calls.get(b.tool_use_id);
              entry.exitCode = m ? parseInt(m[1], 10) : null;
              entry.stderr   = stderrMatch ? stderrMatch[1] : '';
            }
          }
        }
      }
      for (const { cmd, exitCode, stderr } of calls.values()) {
        if (!cmd) continue;
        const partials = parseCommand(cmd);
        const status = classifyResult({ exitCode, stderr });
        for (const p of partials) {
          upsert(data, p, { status, now });
          if (++count >= limit) break;
        }
        if (count >= limit) break;
      }
      if (count >= limit) break;
    }
  }

  evictIfNeeded(data);
  saveNetwork(data);
  return { ingested: count };
}
