// Configuration command handlers.
import pc from 'picocolors';
import { loadConfig, saveConfig, configPath } from '../config.js';

const MASK_KEYS = new Set(['apiKey', 'adminKey']);

function mask(v) { return v ? '(set)' : '(unset)'; }

export async function runConfig(action, args = {}) {
  switch (action) {
    case 'show': {
      const cfg = loadConfig();
      const rows = [
        ['apiKey',   mask(cfg.apiKey)],
        ['adminKey', mask(cfg.adminKey)],
        ['baseUrl',  cfg.baseUrl],
        ['version',  cfg.version],
        ['model',    cfg.model],
        ['user',     cfg.user || '(unset)'],
      ];
      for (const [k, v] of rows) {
        process.stdout.write(pc.dim(k.padEnd(10)) + ' ' + v + '\n');
      }
      process.stdout.write(pc.dim(`\nconfig file: ${configPath()}\n`));
      return;
    }
    case 'set': {
      const { key, value } = args;
      const allowed = ['apiKey', 'adminKey', 'baseUrl', 'version', 'model'];
      if (!allowed.includes(key)) {
        throw new Error(`unknown config key: ${key}. Allowed: ${allowed.join(', ')}`);
      }
      saveConfig({ [key]: value });
      const shown = MASK_KEYS.has(key) ? mask(value) : value;
      process.stdout.write(pc.green('✓') + ` ${key} → ${shown}\n`);
      return;
    }
    case 'path':
      process.stdout.write(configPath() + '\n');
      return;
  }
}
