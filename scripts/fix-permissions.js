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
