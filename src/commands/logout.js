// `prompt-works logout` — wipe stored OAuth credentials.
//
// Does NOT delete a saved ANTHROPIC_API_KEY (that's explicit user config).
// If you want to clear that too, use: `prompt-works config set apiKey ""`
import pc from 'picocolors';
import { loadOAuth, clearOAuth, credentialsPath } from '../auth/store.js';
import { logoutCodex, codexStatus } from '../local/codex.js';

export async function runLogout({ provider = 'anthropic', execution = false } = {}) {
  provider = String(provider || 'anthropic').toLowerCase();
  if (provider === 'chatgpt' || provider === 'codex' || provider === 'openai-chatgpt') {
    const status = codexStatus({execution});
    if (!status.installed || !status.loggedIn) { console.log(pc.dim('no Codex ChatGPT login to remove.')); return; }
    await logoutCodex({execution});
    console.log(pc.green('✓') + ' ChatGPT/Codex login cleared.');
    return;
  }
  const oauth = loadOAuth();
  if (!oauth) {
    console.log(pc.dim('no OAuth credentials to remove.'));
    console.log(pc.dim(`credentials file: ${credentialsPath()}`));
    return;
  }
  clearOAuth();
  console.log(pc.green('✓') + ' OAuth tokens cleared.');
}
