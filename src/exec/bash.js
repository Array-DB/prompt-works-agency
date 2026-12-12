import {detached,stopGroup} from './process-group.js';
// Local bash executor.
//
// v1.5.0 extensions over v1.4.3:
//   * timeout:      30s → 60s default, configurable up to 600s
//   * stream cap:   8KB → 64KB default, configurable up to 4MB
//   * output_mode:  'inline' | 'head_tail' | 'tmpfile'  (the last writes the
//                   full stream to /tmp/pw-bash-<id>.{out,err} and returns
//                   only the head inline + a path)
//   * session:      when set, route through the in-process pwsh session
//                   manager — cd / export / venv persist across calls in
//                   the same chat
//   * network observation:  every command is parsed for ssh/curl/etc
//                           targets and recorded in ~/.prompt-works/network.json
//
// The classify() function and DENY patterns are untouched — same safety
// contract as v1.4.3. The audit log at ~/.prompt-works/exec.log keeps the
// same line format.

import { spawn } from 'node:child_process';
import fs   from 'node:fs';
import os   from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

import { runInSession }       from './pwsh.js';
import { observeCommand }     from '../engine/network.js';

const LOG_FILE = path.join(os.homedir(), '.prompt-works', 'exec.log');
const TMP_DIR  = path.join(os.tmpdir(), 'pw-bash');

// ── safety classification (unchanged) ────────────────────────────────────
const DENY = [
  /\brm\s+-rf?\s+(\/|~|\$HOME)\b/,
  /\bmkfs\b/, /\bdd\s+if=.*of=\/dev\//,
  /:\s*\(\s*\)\s*{.*\|.*:.*};/,
  /\b(shutdown|reboot|halt|poweroff)\b/,
  /\b(curl|wget)\s+[^|]*\|\s*(sh|bash|zsh)\b/,
  /\bchmod\s+777\s+\//,
  /\bchown\s+.*\s+\//,
];

const DEFAULT_ALLOW_FIRST = new Set([
  'ls','cat','head','tail','wc','file','stat','tree','find',
  'grep','rg','awk','sed','cut','sort','uniq','tr',
  'pwd','which','whoami','hostname','uname','uptime','date','env','printenv',
  'echo','printf','true','false','test',
  'ps','top','df','du','free',
  'ip','ifconfig','ss','netstat','arp','ping','dig','host','nslookup','traceroute',
  'nmap','curl','wget',
  'git','node','npm','npx','python','python3','pip','pip3',
  'cargo','rustc','go','make','docker','ssh','scp','rsync',
]);

const SUBCOMMAND_RULES = {
  git:  /^git\s+(status|log|diff|branch|show|blame|remote|config\s+--get|rev-parse|ls-files|grep)\b/,
  npm:  /^npm\s+(ls|list|outdated|view|search|config\s+get|run\s+\S+|why)\b/,
  curl: /^curl\s+(-[sSILkIA]+\s+)*https?:\/\//,
  wget: /^wget\s+(-[sSqO-]+\s+)*https?:\/\//,
  nmap: /^nmap\s+(-sn|-sT\s+-p\s+\d+(-\d+)?)\s/,
};

