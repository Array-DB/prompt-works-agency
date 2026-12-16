// Low-level REST client for the Anthropic API.
// No SDK — just native fetch so the mapping between CLI command and HTTP
// endpoint stays explicit and easy to extend.
//
// Three auth profiles are supported and chosen per-call:
//   - standard api_key → `x-api-key: sk-ant-api…`
//   - admin     key    → `x-api-key: sk-ant-admin…`
//   - oauth token → `Authorization: Bearer sk-ant-oat…`
//                   + Claude Code OAuth beta/identity headers
//
// OAuth access tokens are never placed in `x-api-key`; doing so makes the
// server validate them as API keys and returns `401 invalid x-api-key`.
//
// If BOTH an OAuth token AND an api_key are on the machine, OAuth wins for
// the Messages / Batches / Files / Models endpoints (matching the precedence
// Anthropic documents for Claude Code).  The `admin` profile is independent
// and always uses the x-api-key admin key because the Admin API doesn't
// accept OAuth.
//
// Access tokens are silently refreshed when within 60 s of expiry; the rotated
// pair is written back to ~/.promptworks-legacy/credentials.json.

import { refreshTokens, OAUTH } from './auth/oauth.js';
import { loadOAuth, saveOAuth } from './auth/store.js';

const REFRESH_WINDOW_MS = 60_000;
const OAUTH_MIN_REQUEST_GAP_MS = 350;
const MAX_RETRIES = 4;
const MAX_RETRY_DELAY_MS = 60_000;
const REQUEST_HEADER_TIMEOUT_MS = 15_000;
const HTTP2_SESSION_RETRIES = 1;
const HTTP2_SESSION_RETRY_DELAY_MS = 250;
const TRANSIENT_HTTP2_SESSION_CODES = new Set([
  'ERR_HTTP2_INVALID_SESSION',
  'ERR_HTTP2_GOAWAY_SESSION',
  'ERR_HTTP2_SESSION_ERROR',
]);

export class AnthropicClient {
  constructor(cfg) {
    this.cfg = cfg;
    // Snapshot OAuth creds at construction; refresh updates this.oauth in place.
    this.oauth = loadOAuth();
    this._refreshPromise = null;
    this._oauthGate = Promise.resolve();
    this._nextOAuthRequestAt = 0;
  }

  // ─── auth resolution ───────────────────────────────────────────────────────
  _preferOAuth() {
    // Use OAuth whenever we have an access token on disk.
    return !!this.oauth?.access_token;
  }

  async _ensureFreshOAuth() {
    if (!this.oauth) return;
    const stored=loadOAuth();
    if(!stored||stored.access_token!==this.oauth.access_token||stored.refresh_token!==this.oauth.refresh_token)
      throw Error('OAuth session changed. Restart this client.');
    const ttl = (this.oauth.expires_at ?? 0) - Date.now();
    if (ttl > REFRESH_WINDOW_MS) return;
    if (!this.oauth.refresh_token) {
      // Expired with no refresh token — nothing we can do.
      throw new Error('OAuth access token expired and no refresh_token is available. Run `prompt-works login`.');
    }
    if (!this._refreshPromise) {
      this._refreshPromise = refreshTokens(this.oauth.refresh_token)
        .then((next) => {
          this.oauth = saveOAuth({ ...this.oauth, ...next },{expected:stored});
        })
        .finally(() => { this._refreshPromise = null; });
    }
    await this._refreshPromise;
  }

  async _headers({ admin = false, extra = {} } = {}) {
    // Admin always uses the admin x-api-key — OAuth doesn't cover /v1/organizations.
    if (admin) {
      if (!this.cfg.adminKey) {
        throw new Error('Missing ANTHROPIC_ADMIN_KEY. Set it in .env or run `prompt-works config set adminKey <value>`.');
      }
      return {
        'x-api-key':         this.cfg.adminKey,
        'anthropic-version': this.cfg.version,
        'content-type':      'application/json',
        ...extra,
      };
    }

    // Non-admin Claude requests are OAuth-only.
    if (this._preferOAuth()) {
      await this._ensureFreshOAuth();
      const existingBeta = extra['anthropic-beta'];
      const betaHeader   = existingBeta
        ? `${OAUTH.messages_beta},${existingBeta}`
        :  OAUTH.messages_beta;
      const out = {
        'authorization':     `Bearer ${this.oauth.access_token}`,
        'anthropic-version': this.cfg.version,
        'anthropic-beta':    betaHeader,
        'user-agent':        'claude-cli/2.3.3',
        'x-app':             'cli',
        'content-type':      'application/json',
        ...extra,
      };
      // Caller's `anthropic-beta` was already merged above — don't let `...extra` overwrite it.
      out['anthropic-beta'] = betaHeader;
      return out;
    }

    throw new Error('No Claude OAuth session found. Run `prompt-works login`. Anthropic API keys are not used for Claude requests in this build.');
  }

