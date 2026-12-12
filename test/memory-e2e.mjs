// End-to-end test of the memory pipeline.
//
// Three independent assertions:
//   1. SQLite memory round-trips correctly across "sessions" (process restarts).
//   2. journal.md round-trips through buildJournalContext into a context block.
//   3. SQLite database persists safely and legacy JSON migration is idempotent.
//
// Uses a temp HOME so it doesn't touch the operator's real ~/.prompt-works.

import fs   from 'node:fs';
import os   from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(new URL('..', import.meta.url).pathname);
const TMP_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-memtest-'));
const TMP_PROJ = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-memtest-proj-'));
fs.mkdirSync(path.join(TMP_PROJ, '.git'), { recursive: true });   // fake repo

// Force os.homedir() to TMP_HOME for the child process by overriding HOME.
const env = { ...process.env, HOME: TMP_HOME, USERPROFILE: TMP_HOME };

let passes = 0, fails = 0;
const ok   = (label) => { console.log(`  ✓ ${label}`); passes++; };
const fail = (label, why) => { console.log(`  ✗ ${label}\n    ${why}`); fails++; };

function inChild(code) {
  const r = spawnSync(process.execPath,
    ['--input-type=module', '-e', code],
    { env, cwd: TMP_PROJ, encoding: 'utf8' });
  if (r.status !== 0) {
    console.log('  child stderr:', r.stderr);
    console.log('  child stdout:', r.stdout);
    throw new Error('child exited non-zero');
  }
  return r.stdout.trim();
}

// ── 1. SQLite memory round-trip across sessions ──────────────────────────────
console.log('\n[1] SQLite memory persistence');

inChild(`
  import { addPreference, addFact, setPersona } from '${ROOT}/src/engine/memory.js';
  setPersona('mentor');
  addPreference('I prefer TypeScript over JavaScript');
  addFact('Uses pnpm as package manager', { source: 'auto' });
`);

const out = inChild(`
  import { loadAll } from '${ROOT}/src/engine/memory.js';
  console.log(JSON.stringify(loadAll()));
`);
const loaded = JSON.parse(out);

loaded.global.persona === 'mentor'
  ? ok('persona persists') : fail('persona persists', 'got ' + loaded.global.persona);

loaded.global.preferences?.[0]?.text === 'I prefer TypeScript over JavaScript'
  ? ok('preference persists') : fail('preference persists', JSON.stringify(loaded.global.preferences));

loaded.project.facts?.[0]?.text === 'Uses pnpm as package manager'
  ? ok('project fact persists') : fail('project fact persists', JSON.stringify(loaded.project.facts));

// ── 2. journal.md → buildJournalContext → system block ─────────────────────
console.log('\n[2] journal.md injection');

// stamp a couple of sessions
inChild(`
  import { stampSessionIfNew } from '${ROOT}/src/engine/journalWatch.js';
  stampSessionIfNew('20260514-090000', {
    history: [
      { role: 'user',      content: 'deploy nova-cinema to the pi' },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'bash',
        input: { command: 'rsync -av ./public/ pi:nova-cinema/public' } }] },
    ],
  });
  stampSessionIfNew('20260515-080000', {
    history: [
      { role: 'user',      content: 'fix the parseTitleYear function' },
      { role: 'assistant', content: [{ type: 'tool_use', name: 'bash',
        input: { command: 'grep -n parseTitleYear src/server.js' } }] },
    ],
  });
`);

const ctx = inChild(`
  import { buildJournalContext } from '${ROOT}/src/engine/journalWatch.js';
  console.log(buildJournalContext() || 'NULL');
`);

ctx !== 'NULL' ? ok('journal context is non-null when entries exist')
               : fail('journal context is non-null', 'got NULL');

ctx.includes('nova-cinema') ? ok('older entry survived in context')
                            : fail('older entry survived', ctx.slice(0, 300));

ctx.includes('parseTitleYear') ? ok('newer entry survived in context')
                               : fail('newer entry survived', ctx.slice(0, 300));

ctx.startsWith('Recent session journal') ? ok('context has the header explaining what it is')
                                         : fail('context header', ctx.slice(0, 200));

// And verify the App-side wiring: import App imports work
inChild(`
  import { buildJournalContext } from '${ROOT}/src/engine/journalWatch.js';
  // App.js destructures this from a multi-import — make sure it's reachable
  console.log(typeof buildJournalContext);
`) === 'function' ? ok('App-style import of buildJournalContext works')
                  : fail('App-style import of buildJournalContext works', 'wrong type');

// Empty journal → null
const emptyHome = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-empty-'));
const r = spawnSync(process.execPath,
  ['--input-type=module', '-e', `
    import { buildJournalContext } from '${ROOT}/src/engine/journalWatch.js';
    const r = buildJournalContext();
    console.log(r === null ? 'NULL' : 'NOT_NULL');
  `],
  { env: { ...process.env, HOME: emptyHome, USERPROFILE: emptyHome }, encoding: 'utf8' });
r.stdout.trim() === 'NULL' ? ok('empty journal → null (no spurious context block)')
                           : fail('empty journal → null', r.stdout);

