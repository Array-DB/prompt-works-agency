// HTTP fetch tool.
//
// Replaces `curl … | head -c 8000` workflows. Built on Node's native fetch
// (undici) so we don't add a dependency.
//
// Returns a structured result so claude doesn't have to scrape curl text:
//   { ok, status, status_text, headers, content_type, body, body_mode,
//     bytes, redirected, final_url, duration_ms, error? }
//
// body_mode controls how the body is returned:
//   'auto'   — JSON if content-type says so, else text
//   'json'   — force JSON.parse
//   'text'   — utf-8 string
//   'binary' — base64-encoded
//   'head'   — first N bytes as text (use head_bytes to control N)

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS     = 300_000;
const MAX_BODY_INLINE    = 1024 * 1024;

export async function runFetch(input = {}, {signal} = {}) {
  signal?.throwIfAborted();
  const url = (input.url || '').toString();
  if (!url) return { ok: false, error: 'missing url', status: 0 };

  try {
    const parsed = new URL(url);
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error('URL denied');
  } catch { return {ok:false, status:0, error:'invalid or disallowed HTTP URL'}; }

  const method    = (input.method || 'GET').toUpperCase();
  const headers   = input.headers && typeof input.headers === 'object' ? { ...input.headers } : {};
  const redirect  = input.redirect || 'follow';
  const bodyMode  = input.body_mode || 'auto';
  const headBytes = parseInt(input.head_bytes, 10) || 4096;
  const timeoutMs = clamp(
    parseInt(input.timeout, 10) * 1000 || DEFAULT_TIMEOUT_MS,
    1000, MAX_TIMEOUT_MS,
  );

  // Body: string is sent as-is; object becomes JSON + sets Content-Type
  // unless the caller already specified one.
  let body;
  if (input.body !== undefined && input.body !== null) {
    if (typeof input.body === 'string') body = input.body;
    else {
      body = JSON.stringify(input.body);
      if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
        headers['content-type'] = 'application/json';
      }
    }
  }

  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), timeoutMs);
  const t0 = Date.now();
  let resp;
  try {
    resp = await fetch(url, {
      method, headers, body,
      redirect: redirect === 'error' ? 'error' : redirect,
      signal: signal ? AbortSignal.any([signal,ac.signal]) : ac.signal,
    });
  } catch (err) {
    clearTimeout(to);
    signal?.throwIfAborted();
    return {
      ok: false, status: 0,
      error: err.name === 'AbortError' ? 'timeout' : (err.message || String(err)),
      duration_ms: Date.now() - t0,
    };
  }

  const contentType = resp.headers.get('content-type') || '';
  let bodyOut, finalMode = bodyMode, bytes = 0;
  try {
    // Bound decoded response bytes before allocating or parsing the full body.
    const limit = bodyMode === 'head' ? clamp(headBytes, 1, MAX_BODY_INLINE) : MAX_BODY_INLINE;
    const reader = resp.body?.getReader();
    const chunks = [];
    let truncated = false;
    if (reader) {
      try {
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          const remaining = limit - bytes;
          if (value.byteLength > remaining) {
            if (remaining > 0) chunks.push(Buffer.from(value.subarray(0, remaining)));
            bytes += remaining;
            truncated = true;
            await reader.cancel();
            break;
          }
          chunks.push(Buffer.from(value));
          bytes += value.byteLength;
        }
      } finally { reader.releaseLock(); }
    }
    const buffer = Buffer.concat(chunks, bytes);
    if (truncated && (bodyMode === 'binary' || bodyMode === 'json' || (bodyMode === 'auto' && contentType.includes('json')))) {
      return {ok:false, status:resp.status, error:'response exceeds byte limit', bytes, truncated:true, duration_ms:Date.now()-t0};
    }
    if (bodyMode === 'binary') bodyOut = buffer.toString('base64');
    else {
      bodyOut = buffer.toString('utf8');
      finalMode = bodyMode === 'head' ? 'head' : 'text';
      if (bodyMode === 'json' || (bodyMode === 'auto' && contentType.includes('json'))) {
        try { bodyOut = JSON.parse(bodyOut); finalMode = 'json'; } catch { /* preserve text fallback */ }
      }
    }
    if (truncated) bodyOut += '\n[… response truncated …]';

  } catch (err) {
    signal?.throwIfAborted();
    return {
      ok: false, status: resp.status,
      error: `body read failed: ${err.message}`,
      duration_ms: Date.now() - t0,
    };
  } finally { clearTimeout(to); }
  signal?.throwIfAborted();
  return {
    ok: resp.ok,
    status: resp.status,
    status_text: resp.statusText,
    headers: Object.fromEntries(resp.headers.entries()),
    content_type: contentType,
    body: bodyOut,
    body_mode: finalMode,
    bytes,
    redirected: resp.redirected,
    final_url: resp.url,
    duration_ms: Date.now() - t0,
  };
}

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
