import {detached,stopGroup} from './process-group.js';
// In-process persistent shell sessions.
//
// v1.5.0 addition. The CLI itself is long-running (the chat REPL), so we
// don't need a separate daemon + unix socket like the sidecar version
// did — sessions can live as child processes inside this Node process.
//
// Each session is a `bash -i -s` subprocess. The chat REPL keeps a Map
// of session-id → Session object; when runBash() is called with a
// `session` arg, the call is routed here instead of spawning a fresh
// subshell. cd / export / source venv all persist.
//
// Output framing: we don't trust bash exit-code reporting alone — a long
// command can produce many newlines and we need to know exactly when its
// output ends. Solution:
//   1. wrap the command in a sentinel-emitting block
//   2. read stdout/stderr until we see the sentinel on stdout
//   3. parse "__PWSH_END_<nonce>__:<exit>" to extract the exit code
//
// Session lifecycle:
//   - lazy-created on first use
//   - idle TTL: 30 minutes (reaped by a periodic timer)
//   - hard cap: 32 sessions (oldest-idle reaped when exceeded)
//   - closed on process exit (we hook 'exit' to SIGTERM each child)

import { spawn } from 'node:child_process';
import os   from 'node:os';

const IDLE_TTL_MS   = 30 * 60 * 1000;
const MAX_SESSIONS  = 32;
const REAPER_MS     = 60 * 1000;

class Session {
  constructor(id, { cwd } = {}) {
    this.id  = id;
    this.cwd = cwd || os.homedir();
    this.startedAt = Date.now();
    this.lastUsed  = Date.now();
    this.pendingExec = null;
    this._spawn();
  }

