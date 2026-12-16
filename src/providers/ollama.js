import { ProviderError, throwHttp, readLines } from './base.js';

function canonicalModelName(name = '') {
  return String(name).trim().toLowerCase().replace(/:latest$/, '');
}

function modelMatches(a, b) {
  return canonicalModelName(a) === canonicalModelName(b);
}

function textFromBlocks(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter((b) => b?.type === 'text').map((b) => b.text || '').filter(Boolean).join('\n');
}

function ollamaTools(tools = []) {
  return tools.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description || '',
      parameters: tool.input_schema || { type: 'object', properties: {} },
    },
  }));
}

function normalizeForOllama(messages, system = '') {
  const out = [];
  if (system) out.push({ role: 'system', content: system });
  for (const message of messages || []) {
    if (!message || !['user', 'assistant', 'tool'].includes(message.role)) continue;
    if (typeof message.content === 'string') {
      if (message.content.trim()) out.push({ role: message.role, content: message.content });
      continue;
    }
    if (!Array.isArray(message.content)) continue;

    if (message.role === 'assistant') {
      const text = textFromBlocks(message.content);
      const calls = message.content.filter((b) => b?.type === 'tool_use').map((b) => ({
        id: b.id,
        type: 'function',
        function: { name: b.name, arguments: b.input || {} },
      }));
      if (text || calls.length) out.push({ role: 'assistant', content: text, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }

    const normalText = textFromBlocks(message.content);
    if (normalText) out.push({ role: 'user', content: normalText });
    for (const block of message.content) {
      if (block?.type !== 'tool_result') continue;
      out.push({
        role: 'tool',
        content: typeof block.content === 'string' ? block.content : JSON.stringify(block.content),
        ...(block.tool_use_id ? { tool_call_id: block.tool_use_id } : {}),
      });
    }
  }
  return out;
}

/** Native Ollama adapter using /api/chat and /api/tags. */
export class OllamaProvider {
  constructor({ baseUrl, model, models = [] }) {
    this.id = 'ollama';
    this.name = 'Ollama';
    this.baseUrl = String(baseUrl || 'http://localhost:11434').replace(/\/$/, '');
    this.model = model || 'qwen3:4b-instruct-2507-q4_K_M';
    this.configuredModels = models;
    this.supportsTools = true;
  }

  isConfigured() { return true; }

  async status() {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(2500) });
      if (!res.ok) return { configured: true, connected: false, ready: false, label: `HTTP ${res.status}` };
      const json = await res.json();
      const installed = (json.models || []).map((m) => m.name || m.model).filter(Boolean);
      const modelInstalled = installed.some((name) => modelMatches(name, this.model));
      return {
        configured: true,
        connected: true,
        ready: modelInstalled,
        modelInstalled,
        installedModels: installed,
        label: modelInstalled ? `Ready · ${this.model}` : `Running · model missing: ${this.model}`,
      };
    } catch {
      return { configured: true, connected: false, ready: false, modelInstalled: false, label: 'Unavailable' };
    }
  }

  async listModels() {
    try {
      const res = await fetch(`${this.baseUrl}/api/tags`, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return this.configuredModels;
      const json = await res.json();
      const found = (json.models || []).map((m) => m.name || m.model).filter(Boolean);
      return [...new Set([...this.configuredModels, ...found])];
    } catch {
      return this.configuredModels;
    }
  }

  buildBody({ messages, model = this.model, system = '', maxTokens = 4096, temperature, stream, tools = [] }) {
    const options = { num_predict: maxTokens, num_ctx: Number(process.env.OLLAMA_NUM_CTX || 8192) };
    if (temperature !== undefined) options.temperature = temperature;
    return {
      model,
      messages: normalizeForOllama(messages, system),
      stream,
      options,
      ...(tools.length ? { tools: ollamaTools(tools) } : {}),
      ...(process.env.OLLAMA_THINK === 'true' ? { think: true } : {}),
    };
  }

  async complete(req) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        signal:req.signal,
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(this.buildBody({ ...req, stream: false })),
      });
    } catch (cause) {
      throw new ProviderError(this.id, `connection failed — ${cause.message || cause}`, cause);
    }
    if (!res.ok) await throwHttp(this.id, res);
    const json = await res.json();
    return {
      text: json.message?.content || '',
      toolCalls: json.message?.tool_calls || [],
      model: json.model || req.model || this.model,
      usage: {
        prompt_tokens: json.prompt_eval_count,
        completion_tokens: json.eval_count,
        total_tokens: (json.prompt_eval_count || 0) + (json.eval_count || 0),
      },
      raw: json,
    };
  }

  async *stream(req) {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        signal:req.signal,
        method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' },
        body: JSON.stringify(this.buildBody({ ...req, stream: true })),
      });
    } catch (cause) {
      throw new ProviderError(this.id, `connection failed — ${cause.message || cause}`, cause);
    }
    if (!res.ok) await throwHttp(this.id, res);

    let callSeq = 0;
    let sawTool = false;
    for await (const line of readLines(res.body)) {
      if (!line.trim()) continue;
      let json;
      try { json = JSON.parse(line); } catch (cause) { throw new ProviderError(this.id, 'Malformed stream response', cause); }
      if (json.error) throw new ProviderError(this.id, json.error);
      const text = json.message?.content;
      if (text) yield { type: 'text', text };
      for (const call of json.message?.tool_calls || []) {
        sawTool = true;
        const fn = call.function || {};
        yield {
          type: 'tool_call',
          id: call.id || `ollama-${Date.now()}-${callSeq++}`,
          name: fn.name,
          arguments: fn.arguments || {},
        };
      }
      if (json.done) {
        yield {
          type: 'done', reason: (sawTool ? 'tool_use' : (json.done_reason || 'stop')),
          usage: {
            prompt_tokens: json.prompt_eval_count,
            completion_tokens: json.eval_count,
            total_tokens: (json.prompt_eval_count || 0) + (json.eval_count || 0),
          },
        };
        return;
      }
    }
    throw new ProviderError(this.id, 'Stream ended before completion');
  }
}