  // ─── request/response plumbing ─────────────────────────────────────────────
  async _waitForOAuthSlot(admin = false) {
    if (admin || !this._preferOAuth()) return;
    const previous = this._oauthGate;
    let release;
    this._oauthGate = new Promise((resolve) => { release = resolve; });
    await previous;
    try {
      const waitMs = Math.max(0, this._nextOAuthRequestAt - Date.now());
      if (waitMs) await sleep(waitMs);
      this._nextOAuthRequestAt = Date.now() + OAUTH_MIN_REQUEST_GAP_MS;
    } finally {
      release();
    }
  }

  async _fetchWithRetry(url, init, { admin = false } = {}) {
    let refreshedAfterAuthFailure = false;
    for (let attempt = 0; ; attempt += 1) {
      init.signal?.throwIfAborted();
      await this._waitForOAuthSlot(admin);
      init.signal?.throwIfAborted();
      if(!admin&&this._preferOAuth()){
        const current=loadOAuth();
        if(!current||init.headers.authorization!=='Bearer '+current.access_token)
          throw Error('OAuth session changed before dispatch');
      }
      let res;
      try {
        // Native fetch can otherwise wait indefinitely while establishing/reusing a
        // broken HTTP/2 session. The timer only covers getting response headers; it
        // is cleared as soon as fetch resolves, so long SSE responses are unaffected.
        res = await fetchWithHeaderTimeout(url, init, REQUEST_HEADER_TIMEOUT_MS);
      } catch (error) {
        init.signal?.throwIfAborted();
        const code = errorCode(error);
        const isHttp2SessionFailure = TRANSIENT_HTTP2_SESSION_CODES.has(code);
        const retryLimit = isHttp2SessionFailure ? HTTP2_SESSION_RETRIES : MAX_RETRIES;

        if (attempt >= retryLimit) {
          const detail = errorDetail(error);
          const wrapped = new Error(`Unable to reach Anthropic (${code || 'network error'}): ${detail}. Check DNS, proxy/VPN, firewall, and system clock.`);
          wrapped.code = code || 'ANTHROPIC_NETWORK_ERROR';
          wrapped.cause = error;
          throw wrapped;
        }

        // A destroyed HTTP/2 session should be retried quickly so the runtime can
        // establish a fresh connection, rather than entering the full backoff loop.
        await sleep(isHttp2SessionFailure ? HTTP2_SESSION_RETRY_DELAY_MS : backoffDelay(attempt));
        continue;
      }

      // A cached OAuth token can become invalid before its local expiry time.
      // Refresh it once, rebuild the Authorization header, and replay safely.
      if (res.status === 401 && this._preferOAuth() && !admin && !refreshedAfterAuthFailure && this.oauth?.refresh_token) {
        refreshedAfterAuthFailure = true;
        this.oauth.expires_at = 0;
        await this._ensureFreshOAuth();
        init.headers = await this._headers({ admin, extra: Object.fromEntries(
          Object.entries(init.headers || {}).filter(([key]) => !['authorization', 'x-api-key', 'anthropic-version', 'anthropic-beta', 'user-agent', 'x-app', 'content-type'].includes(key.toLowerCase()))
        ) });
        continue;
      }

      if (![429, 529, 500, 502, 503, 504].includes(res.status) || attempt >= MAX_RETRIES) return res;
      await sleep(retryDelay(res.headers, attempt));
    }
  }

