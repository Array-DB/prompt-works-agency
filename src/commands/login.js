// `prompt-works login` — interactive OAuth flow.
//
// Claude Pro/Max subscription OAuth only. API-key issuance is intentionally disabled.
//
// Flow (both modes):
//   1. Build an authorize URL with a fresh PKCE pair.
//   2. Try to open it in the user's browser; always print it too.
//   3. User logs in on claude.ai / console.anthropic.com, approves, and
//      receives an authorization code on the callback page.
//   4. User pastes `code#state` back into the terminal.
//   5. We exchange it for tokens.
//
// For "console" mode we take one extra step: call POST /api/oauth/claude_cli/create_api_key
// with the short-lived access_token and persist the returned `sk-ant-api-…`.

import readline from 'node:readline';
import pc from 'picocolors';

import { authorizeUrl, exchangeCode } from '../auth/oauth.js';
import { saveOAuth, credentialsPath } from '../auth/store.js';
import { openInBrowser } from '../auth/browser.js';
import { loginCodex } from '../local/codex.js';

function prompt(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (ans) => { rl.close(); resolve(ans.trim()); }));
}

export async function runLogin({ opts }) {
  const provider = String(opts.provider || (opts.execution ? 'chatgpt' : 'anthropic')).toLowerCase();
  if (opts.execution && !['chatgpt', 'codex', 'openai-chatgpt'].includes(provider)) throw new Error('Execution login requires OpenAI Codex (ChatGPT); Claude is not supported');
  if (provider === 'chatgpt' || provider === 'codex' || provider === 'openai-chatgpt') {
    console.log();
    console.log(pc.bold('prompt-works · ChatGPT browser login'));
    console.log(pc.dim('Authentication is handled by the official OpenAI Codex CLI.'));
    console.log(pc.dim('Prompt Works does not read or copy your ChatGPT OAuth tokens.'));
    console.log();
    const status = await loginCodex({ device: Boolean(opts.device), execution: Boolean(opts.execution) });
    if (!status.loggedIn) throw new Error('Codex completed but no active ChatGPT session was detected.');
    console.log();
    console.log(pc.green('✓') + ' logged in with ChatGPT through the official Codex runtime.');
    console.log(pc.dim('  isolated profile: ~/.promptworksdk-codex; select your promptworksdk account in the browser'));
    console.log();
    console.log(pc.dim('use it with:'));
    console.log('  ' + pc.cyan('promptworks-legacy --provider chatgpt chat'));
    return;
  }
  if (provider !== 'anthropic' && provider !== 'claude') throw new Error(`unsupported browser-login provider: ${provider}`);
  const mode = opts.mode || 'max';
  if (mode !== 'max') {
    throw new Error('This build supports Claude Pro/Max OAuth only. API-key login modes are disabled.');
  }

  const { url, verifier } = authorizeUrl(mode);
  const banner = 'Log in with your Claude Pro or Max subscription (OAuth only).';

  console.log();
  console.log(pc.bold('prompt-works · browser login'));
  console.log(pc.dim(banner));
  console.log();
  console.log(pc.dim('opening browser…'));
  openInBrowser(url);
  console.log();
  console.log(pc.dim('if it doesn\'t open, visit:'));
  console.log('  ' + pc.cyan(url));
  console.log();
  console.log(pc.dim('after approving, the page will show an authorization code of the form'));
  console.log(pc.dim('  abcd1234…#efgh5678…'));
  console.log(pc.dim('copy the WHOLE thing and paste it below.'));
  console.log();

  const code = await prompt(pc.blueBright('code › '));
  if (!code) throw new Error('no code entered. Aborting.');

  process.stderr.write(pc.dim('exchanging code for tokens…\n'));
  const tokens = await exchangeCode(code, verifier);

  // mode === 'max'
  saveOAuth({ ...tokens, issued_mode: 'max' });
  console.log();
  console.log(pc.green('✓') + ' logged in with Claude subscription — OAuth tokens stored at');
  console.log('  ' + pc.dim(credentialsPath()));
  const mins = Math.max(0, Math.round((tokens.expires_at - Date.now()) / 60_000));
  console.log(pc.dim(`  access token valid for ~${mins} min (auto-refreshed)`));
  console.log();
  console.log(pc.dim('you can now run:'));
  console.log('  ' + pc.cyan('promptworks-legacy chat'));
}
