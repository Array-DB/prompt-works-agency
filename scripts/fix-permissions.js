#!/usr/bin/env node
import { chmodSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

if (process.platform === 'win32') process.exit(0);

const here = dirname(fileURLToPath(import.meta.url));
const files = [
  resolve(here, '../bin/prompt-works.js'),
  resolve(here, '../install.sh'),
  resolve(here, './fix-permissions.js'),
];

for (const file of files) {
  if (existsSync(file)) chmodSync(file, 0o755);
}

// Register the per-user command on local framework installs, not dependency installs.
if (process.env.PROMPTWORKS_EXPLICIT_INSTALL !== '1' && process.platform === 'linux' && process.env.INIT_CWD && resolve(process.env.INIT_CWD) === resolve(here, '..') && process.env.npm_config_global !== 'true' && process.getuid?.() !== 0) {
  await import('./install-legacy-command.mjs');
  const {spawnSync}=await import('node:child_process');
  const result=spawnSync(process.execPath,[resolve(here,'install-studio-launcher.mjs')],{stdio:'inherit'});
  if(result.status!==0)console.warn('GNOME launcher not updated; stop Studio and run npm run install:studio-launcher.');
}
