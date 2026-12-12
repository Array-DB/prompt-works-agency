import { DEFAULT_LOCAL_MODEL, ensureOllama, localStatus } from '../local/ollama.js';

export async function runLocal(action, { model = DEFAULT_LOCAL_MODEL, json = false, mode = 'docker' } = {}) {
  if (action === 'status') {
    const r = await localStatus(model);
    if (json) console.log(JSON.stringify(r, null, 2));
    else {
      console.log([
        `Default model: ${model}`,
        `Native Ollama: ${r.native.installed ? 'installed' : 'not installed'}${r.native.modelInstalled ? ' · model ready' : ''}`,
        `Docker: ${r.docker.installed ? 'installed' : 'not installed'}`,
        `Container: ${r.docker.container ? (r.docker.running ? 'running' : 'stopped') : 'not created'}`,
        `Restart policy: ${r.docker.restart || 'n/a'}`,
        `Qwen model: ${r.docker.modelInstalled || r.native.modelInstalled ? 'ready' : 'not installed'}`,
      ].join('\n'));
    }
    return r;
  }
  if (action === 'install') {
    const r = await ensureOllama(model, { install: true, start: true, pull: true, mode });
    console.log(json ? JSON.stringify(r, null, 2) : `✓ Ollama ready (${r.mode})\n✓ model ready: ${model}\n✓ reboot startup configured`);
    return r;
  }
  throw new Error(`unknown local action: ${action}`);
}
