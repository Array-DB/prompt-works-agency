import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import process from 'node:process';

export const DEFAULT_LOCAL_MODEL = 'qwen3:4b-instruct-2507-q4_K_M';
export const OLLAMA_CONTAINER = 'prompt-works-ollama';
export const OLLAMA_VOLUME = 'prompt-works-ollama-data';

function commandExists(cmd) {
  return spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { stdio: 'ignore' }).status === 0;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: false, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} exited with code ${r.status}`);
  return r;
}

function capture(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: false, ...opts });
  return { ok: r.status === 0, stdout: r.stdout || '', stderr: r.stderr || '', status: r.status };
}

export function hasOllama() { return commandExists('ollama'); }
export function hasDocker() { return commandExists('docker'); }

function osRelease() {
  try { return fs.readFileSync('/etc/os-release', 'utf8').toLowerCase(); } catch { return ''; }
}

function privileged(cmd, args) {
  if (typeof process.getuid === 'function' && process.getuid() === 0) return run(cmd, args);
  if (commandExists('sudo')) return run('sudo', [cmd, ...args]);
  throw new Error(`Administrator privileges are required to install ${cmd} packages, but sudo is not available.`);
}

function ensureArchPackages(packages = []) {
  if (!packages.length) return false;
  const os = osRelease();
  if (!/\b(id|id_like)=.*(arch|manjaro)/.test(os) || !commandExists('pacman')) return false;
  privileged('pacman', ['-S', '--needed', '--noconfirm', ...packages]);
  return true;
}

function ensureDownloadTool() {
  if (commandExists('curl')) return;
  if (process.platform === 'linux' && ensureArchPackages(['curl', 'ca-certificates'])) return;
  throw new Error('curl is required to install Ollama and could not be installed automatically.');
}

function installDockerLinux() {
  if (hasDocker()) return false;
  const os = osRelease();
  if (/\b(id|id_like)=.*(arch|manjaro)/.test(os)) {
    ensureArchPackages(['docker']);
    return true;
  }
  if (/\b(id|id_like)=.*(ubuntu|debian)/.test(os)) {
    throw new Error('Docker is not installed. Install Docker Engine from Docker\'s official repository, then rerun `prompt-works local install`.');
  }
  throw new Error('Docker is not installed. Install Docker Engine for this Linux distribution, then rerun `prompt-works local install`.');
}

function ensureService(service) {
  if (process.platform !== 'linux' || !commandExists('systemctl')) return;
  const active = capture('systemctl', ['is-enabled', service]);
  const running = capture('systemctl', ['is-active', service]);
  if (active.ok && running.ok) return;
  const direct = capture('systemctl', ['enable', '--now', service]);
  if (direct.ok) return;
  if (commandExists('sudo')) run('sudo', ['systemctl', 'enable', '--now', service]);
}

function dockerInvocation() {
  if (!hasDocker()) throw new Error('Docker is not installed.');
  if (capture('docker', ['info']).ok) return { cmd: 'docker', prefix: [] };
  if (commandExists('sudo') && capture('sudo', ['docker', 'info']).ok) return { cmd: 'sudo', prefix: ['docker'] };
  throw new Error('Docker is installed but the daemon is unavailable or this user lacks permission.');
}

function docker(args, opts = {}) {
  const d = dockerInvocation();
  return run(d.cmd, [...d.prefix, ...args], opts);
}
function dockerCapture(args) {
  const d = dockerInvocation();
  return capture(d.cmd, [...d.prefix, ...args]);
}

export function installOllama() {
  if (hasOllama()) return false;
  if (process.platform === 'win32') {
    run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'irm https://ollama.com/install.ps1 | iex']);
  } else if (process.platform === 'darwin') {
    if (commandExists('brew')) run('brew', ['install', 'ollama']);
    else run('sh', ['-c', 'curl -fsSL https://ollama.com/install.sh | sh']);
  } else {
    ensureDownloadTool();
    run('sh', ['-c', 'curl -fsSL https://ollama.com/install.sh | sh']);
  }
  return true;
}

export function startOllama() {
  if (process.platform === 'linux' && commandExists('systemctl')) {
    try { ensureService('ollama'); return; } catch {}
  }
  if (process.platform === 'win32') spawnSync('cmd.exe', ['/c', 'start', '', 'ollama', 'serve'], { stdio: 'ignore' });
  else spawnSync('sh', ['-c', 'nohup ollama serve >/tmp/prompt-works-ollama.log 2>&1 &'], { stdio: 'ignore' });
}

function nativeModelInstalled(model) {
  if (!hasOllama()) return false;
  const r = capture('ollama', ['list']);
  if (!r.ok) return false;
  const wanted = model.toLowerCase();
  return r.stdout.split(/\r?\n/).some((line) => line.trim().toLowerCase().startsWith(wanted + ' ') || line.trim().toLowerCase() === wanted);
}

export function pullModel(model) {
  if (!nativeModelInstalled(model)) run('ollama', ['pull', model]);
}

function dockerContainerExists() {
  try { return dockerCapture(['container', 'inspect', OLLAMA_CONTAINER]).ok; } catch { return false; }
}

function dockerModelInstalled(model) {
  if (!dockerContainerExists()) return false;
  const r = dockerCapture(['exec', OLLAMA_CONTAINER, 'ollama', 'list']);
  if (!r.ok) return false;
  const wanted = model.toLowerCase();
  return r.stdout.split(/\r?\n/).some((line) => line.trim().toLowerCase().startsWith(wanted + ' ') || line.trim().toLowerCase() === wanted);
}

function ensureDockerInstalled() {
  if (hasDocker()) return false;
  if (process.platform !== 'linux') throw new Error('Automatic Docker installation is only implemented for Manjaro/Arch Linux.');
  return installDockerLinux();
}

export function ensureDockerOllama(model = DEFAULT_LOCAL_MODEL, { installDocker = true, pull = true } = {}) {
  const dockerInstalled = installDocker && !hasDocker() ? ensureDockerInstalled() : false;
  if (!hasDocker()) throw new Error('Docker is required for Docker local mode.');
  if (process.platform === 'linux') ensureService('docker');

  if (!dockerContainerExists()) {
    docker(['volume', 'create', OLLAMA_VOLUME], { stdio: 'ignore' });
    docker([
      'run', '-d', '--name', OLLAMA_CONTAINER,
      '--restart', 'unless-stopped',
      '-v', `${OLLAMA_VOLUME}:/root/.ollama`,
      '-p', '127.0.0.1:11434:11434',
      'ollama/ollama:latest',
    ]);
  } else {
    docker(['update', '--restart', 'unless-stopped', OLLAMA_CONTAINER], { stdio: 'ignore' });
    const running = dockerCapture(['inspect', '-f', '{{.State.Running}}', OLLAMA_CONTAINER]);
    if (!running.ok || !/true/i.test(running.stdout)) docker(['start', OLLAMA_CONTAINER]);
  }

  if (pull && model && !dockerModelInstalled(model)) docker(['exec', OLLAMA_CONTAINER, 'ollama', 'pull', model]);
  return { mode: 'docker', dockerInstalled, container: OLLAMA_CONTAINER, model, modelInstalled: dockerModelInstalled(model) };
}

export async function localStatus(model = DEFAULT_LOCAL_MODEL) {
  let docker = { installed: hasDocker(), container: false, running: false, restart: null, modelInstalled: false };
  if (docker.installed) {
    try {
      docker.container = dockerContainerExists();
      if (docker.container) {
        const state = dockerCapture(['inspect', '-f', '{{.State.Running}} {{.HostConfig.RestartPolicy.Name}}', OLLAMA_CONTAINER]);
        if (state.ok) {
          const [running, restart] = state.stdout.trim().split(/\s+/);
          docker.running = running === 'true';
          docker.restart = restart || null;
        }
        docker.modelInstalled = dockerModelInstalled(model);
      }
    } catch (error) { docker.error = error.message; }
  }
  return { model, native: { installed: hasOllama(), modelInstalled: nativeModelInstalled(model) }, docker };
}

export async function ensureOllama(model = DEFAULT_LOCAL_MODEL, { install = true, start = true, pull = true, mode = 'docker' } = {}) {
  if (mode === 'docker') return ensureDockerOllama(model, { installDocker: install, pull });
  if (mode === 'auto' && hasDocker()) return ensureDockerOllama(model, { installDocker: install, pull });
  const installed = install ? installOllama() : false;
  if (start) startOllama();
  if (start) await new Promise((resolve) => setTimeout(resolve, 1200));
  if (pull && model) pullModel(model);
  return { mode: 'native', installed, model, modelInstalled: nativeModelInstalled(model) };
}
