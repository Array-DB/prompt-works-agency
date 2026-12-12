import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function findCodex() {
  const candidates = [
    process.env.CODEX_PATH,
    path.join(os.homedir(), '.local', 'bin', 'codex'),
    path.join(os.homedir(), '.npm-global', 'bin', 'codex'),
    'codex',
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes(path.sep) && !fs.existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ['--version'], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] });
    if (probe.status === 0) return candidate;
  }
  return null;
}

export function codexStatus() {
  const binary = findCodex();
  if (!binary) return { installed: false, loggedIn: false, binary: null, detail: 'Codex CLI not installed' };
  const result = spawnSync(binary, ['login', 'status'], { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'pipe'] });
  const detail = `${result.stdout || ''}${result.stderr || ''}`.trim();
  return { installed: true, loggedIn: result.status === 0 && /\blogged in\b/i.test(detail) && !/\b(?:not logged in|not signed in|logged out)\b/i.test(detail), binary, detail };
}

export async function installCodex() {
  if (findCodex()) return findCodex();
  if (process.platform === 'win32') throw new Error('Automatic Codex installation is currently supported on Linux/macOS only. Install Codex from https://chatgpt.com/codex then retry.');
  const curl = spawnSync('sh', ['-lc', 'command -v curl'], { encoding: 'utf8' });
  if (curl.status !== 0) throw new Error('curl is required to install the official Codex CLI.');
  const child = spawn('sh', ['-lc', 'curl -fsSL https://chatgpt.com/codex/install.sh | sh'], { stdio: 'inherit' });
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
  if (code !== 0) throw new Error(`official Codex installer exited with code ${code}`);
  const binary = findCodex();
  if (!binary) throw new Error('Codex installed, but the executable was not found on PATH or ~/.local/bin. Restart your shell and retry.');
  return binary;
}

export async function loginCodex({ device = false } = {}) {
  const binary = findCodex() || await installCodex();
  const args = ['login'];
  if (device) args.push('--device-auth');
  const child = spawn(binary, args, { stdio: 'inherit' });
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
  if (code !== 0) throw new Error(`Codex ChatGPT login exited with code ${code}`);
  return codexStatus();
}

export async function logoutCodex() {
  const binary = findCodex();
  if (!binary) return;
  const child = spawn(binary, ['logout'], { stdio: 'inherit' });
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('exit', resolve); });
  if (code !== 0) throw new Error(`Codex logout exited with code ${code}`);
}
