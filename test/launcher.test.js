import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));

test('launcher installs to XDG folders and resolves the installed CLI without PATH', {
  skip: process.platform !== 'linux',
}, (t) => {
  const home = mkdtempSync(join(tmpdir(), 'promptworks-launcher-'));
  t.after(() => rmSync(home, { force: true, recursive: true }));
  const data = join(home, "GNOME data %");
  const env = { ...process.env, HOME: home, XDG_DATA_HOME: data, PATH: '/nonexistent' };
  const install = () => execFileSync(process.execPath, [join(root, 'scripts', 'install-launcher.js')], { env });
  install();
  install();

  const launcher = join(data, 'promptworks-legacy', 'launcher', 'open-chat');
  const icon = join(data, 'promptworks-legacy', 'launcher', 'prompt-works.png');
  const entry = readFileSync(join(data, 'applications', 'promptworks-legacy.desktop'), 'utf8');
  assert.match(entry, /\nName=PromptWorks LEGACY\n/);
  assert.match(entry, /\nTerminal=true\n/);
  assert.ok(entry.includes(`Exec="${launcher.replaceAll('%', '%%')}"`));
  assert.ok(entry.includes(`Icon=${icon}\n`));
  assert.deepEqual(readFileSync(icon), readFileSync(join(root, 'assets', 'launcher-icon.png')));
  assert.equal(statSync(launcher).mode & 0o700, 0o700);
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(execFileSync(launcher, ['--version'], { env, encoding: 'utf8' }).trim(), pkg.version);
});