export function classify(cmd) {
  const trimmed = cmd.trim();
  if (!trimmed) return 'deny';
  for (const pat of DENY) if (pat.test(trimmed)) return 'deny';
  // Only simple, conservative read-only commands qualify for automatic approval.
  if (/[;&|<>`$\\\n]/.test(trimmed)) return 'ask';
  if (!/^(ls|cat|head|tail|wc|file|stat|pwd|whoami|hostname|uname|uptime|date|df|du|free|true|false)(?:\s|$)/.test(trimmed)) return 'ask';
  const first = trimmed.split(/\s+/)[0].replace(/^[()&]+/, '');
  if (!DEFAULT_ALLOW_FIRST.has(first)) return 'ask';
  if (SUBCOMMAND_RULES[first] && !SUBCOMMAND_RULES[first].test(trimmed)) return 'ask';
  return 'allow';
}

// ── helpers ──────────────────────────────────────────────────────────────
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

function truncate(s, max) {
  if (!s) return '';
  return s.length <= max ? s : s.slice(0, max) + `\n… [truncated ${s.length - max} bytes]`;
}

function logLine(entry) {
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, JSON.stringify({ ts: new Date().toISOString(), ...entry }) + '\n');
  } catch {}
}

// ── tunables ─────────────────────────────────────────────────────────────
const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_TIMEOUT_MS     = 600_000;
const DEFAULT_MAX_BYTES  = 64 * 1024;
const MAX_MAX_BYTES      = 4 * 1024 * 1024;

// ── main entry ───────────────────────────────────────────────────────────
//
// Backwards-compat: callers in v1.4.3 invoked runBash(command, opts) with
// opts={timeoutMs,maxBytes,cwd}. That signature still works. New callers
// can also pass:
//   outputMode: 'inline' | 'head_tail' | 'tmpfile'
//   session:    string — routes to the in-process pwsh session manager
export async function runBash(command, opts = {}) {
  opts.signal?.throwIfAborted();
  const cmd = (command || '').trim();
  if (!cmd) {
    return { exit_code: -1, stdout: '', stderr: 'empty command',
             timed_out: false, truncated: false, duration_ms: 0 };
  }

  const timeoutMs = clamp(int(opts.timeoutMs, DEFAULT_TIMEOUT_MS), 1000, MAX_TIMEOUT_MS);
  const maxBytes  = clamp(int(opts.maxBytes,  DEFAULT_MAX_BYTES),  1024, MAX_MAX_BYTES);
  const outputMode = ['inline','head_tail','tmpfile'].includes(opts.outputMode)
                       ? opts.outputMode : 'inline';
  const session = opts.session ? String(opts.session) : null;
  const cwd     = opts.cwd || process.cwd();

  // Route to the persistent shell manager when a session is named. Falls
  // back to a fresh subshell when not — preserving v1.4.3 behavior for
  // any caller that doesn't supply session.
  const raw = session
    ? await runInSession(session, cmd, { scope: opts.shellScope, timeoutMs, maxBytes, cwd, signal: opts.signal })
    : await runOneShot(cmd, { timeoutMs, maxBytes, cwd, signal: opts.signal });
  opts.signal?.throwIfAborted();

  // Output-mode post-processing.
  let stdout = raw.stdout || '';
  let stderr = raw.stderr || '';
  let stdoutPath = null, stderrPath = null;

  if (outputMode === 'tmpfile' && (raw.stdout_bytes > 0 || raw.stderr_bytes > 0)) {
    try {
      fs.mkdirSync(TMP_DIR, { recursive: true });
      const id = randomBytes(4).toString('hex');
      if (raw.stdout_bytes > 0) {
        stdoutPath = path.join(TMP_DIR, `pw-bash-${id}.out`);
        fs.writeFileSync(stdoutPath, stdout);
        stdout = stdout.slice(0, 8 * 1024);
      }
      if (raw.stderr_bytes > 0) {
        stderrPath = path.join(TMP_DIR, `pw-bash-${id}.err`);
        fs.writeFileSync(stderrPath, stderr);
        stderr = stderr.slice(0, 8 * 1024);
      }
    } catch {
      stdout = truncate(stdout, maxBytes);
      stderr = truncate(stderr, maxBytes);
    }
  } else {
    // head_tail currently behaves like inline + marker (we'd need a ring
    // buffer to keep both head and tail; one-shot mode reads sequentially
    // and discards bytes past the limit). The marker makes truncation
    // visible.
    stdout = truncate(stdout, maxBytes);
    stderr = truncate(stderr, maxBytes);
  }

  // Network observation — record any ssh/curl/etc target the command
  // touched. Wrapped: a store-write failure must never break the result.
  try { observeCommand({ cmd, exitCode: raw.exit_code, stdout, stderr }); }
  catch {}

  // Audit log — same line format as v1.4.3 so existing tooling still parses it.
  logLine({
    cwd, cmd, exit_code: raw.exit_code, timed_out: raw.timed_out,
    duration_ms: raw.duration_ms, session: session || null,
  });

  return {
    exit_code:   raw.exit_code,
    signal:      raw.signal || null,
    timed_out:   raw.timed_out,
    stdout, stderr,
    stdout_bytes: raw.stdout_bytes,
    stderr_bytes: raw.stderr_bytes,
    truncated:    raw.truncated,
    duration_ms:  raw.duration_ms,
    session:      session || null,
    stdout_path:  stdoutPath,
    stderr_path:  stderrPath,
  };
}

// ── one-shot subprocess (no session) ─────────────────────────────────────
function runOneShot(cmd, { timeoutMs, maxBytes, cwd, signal: cancel }) {
  return new Promise((resolve) => {
    const child = spawn('bash', ['-lc', cmd], { cwd, env: process.env, detached });
    let stdout = '', stderr = '';
    let stdoutBytes = 0, stderrBytes = 0;
    const abort = () => stopGroup(child);
    cancel?.addEventListener('abort',abort,{once:true});
    let killed = false;
    const t0 = Date.now();
    const to = setTimeout(() => {
      killed = true;
      abort();
    }, timeoutMs);
    child.stdout.on('data', (d) => {
      const s = d.toString();
      stdoutBytes += s.length;
      if (stdout.length < maxBytes) stdout += s.slice(0, maxBytes - stdout.length);
    });
    child.stderr.on('data', (d) => {
      const s = d.toString();
      stderrBytes += s.length;
      if (stderr.length < maxBytes) stderr += s.slice(0, maxBytes - stderr.length);
    });
    child.on('close', (code, signal) => {
      clearTimeout(to);
      cancel?.removeEventListener('abort',abort);
      resolve({
        exit_code: code,
        signal,
        timed_out: killed,
        stdout, stderr,
        stdout_bytes: stdoutBytes,
        stderr_bytes: stderrBytes,
        truncated: stdoutBytes > stdout.length || stderrBytes > stderr.length,
        duration_ms: Date.now() - t0,
      });
    });
    child.on('error', (err) => {
      clearTimeout(to);
      cancel?.removeEventListener('abort',abort);
      resolve({
        exit_code: -1, signal: null, timed_out: false,
        stdout: '', stderr: String(err),
        stdout_bytes: 0, stderr_bytes: String(err).length,
        truncated: false,
        duration_ms: Date.now() - t0,
      });
    });
  });
}

function int(v, dflt) { const n = parseInt(v, 10); return Number.isFinite(n) ? n : dflt; }
