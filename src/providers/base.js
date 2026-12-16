export class ProviderError extends Error {
  constructor(provider, message, cause, status = null) {
    super(`[${provider}] ${message}`);
    this.name = 'ProviderError';
    this.provider = provider;
    this.cause = cause;
    this.status = status;
  }
}

export async function throwHttp(provider, res) {
  let detail = '';
  try { detail = await res.text(); } catch {}
  let parsed;
  try { parsed = JSON.parse(detail); } catch {}
  const msg = parsed?.error?.message || parsed?.message || detail || res.statusText;
  throw new ProviderError(provider, `HTTP ${res.status} ${res.statusText} — ${msg}`, undefined, res.status);
}

export async function* readLines(stream) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finished = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) { finished = true; break; }
      buffer += decoder.decode(value, { stream: true });
      let index;
      while ((index = buffer.indexOf('\n')) !== -1) {
        if (index > 4 * 1024 * 1024) throw new Error('Provider stream line exceeds limit');
        const line = buffer.slice(0, index).replace(/\r$/, '');
        buffer = buffer.slice(index + 1);
        yield line;
      }
      if (buffer.length > 4 * 1024 * 1024) throw new Error('Provider stream line exceeds limit');
    }
    buffer += decoder.decode();
    if (buffer) yield buffer.replace(/\r$/, '');
  } finally {
    if (!finished) { try { await reader.cancel(); } catch {} }
    reader.releaseLock();
  }
}

export function normalizeMessages(messages, system = '') {
  const out = [];
  if (system) out.push({ role: 'system', content: system });
  for (const message of messages || []) {
    if (typeof message.content === 'string') {
      out.push({ role: message.role, content: message.content });
      continue;
    }
    if (Array.isArray(message.content)) {
      const text = message.content.map(b => b.type === 'text' ? b.text : b.type === 'tool_use' ? `Tool call ${b.id}: ${b.name} ${JSON.stringify(b.input)}` : b.type === 'tool_result' ? `Tool result ${b.tool_use_id}: ${JSON.stringify(b.content)}` : '').filter(Boolean).join('\n');
      if (text) out.push({ role: message.role, content: text });
    }
  }
  return out;
}
