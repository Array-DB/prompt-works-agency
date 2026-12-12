import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildMaintainOrderTurn, buildAgentCleanTurn } from '../src/protocols/maintainOrder.js';

const cli = fileURLToPath(new URL('../bin/prompt-works.js', import.meta.url));

test('Maintain Order CLI saves a private inventory and exposes its reusable checklist', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'maintain-order-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  for (const dir of ['Downloads', 'Documents', '.ssh', 'Projects/app/.git', 'Projects/app/assets']) {
    mkdirSync(join(home, dir), { recursive: true });
  }
  writeFileSync(join(home, 'Documents/report.pdf'), 'same file');
  writeFileSync(join(home, 'Downloads/report copy.pdf'), 'same file');
  writeFileSync(join(home, 'Downloads/different.pdf'), 'diff file');
  linkSync(join(home, 'Documents/report.pdf'), join(home, 'Documents/another link.pdf'));
  writeFileSync(join(home, '.ssh/private.txt'), 'same file');
  writeFileSync(join(home, 'Projects/app/assets/project.pdf'), 'same file');
  symlinkSync(join(home, 'Documents'), join(home, 'linked'));
  writeFileSync(join(home, 'Downloads/old.zip'), 'archive candidate');

  const run = (...args) => execFileSync(process.execPath, [cli, 'maintain-order', ...args], {
    env: { ...process.env, HOME: home }, encoding: 'utf8',
  });
  const result = JSON.parse(run('run', '--json'));
  assert.deepEqual(result.report.projects, [{ path: 'Projects/app', markers: ['.git'] }]);
  assert.deepEqual(result.report.archives, ['Downloads/old.zip']);
  assert.deepEqual(result.report.duplicates, [{
    bytes: 9, distinctInodes: 2,
    paths: ['Downloads/report copy.pdf', 'Documents/another link.pdf', 'Documents/report.pdf'],
  }]);
  assert.ok(result.report.skipped.some(({ path }) => path === '.ssh'));
  assert.ok(result.report.skipped.some(({ path }) => path === 'linked'));
  assert.equal(statSync(result.path).mode & 0o777, 0o600);
  assert.deepEqual(JSON.parse(readFileSync(result.path, 'utf8')), result.report);
  assert.equal(readFileSync(join(home, 'Downloads/report copy.pdf'), 'utf8'), 'same file');
  assert.match(run('prompt'), /Album - Librarium six/);
});

test('Maintain Order schedules one daily user timer and can disable it', (t) => {
  const home = mkdtempSync(join(tmpdir(), 'maintain-order-schedule-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const bin = join(home, 'bin');
  const log = join(home, 'systemctl.log');
  const config = join(home, 'config');
  mkdirSync(bin);
  writeFileSync(join(bin, 'systemctl'), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$MAINTAIN_ORDER_TEST_LOG"\n', { mode: 0o700 });
  const run = (action) => execFileSync(process.execPath, [cli, 'maintain-order', action], {
    env: { ...process.env, HOME: home, XDG_CONFIG_HOME: config, PATH: `${bin}:${process.env.PATH}`, MAINTAIN_ORDER_TEST_LOG: log },
    encoding: 'utf8',
  });

  run('schedule');
  run('schedule');
  run('schedule-status');
  run('unschedule');
  const directory = join(config, 'systemd', 'user');
  const timer = readFileSync(join(directory, 'prompt-works-maintain-order.timer'), 'utf8');
  const service = readFileSync(join(directory, 'prompt-works-maintain-order.service'), 'utf8');
  assert.match(timer, /OnCalendar=\*-\*-\* 09:00:00\nPersistent=true/);
  assert.match(service, /ExecStart=.* maintain-order run\n/);
  assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [
    '--user daemon-reload',
    '--user enable --now prompt-works-maintain-order.timer',
    '--user daemon-reload',
    '--user enable --now prompt-works-maintain-order.timer',
    '--user list-timers --all prompt-works-maintain-order.timer',
    '--user disable --now prompt-works-maintain-order.timer',
  ]);
});

test('Maintain Order hands off the saved report for review and scopes apply to the approved batch', () => {
  const review = buildMaintainOrderTurn('review');
  assert.match(review, /maintain-order\/latest\.json/);
  assert.match(review, /Do not dump the full JSON, restart the home scan/);
  assert.match(review, /Wait for my approval/);
  assert.match(review, /Album - Librarium six/);

  const apply = buildMaintainOrderTurn('apply');
  assert.match(apply, /only the most recent concrete first batch/);
  assert.match(apply, /Revalidate each source, destination, duplicate and dependency/);
  assert.match(apply, /Stop on material differences/);
});

test('Agent Clean reviews all seven areas and separates review from approval', () => {
  const review = buildAgentCleanTurn('review');
  for (const area of ['Home', 'Documents', 'Music', 'Pictures', 'Videos', 'Downloads', 'Projects and portfolio content']) {
    assert.ok(review.includes(`| ${area} |`));
  }
  assert.match(review, /maintain-order\/latest\.json/);
  assert.match(review, /Do not apply any operations in this turn/);
  const apply = buildAgentCleanTurn('apply');
  assert.match(apply, /Apply only the pending Agent Clean batch/);
  assert.match(apply, /local PromptWorks tool confirmations/);
});
