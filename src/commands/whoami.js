// `prompt-works whoami` — report which authentication method is active, and
// for OAuth, how long the access token has left.
import pc from 'picocolors';
import { loadConfig }          from '../config.js';
import { loadOAuth, credentialsPath } from '../auth/store.js';
import { codexStatus } from '../local/codex.js';

function mask(v) { return v ? '(set)' : '(unset)'; }

export async function runWhoami() {
  const cfg   = loadConfig();
  const oauth = loadOAuth();
  const chatgpt = codexStatus();

  // Match the resolution order used by client.js: OAuth wins if present.
  const active = oauth ? 'oauth' : (cfg.apiKey ? 'api_key' : 'none');

  console.log(pc.bold('prompt-works · auth status'));
  console.log();
  console.log(pc.dim('active method: ') + (
    active === 'oauth'   ? pc.green('OAuth (Claude subscription)') :
    active === 'api_key' ? pc.green('API key (ANTHROPIC_API_KEY)') :
                           pc.red('none — run `prompt-works login`')
  ));
  console.log();

  if (oauth) {
    const ttl = oauth.expires_at - Date.now();
    const mins = Math.round(ttl / 60_000);
    console.log(pc.dim('  mode:          ') + (oauth.issued_mode || 'max'));
    console.log(pc.dim('  access_token:  ') + mask(oauth.access_token));
    console.log(pc.dim('  refresh_token: ') + mask(oauth.refresh_token));
    console.log(pc.dim('  scope:         ') + (oauth.scope || ''));
    console.log(pc.dim('  expires_in:    ') +
      (ttl > 0 ? `${mins} min`  : pc.yellow('expired (will auto-refresh on next call)')));
    console.log(pc.dim('  file:          ') + credentialsPath());
    console.log();
  }

  if (cfg.apiKey) {
    console.log(pc.dim('api key:       ') + mask(cfg.apiKey) + (active === 'api_key' ? '' : pc.dim('  (inactive — OAuth takes precedence)')));
  }
  console.log();
  console.log(pc.dim('ChatGPT/Codex: ') + (chatgpt.loggedIn ? pc.green('logged in') : chatgpt.installed ? pc.yellow('login required') : pc.dim('Codex not installed')));
  if (chatgpt.detail) console.log(pc.dim('  status:        ') + chatgpt.detail.replace(/\s+/g, ' ').slice(0, 160));
  console.log(pc.dim('base_url:      ') + cfg.baseUrl);
  console.log(pc.dim('default_model: ') + cfg.model);
}