// Char-budget enforcement
inChild(`
  import fs from 'node:fs';
  import path from 'node:path';
  import os from 'node:os';
  const J = path.join(os.homedir(), '.prompt-works', 'journal.md');
  // Wipe + write 10 huge entries
  fs.writeFileSync(J, '');
  for (let i = 0; i < 10; i++) {
    fs.appendFileSync(J,
      '\\n## 2026-05-15 0' + i + ':00 (auto)\\n' +
      '_from session bulk-' + i + ' — 99 turns_\\n\\n' +
      '- topics: ' + ('"' + 'x'.repeat(800) + '"; ').repeat(2) + '\\n' +
      '\\n_ops-log this entry to promote it past the auto tag._\\n\\n---\\n');
  }
`);
const huge = inChild(`
  import { buildJournalContext } from '${ROOT}/src/engine/journalWatch.js';
  const c = buildJournalContext();
  console.log(c ? c.length : -1);
`);
const hugeLen = parseInt(huge, 10);
hugeLen > 0 && hugeLen <= 4200    // 4000-char budget + header
  ? ok(`char budget enforced (${hugeLen} chars)`)
  : fail('char budget enforced', `got ${hugeLen}, expected 0 < n ≤ 4200`);

// ── 3. SQLite durability and idempotent legacy migration ──────────────────
console.log('\n[3] SQLite durability + legacy migration');

const dbFile = path.join(TMP_HOME, '.prompt-works', 'prompt-works.db');
fs.existsSync(dbFile)
  ? ok('SQLite database exists after writes') : fail('SQLite database exists after writes', dbFile);

const beforeStat = fs.statSync(dbFile);
const durable = inChild(`
  import { loadAll, addPreference } from '${ROOT}/src/engine/memory.js';
  const before = loadAll();
  addPreference('persists in sqlite');
  const after = loadAll();
  console.log(JSON.stringify({
    persona: before.global.persona,
    count: after.global.preferences.filter(p => p.text === 'persists in sqlite').length,
    fact: after.project.facts.some(f => f.text === 'Uses pnpm as package manager')
  }));
`);
const durableObj = JSON.parse(durable);
durableObj.persona === 'mentor' && durableObj.count === 1 && durableObj.fact
  ? ok('database survives process restart with global + project memory')
  : fail('database survives process restart', durable);
fs.statSync(dbFile).size >= beforeStat.size
  ? ok('existing database reused rather than replaced')
  : fail('existing database reused rather than replaced', 'database unexpectedly shrank');

// Use a fresh HOME/project to exercise one-time JSON migration.
const MIG_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-migrate-home-'));
const MIG_PROJ = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-migrate-proj-'));
fs.mkdirSync(path.join(MIG_PROJ, '.git'), { recursive: true });
fs.mkdirSync(path.join(MIG_HOME, '.prompt-works'), { recursive: true });
fs.mkdirSync(path.join(MIG_PROJ, '.prompt-works'), { recursive: true });
fs.writeFileSync(path.join(MIG_HOME, '.prompt-works', 'memory.json'), JSON.stringify({
  persona: 'reviewer',
  preferences: [{ id: 'legacy-pref', text: 'legacy global preference', addedAt: '2026-01-01T00:00:00.000Z' }]
}));
fs.writeFileSync(path.join(MIG_PROJ, '.prompt-works', 'memory.json'), JSON.stringify({
  facts: [{ id: 'legacy-fact', text: 'legacy project fact', source: 'manual', addedAt: '2026-01-01T00:00:00.000Z' }]
}));

const migEnv = { ...process.env, HOME: MIG_HOME, USERPROFILE: MIG_HOME };
function migrationChild() {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { loadAll } from '${ROOT}/src/engine/memory.js';
    console.log(JSON.stringify(loadAll()));
  `], { env: migEnv, cwd: MIG_PROJ, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout.trim());
}
const migrated1 = migrationChild();
const migrated2 = migrationChild();
migrated1.global.persona === 'reviewer' && migrated1.global.preferences.length === 1 && migrated1.project.facts.length === 1
  ? ok('legacy global + project JSON imported') : fail('legacy JSON imported', JSON.stringify(migrated1));
migrated2.global.preferences.length === 1 && migrated2.project.facts.length === 1
  ? ok('legacy migration is idempotent (no duplicates)') : fail('legacy migration idempotent', JSON.stringify(migrated2));
fs.existsSync(path.join(MIG_HOME, '.prompt-works', 'memory.json')) && fs.existsSync(path.join(MIG_PROJ, '.prompt-works', 'memory.json'))
  ? ok('legacy JSON files are retained after migration') : fail('legacy JSON files retained', 'one or more legacy files disappeared');

// ── 4. returned memory objects are independent snapshots ──────────────────
console.log('\n[4] independent memory snapshots');
const aliasOut = inChild(`
  import { loadGlobal } from '${ROOT}/src/engine/memory.js';
  const a = loadGlobal();
  const b = loadGlobal();
  a.preferences.push({ id: 'mutated', text: 'should not leak' });
  console.log('b has mutation:', b.preferences.some(p => p.id === 'mutated'));
`);
aliasOut.includes('b has mutation: false')
  ? ok('two loads return independent objects') : fail('two loads return independent objects', aliasOut);

// ── summary ────────────────────────────────────────────────────────────────
console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails === 0 ? 0 : 1);