  async request(method, pathname, { signal, body, admin = false, query, headers } = {}) {
    const url = new URL(pathname, this.cfg.baseUrl);
    if(url.origin!==new URL(this.cfg.baseUrl).origin)throw Error('Unexpected request origin');
    if (this._preferOAuth() && !admin && pathname.includes('/messages')) url.searchParams.set('beta', 'true');
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
      }
    }
    const init = { signal, method, headers: await this._headers({ admin, extra: headers }) };
    if (body !== undefined) init.body = typeof body === 'string' ? body : JSON.stringify(body);
    const res = await this._fetchWithRetry(url, init, { admin });
    if (!res.ok) await this._throw(res);
    const ctype = res.headers.get('content-type') || '';
    return ctype.includes('application/json') ? res.json() : res.text();
  }

  async _throw(res) {
    let detail = '';
    try { detail = await res.text(); } catch {}
    let parsed; try { parsed = JSON.parse(detail); } catch {}
    const msg = parsed?.error?.message || parsed?.message || detail || res.statusText;
    const error = new Error(`HTTP ${res.status} ${res.statusText} — ${msg}`);
    error.status = res.status;
    error.requestId = res.headers.get('request-id') || res.headers.get('x-request-id') || '';
    error.retryAfter = res.headers.get('retry-after') || '';
    throw error;
  }

  // ─── SSE streaming ─────────────────────────────────────────────────────────
  async *stream(method, pathname, { signal, body, admin = false } = {}) {
    const url = new URL(pathname, this.cfg.baseUrl);
    if(url.origin!==new URL(this.cfg.baseUrl).origin)throw Error('Unexpected request origin');
    if (this._preferOAuth() && !admin && pathname.includes('/messages')) {
      url.searchParams.set('beta', 'true');
    }
    const init = {
      signal, method,
      headers: await this._headers({ admin, extra: { accept: 'text/event-stream' } }),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    };
    const res = await this._fetchWithRetry(url, init, { admin });
    if (!res.ok) await this._throw(res);

    const reader  = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });

      let idx;
      while ((idx = buf.indexOf('\n\n')) !== -1) {
        const raw = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        const ev = parseSSE(raw);
        if (ev) yield ev;
      }
    }
  }

  // ─── Files API multipart upload ────────────────────────────────────────────
  async upload(pathname, { file, filename, mime = 'application/octet-stream' }) {
    const url  = new URL(pathname, this.cfg.baseUrl);
    const form = new FormData();
    const blob = new Blob([file], { type: mime });
    form.append('file', blob, filename);
    const headers = await this._headers();
    delete headers['content-type']; // let fetch set multipart boundary
    const res = await fetch(url, { method: 'POST', headers, body: form });
    if (!res.ok) await this._throw(res);
    return res.json();
  }
}

function parseSSE(raw) {
  const ev = { event: 'message', data: '' };
  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) ev.event = line.slice(6).trim();
    else if (line.startsWith('data:')) ev.data += line.slice(5).trim();
  }
  if (!ev.data) return null;
  try { ev.json = JSON.parse(ev.data); } catch {}
  return ev;
}


async function fetchWithHeaderTimeout(url, init, timeoutMs) {
  const controller = new AbortController();
  const existingSignal = init?.signal;
  const signal = existingSignal
    ? AbortSignal.any([existingSignal, controller.signal])
    : controller.signal;
  const timer = setTimeout(() => controller.abort(new Error(`request headers timed out after ${timeoutMs}ms`)), timeoutMs);
  timer.unref?.();
  try {
    return await fetch(url, { ...init, signal, redirect:'error' });
  } catch (error) {
    if (controller.signal.aborted && !existingSignal?.aborted) {
      const timeout = new Error(`request headers timed out after ${timeoutMs}ms`);
      timeout.code = 'ANTHROPIC_REQUEST_TIMEOUT';
      timeout.cause = error;
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function errorCode(error) {
  const seen = new Set();
  let current = error;
  while (current && !seen.has(current)) {
    seen.add(current);
    const code = current.code || current.errno;
    if (code) return String(code);
    current = current.cause;
  }
  return '';
}

function errorDetail(error) {
  const seen = new Set();
  let current = error;
  let fallback = '';
  while (current && !seen.has(current)) {
    seen.add(current);
    if (current.message) fallback = current.message;
    current = current.cause;
  }
  return fallback || String(error);
}

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

function backoffDelay(attempt) {
  const exponential = Math.min(MAX_RETRY_DELAY_MS, 1_000 * (2 ** attempt));
  return Math.round(exponential * (0.75 + Math.random() * 0.5));
}

function retryDelay(headers, attempt) {
  const retryAfter = headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(MAX_RETRY_DELAY_MS, Math.max(0, seconds * 1_000));
    const timestamp = Date.parse(retryAfter);
    if (Number.isFinite(timestamp)) return Math.min(MAX_RETRY_DELAY_MS, Math.max(0, timestamp - Date.now()));
  }
  for (const name of ['anthropic-ratelimit-unified-reset', 'anthropic-ratelimit-requests-reset', 'anthropic-ratelimit-tokens-reset']) {
    const raw = headers.get(name);
    if (!raw) continue;
    const timestamp = Date.parse(raw);
    if (Number.isFinite(timestamp)) return Math.min(MAX_RETRY_DELAY_MS, Math.max(0, timestamp - Date.now()));
  }
  return backoffDelay(attempt);
}
