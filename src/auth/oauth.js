// OAuth 2.0 + PKCE flow against Anthropic's OAuth service.
//
// Claude Pro/Max subscription OAuth with PKCE. This build does not create or use
// Anthropic API keys for Claude inference.
//
// This is the same public OAuth client that Claude Code uses.  The redirect
// URI is fixed to console.anthropic.com/oauth/code/callback by Anthropic, so
// the flow pastes the callback code back into the terminal instead of running
// a local redirect server.
//
// After a successful authorize:
//   - "max"     → store { access_token, refresh_token, expires_at } as OAuth creds
//   - "console" → use the short-lived access_token to POST /api/oauth/claude_cli/create_api_key,
//                 persist the returned permanent `raw_key` as the standard ANTHROPIC_API_KEY.

import { createHash, randomBytes } from 'node:crypto';

export const OAUTH = {
  // Public OAuth client id registered by Anthropic for CLI/desktop integrations.
  client_id:    '9d1c250a-e61b-44d9-88ed-5944d1962f5e',
  redirect_uri: 'https://console.anthropic.com/oauth/code/callback',
  scope:        'org:create_api_key user:profile user:inference',
  authorize: {
    max: 'https://claude.ai/oauth/authorize',
  },
  token_url:   'https://console.anthropic.com/v1/oauth/token',
  /** Beta header that MUST accompany any request authed with sk-ant-oat… */
  messages_beta: 'claude-code-20250219,oauth-2025-04-20',
};

/** Return a base64url-encoded random buffer of `len` bytes. */
function b64url(buf) {
  return buf.toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Generate a PKCE {verifier, challenge} pair (RFC 7636, S256). */
export function generatePKCE() {
  const verifier  = b64url(randomBytes(32));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

/**
 * Build the authorization URL the user needs to open in a browser.
 * Returns `{url, verifier}` — keep `verifier` until the code comes back.
 */
export function authorizeUrl(mode = 'max') {
  if (!OAUTH.authorize[mode]) throw new Error(`unknown oauth mode: ${mode}`);
  const { verifier, challenge } = generatePKCE();
  const u = new URL(OAUTH.authorize[mode]);
  // The `code=true` param is what signals the endpoint to emit an authorization
  // code (as opposed to the alternative in-browser UI). Matches Claude Code.
  u.searchParams.set('code',                  'true');
  u.searchParams.set('client_id',             OAUTH.client_id);
  u.searchParams.set('response_type',         'code');
  u.searchParams.set('redirect_uri',          OAUTH.redirect_uri);
  u.searchParams.set('scope',                 OAUTH.scope);
  u.searchParams.set('code_challenge',        challenge);
  u.searchParams.set('code_challenge_method', 'S256');
  // The PKCE verifier is stashed in `state`; the callback returns `code#state`
  // so we can re-associate them without a server-side session.
  u.searchParams.set('state', verifier);
  return { url: u.toString(), verifier };
}

/**
 * Exchange the authorization code for access + refresh tokens.
 * `code` may be the raw code OR the `code#state` format returned by the
 * console.anthropic.com callback — both are handled.
 */
export async function exchangeCode(code, verifier) {
  if (typeof code !== 'string' || !code.trim() || typeof verifier !== 'string' || !verifier.trim()) throw Error('Invalid OAuth exchange');
  let state = verifier;
  if (code.includes('#')) {
    const [c, s, ...extra] = code.split('#');
    code  = c;
    if (!c || s !== verifier || extra.length) throw Error('OAuth state mismatch');
    state = s;
  }
  const res = await fetch(OAUTH.token_url, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type:    'authorization_code',
      code,
      state,
      client_id:     OAUTH.client_id,
      redirect_uri:  OAUTH.redirect_uri,
      code_verifier: verifier,
    }),
  });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`token exchange failed (HTTP ${res.status})`);
  }
  const json = await res.json();
  validateTokenResponse(json);
  return {
    access_token:  json.access_token,
    refresh_token: json.refresh_token,
    expires_at:    Date.now() + (json.expires_in ?? 0) * 1000,
    scope:         json.scope,
    token_type:    json.token_type,
  };
}

/**
 * Refresh an OAuth access token using its refresh_token. Anthropic rotates
 * the refresh token on each use, so callers must persist the returned pair.
 */
export async function refreshTokens(refresh_token) {
  if (typeof refresh_token !== 'string' || !refresh_token.trim()) throw Error('Invalid refresh token');
  const res = await fetch(OAUTH.token_url, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type:    'refresh_token',
      refresh_token,
      client_id:     OAUTH.client_id,
    }),
  });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`token refresh failed (HTTP ${res.status})`);
  }
  const json = await res.json();
  validateTokenResponse(json);
  return {
    access_token:  json.access_token,
    refresh_token: json.refresh_token ?? refresh_token, // in case it isn't rotated
    expires_at:    Date.now() + (json.expires_in ?? 0) * 1000,
    scope:         json.scope,
    token_type:    json.token_type,
  };
}


function validateTokenResponse(json) {
  if (!json || typeof json.access_token !== 'string' || !json.access_token.trim() ||
      !Number.isSafeInteger(json.expires_in) || json.expires_in <= 0 ||
      !Number.isSafeInteger(Date.now() + json.expires_in * 1000) ||
      (json.refresh_token !== undefined && (typeof json.refresh_token !== 'string' || !json.refresh_token.trim()))) {
    throw Error('Invalid OAuth token response');
  }
}
