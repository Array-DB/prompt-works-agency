// Auto-fact-learner. Inspects bash commands and their output to extract
// stable facts about a project — package manager, test runner, etc.
//
// Rules of the game:
//   1. Only learn from SUCCESSFUL commands (exit 0).
//   2. Each rule decides on its own whether it has enough evidence.
//   3. Rules check `hasFact()` before recording so we don't accumulate dupes.
//   4. Facts are short, declarative ("uses pnpm" not "the user ran a pnpm command").
//
// Add new rules by pushing to `RULES` below. Each rule receives:
//   { cmd, ok, exit, preview, cwd } and returns 0+ fact strings.

import fs from 'node:fs';
import path from 'node:path';
import { addFact, hasFact, findProjectRoot } from './memory.js';

// ── individual rules ───────────────────────────────────────────────────────
function detectPackageManager({ cmd, cwd }) {
  if (!cmd) return [];
  // Look for the actual pm verb at the start, not just any mention.
  const first = cmd.trim().split(/\s+/)[0];
  if (first === 'pnpm') return ['Uses pnpm as package manager'];
  if (first === 'yarn') return ['Uses yarn as package manager'];
  if (first === 'bun')  return ['Uses bun as package manager'];
  if (first === 'npm') {
    // Distinguish npm-the-tool (real evidence) from `npm test` (which most
    // projects support regardless of pm). Only learn if there's no
    // pnpm-lock.yaml or yarn.lock around.
    const root = findProjectRoot(cwd);
    if (root) {
      if (fs.existsSync(path.join(root, 'pnpm-lock.yaml'))) return [];
      if (fs.existsSync(path.join(root, 'yarn.lock')))      return [];
      if (fs.existsSync(path.join(root, 'bun.lockb')))      return [];
    }
    return ['Uses npm as package manager'];
  }
  return [];
}

function detectTestCommand({ cmd, ok }) {
  if (!ok || !cmd) return [];
  // Normalize to the exact test invocation if it's a recognizable form.
  const m = cmd.match(/^\s*(npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b/);
  if (m) return [`Test command: \`${m[0].trim()}\``];
  if (/^\s*just\s+test\b/.test(cmd))     return ['Test command: `just test`'];
  if (/^\s*make\s+test\b/.test(cmd))     return ['Test command: `make test`'];
  if (/^\s*cargo\s+test\b/.test(cmd))    return ['Uses cargo (Rust). Test: `cargo test`'];
  if (/^\s*pytest\b/.test(cmd))          return ['Uses pytest. Test: `pytest`'];
  if (/^\s*go\s+test\b/.test(cmd))       return ['Uses go test. Test: `go test ./...`'];
  return [];
}

function detectLanguageHints({ cmd }) {
  if (!cmd) return [];
  const out = [];
  if (/^\s*tsc\b/.test(cmd) || /\btsconfig\.json\b/.test(cmd)) out.push('TypeScript project');
  if (/^\s*python(3)?\s+-m\b/.test(cmd))                       out.push('Python project');
  if (/^\s*cargo\s+(build|run|test|check)\b/.test(cmd))         out.push('Rust project (cargo)');
  if (/^\s*go\s+(build|run|test)\b/.test(cmd))                  out.push('Go project');
  return out;
}

function detectMainBranch({ cmd, ok, preview }) {
  // When `git status` or `git branch` shows the default branch.
  if (!ok || !cmd || !preview) return [];
  if (!/^\s*git\s+(status|branch|log)/.test(cmd)) return [];
  const m = preview.match(/On branch (\S+)/);
  if (m && (m[1] === 'develop' || m[1] === 'master' || m[1] === 'trunk')) {
    return [`Default branch is \`${m[1]}\` (not main)`];
  }
  return [];
}

const RULES = [
  detectPackageManager,
  detectTestCommand,
  detectLanguageHints,
  detectMainBranch,
];

// ── public API ─────────────────────────────────────────────────────────────
// Called from App.js after each tool result. Returns the array of newly
// learned facts (so the UI can show "[learned: X]" if it wants to).
export function observeToolEvent({ cmd, ok, exit, preview, cwd = process.cwd() }) {
  if (!ok) return [];                      // learn only from success
  if (!findProjectRoot(cwd)) return [];    // no git → no project memory
  const learned = [];
  for (const rule of RULES) {
    let facts = [];
    try { facts = rule({ cmd, ok, exit, preview, cwd }) || []; }
    catch { /* ignore broken rules */ }
    for (const text of facts) {
      if (hasFact(text, { cwd })) continue;
      const entry = addFact(text, { source: 'auto', cwd });
      if (entry) learned.push(entry);
    }
  }
  return learned;
}