  _spawn() {
    // -i loads .bashrc → operator's ops-log alias and any custom
    // functions are available. -s reads commands from stdin. TERM=dumb
    // and empty PS1 keep prompt sequences out of our output.
    this.proc = spawn('bash', ['-i', '-s'], {
      detached, cwd: this.cwd,
      env: { ...process.env, PS1: '', PROMPT_COMMAND: '', TERM: 'dumb' },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const child = this.proc;
    child.stdin.on('error', () => {
      if (this.proc === child) this.pendingExec?.onShellExit(null, null);
    });
    child.on('error', () => {
      if (this.proc !== child) return;
      this.proc = null;
      this.pendingExec?.onShellExit(null, null);
    });
    child.on('exit', (code, signal) => {
      if (this.proc !== child) return;
      this.proc = null;
      if (this.pendingExec) {
        // Shell died mid-exec — usually `exit N`. The shell's exit code
        // IS the command's exit code; resolve cleanly with it instead
        // of rejecting (which would surface as an opaque tool error).
        this.pendingExec.onShellExit(code, signal);
        this.pendingExec = null;
      }
    });
  }

  alive() { return this.proc && this.proc.exitCode === null && !this.proc.killed; }

  close() {
    if (!this.proc) return;
    stopGroup(this.proc);
    this.proc = null;
  }

  exec(cmd, { timeoutMs = 60_000, maxBytes = 64 * 1024, signal: cancel } = {}) {
    cancel?.throwIfAborted();
    if (this.pendingExec) throw Error('Shell session busy');
    return new Promise((resolve,reject) => {
      if (!this.alive()) this._spawn();
      const abort = () => {
        if (done) return;
        cancel?.removeEventListener('abort',abort);
        done = true;
        clearTimeout(to);
        this.pendingExec = null;
        this.close();
        reject(cancel.reason);
      };
      cancel?.addEventListener('abort',abort,{once:true});
      this.lastUsed = Date.now();

      const nonce = Math.random().toString(36).slice(2, 12);
      const sentinel = `__PWSH_END_${nonce}__`;

      let stdout = '', stderr = '';
      let stdoutBytes = 0, stderrBytes = 0;
      let exitCode = null;
      let done = false;
      const t0 = Date.now();

      const finish = () => {
        if (done) return;
        cancel?.removeEventListener('abort',abort);
        done = true;
        clearTimeout(to);
        this.proc?.stdout.off('data', onStdout);
        this.proc?.stderr.off('data', onStderr);
        this.pendingExec = null;
        resolve({
          exit_code: exitCode,
          signal: null,
          timed_out: false,
          stdout, stderr,
          stdout_bytes: stdoutBytes,
          stderr_bytes: stderrBytes,
          truncated: stdoutBytes > stdout.length || stderrBytes > stderr.length,
          duration_ms: Date.now() - t0,
        });
      };

      const onStdout = (chunk) => {
        if (done) return;
        const text = chunk.toString();
        const idx = text.indexOf(sentinel);
        if (idx === -1) {
          stdoutBytes += text.length;
          if (stdout.length < maxBytes) {
            stdout += text.slice(0, maxBytes - stdout.length);
          }
          return;
        }
        // Sentinel found — output up to it is the command's stdout.
        const before = text.slice(0, idx);
        stdoutBytes += before.length;
        if (stdout.length < maxBytes) {
          stdout += before.slice(0, maxBytes - stdout.length);
        }
        const m = text.slice(idx).match(new RegExp(sentinel + ':(-?\\d+)'));
        exitCode = m ? parseInt(m[1], 10) : null;
        finish();
      };

      const onStderr = (chunk) => {
        if (done) return;
        const text = chunk.toString();
        stderrBytes += text.length;
        if (stderr.length < maxBytes) {
          stderr += text.slice(0, maxBytes - stderr.length);
        }
      };

      const to = setTimeout(() => {
        if (done) return;
        cancel?.removeEventListener('abort',abort);
        done = true;
        this.close();
        this.pendingExec = null;
        resolve({
          exit_code: null, signal: 'SIGKILL', timed_out: true,
          stdout, stderr,
          stdout_bytes: stdoutBytes,
          stderr_bytes: stderrBytes,
          truncated: stdoutBytes > stdout.length || stderrBytes > stderr.length,
          duration_ms: Date.now() - t0,
        });
      }, timeoutMs);

      this.pendingExec = {
        sentinel,
        onShellExit: (code, signal) => {
          if (done) return;
          cancel?.removeEventListener('abort',abort);
        done = true;
          clearTimeout(to);
          this.pendingExec = null;
          resolve({
            exit_code: code, signal: signal || null, timed_out: false,
            stdout, stderr,
            stdout_bytes: stdoutBytes,
            stderr_bytes: stderrBytes,
            truncated: stdoutBytes > stdout.length || stderrBytes > stderr.length,
            duration_ms: Date.now() - t0,
            shell_died: true,
          });
        },
      };

      this.proc.stdout.on('data', onStdout);
      this.proc.stderr.on('data', onStderr);

      // Feed: wrap the user's command so we capture its exit code, then
      // emit the sentinel line. The outer { ... } is a brace group, not
      // a subshell — so `cd` and `export` still affect the parent shell
      // state. The literal newline after `cmd` ensures heredocs close
      // properly before we capture $?.
      this.proc.stdin.write(
        `{ ${cmd}\n}; __E=$?; printf '\\n%s:%d\\n' '${sentinel}' "$__E"\n`
      );
    });
  }
}

// ── manager ──────────────────────────────────────────────────────────────
const sessions = new Map();

function getOrCreate(id, opts = {}) {
  const scope=opts.scope;
  if(scope!==undefined&&(!scope||typeof scope!=='object'))throw Error('Invalid shell scope');
  let s = [...sessions.values()].find(item=>item.scope===scope&&item.id===id);
  if (s && !s.alive()) { sessions.delete(s); s = null; }
  if (!s) {
    if (sessions.size >= MAX_SESSIONS) {
      const victim = [...sessions.values()].filter(item=>!item.pendingExec).sort((a, b) => a.lastUsed - b.lastUsed)[0];
      if(!victim)throw Error('All shell sessions busy');
      victim.close(); sessions.delete(victim);
    }
    s = new Session(id, opts);
    s.scope=scope;
    sessions.set(s,s);
  }
  return s;
}

export async function runInSession(id, cmd, opts = {}) {
  opts.signal?.throwIfAborted();
  const s = getOrCreate(id, opts);
  return await s.exec(cmd, opts);
}

export function listSessions(scope) {
  return [...sessions.values()].filter(s=>s.scope===scope).map((s) => ({
    id: s.id, pid: s.proc?.pid, cwd: s.cwd,
    uptime_s: Math.round((Date.now() - s.startedAt) / 1000),
    idle_s:   Math.round((Date.now() - s.lastUsed)  / 1000),
    alive:    s.alive(),
  }));
}

export function closeScope(scope) {
  if(!scope||typeof scope!=='object')throw Error('Invalid shell scope');
  for(const s of sessions.values())if(s.scope===scope){s.close();sessions.delete(s);}
}

export function closeSession(id,scope) {
  const s=[...sessions.values()].find(item=>item.scope===scope&&item.id===id);
  if (s) { s.close(); sessions.delete(s); return true; }
  return false;
}

export function closeAll() {
  for (const s of sessions.values()) s.close();
  sessions.clear();
}

// Periodic reaper for idle sessions. The interval is unref'd so it
// doesn't keep the process alive when the chat REPL exits naturally.
setInterval(() => {
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (!s.pendingExec && now - s.lastUsed > IDLE_TTL_MS) {
      s.close();
      sessions.delete(id);
    }
  }
}, REAPER_MS).unref();

// Clean up on process exit. If the chat REPL gets a SIGINT, we want the
// shell subprocesses to die rather than orphan.
process.on('exit',    () => closeAll());
process.on('SIGINT',  () => { closeAll(); process.exit(130); });
process.on('SIGTERM', () => { closeAll(); process.exit(143); });
