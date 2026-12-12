#!/usr/bin/env node
process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); });
process.stderr.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); });
import { run } from '../src/cli.js';
run(process.argv).catch((err) => {
  process.stderr.write(`\n\x1b[31m✖\x1b[0m ${err?.message || String(err)}\n`);
  if (process.env.DEBUG) process.stderr.write((err?.stack || '') + '\n');
  process.exit(1);
});
