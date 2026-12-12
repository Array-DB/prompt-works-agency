import { throwHttp, readLines, normalizeMessages } from './base.js';

export class OpenAICompatibleProvider {
  constructor({ id, name, apiKey, baseUrl, model, models = [], headers = {} }) {
    Object.assign(this, { id, name, apiKey, baseUrl: baseUrl.replace(/\/$/, ''), model, configuredModels: models, extraHeaders: headers });
  }
  isConfigured() { return this.id === 'ollama' || Boolean(this.apiKey); }
  headers() {
    return { 'content-type': 'application/json', ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}), ...this.extraHeaders };
  }
  async status() {
    if (!this.isConfigured()) return { configured: false, connected: false, label: 'Not Configured' };
    try {
      const res = await fetch(`${this.baseUrl}/models`, { redirect:'error', headers: this.headers(), signal: AbortSignal.timeout(2500) });
      return { configured: true, connected: res.ok, label: res.ok ? (this.id === 'ollama' ? 'Running' : 'Connected') : `HTTP ${res.status}` };
    } catch { return { configured: true, connected: false, label: 'Unavailable' }; }
  }
  async listModels() {
    if (!this.isConfigured()) return this.configuredModels;
    try {
      const res = await fetch(`${this.baseUrl}/models`, { redirect:'error', headers: this.headers(), signal: AbortSignal.timeout(4000) });
      if (!res.ok) return this.configuredModels;
      const json = await res.json();
      const found = (json.data || json.models || []).map((m) => m.id || m.name || m.model).filter(Boolean);
      return [...new Set([...this.configuredModels, ...found])];
    } catch { return this.configuredModels; }
  }
  async complete({ signal, messages, model = this.model, system = '', maxTokens = 4096, temperature, responseSchema }) {
    const body = { model, messages: normalizeMessages(messages, system), stream: false };
    if(responseSchema!==undefined){
      if(new URL(this.baseUrl).hostname!=='127.0.0.1'||!responseSchema||typeof responseSchema!=='object'||
         Array.isArray(responseSchema)||JSON.stringify(responseSchema).length>16384)throw Error('Invalid local response schema');
      body.response_format={type:'json_schema',json_schema:{name:'agency_response',strict:true,schema:responseSchema}};
    }
    body[this.id === 'ollama' ? 'max_tokens' : 'max_completion_tokens'] = maxTokens;
    if (temperature !== undefined) body.temperature = temperature;
    const res = await fetch(`${this.baseUrl}/chat/completions`, { signal, redirect:'error', method: 'POST', headers: this.headers(), body: JSON.stringify(body) });
    if (!res.ok) await throwHttp(this.id, res);
    const json = await res.json();
    return { text: json.choices?.[0]?.message?.content || '', model: json.model || model, usage: json.usage || {}, raw: json };
  }
  async *stream({ signal, messages, model = this.model, system = '', maxTokens = 4096, temperature, tools = [] }) {
    const body = { model, messages: wireMessages(messages, system), stream: true };
    if (tools.length) body.tools = tools.map(t => ({type: "function", function: {name:t.name, description:t.description, parameters:t.input_schema}}));
    body[this.id === 'ollama' ? 'max_tokens' : 'max_completion_tokens'] = maxTokens;
    if (temperature !== undefined) body.temperature = temperature;
    const res = await fetch(`${this.baseUrl}/chat/completions`, { signal, redirect:'error', method: 'POST', headers: { ...this.headers(), accept: 'text/event-stream' }, body: JSON.stringify(body) });
    if (!res.ok) await throwHttp(this.id, res);
    const calls = new Map();
    for await (const line of readLines(res.body)) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (!data || data === '[DONE]') continue;
      let json; try { json = JSON.parse(data); } catch { continue; }
      if (json.error) throw new Error(json.error.message || 'Provider stream error');
      const delta = json.choices?.[0]?.delta;
      for (const part of delta?.tool_calls || []) {
        const c = calls.get(part.index) || {id:'', name:'', arguments:''};
        if (part.id) c.id = part.id;
        c.name += part.function?.name || '';
        c.arguments += part.function?.arguments || '';
        calls.set(part.index,c);
      }
      const text = delta?.content;
      if (text) yield { type: 'text', text };
      if (json.choices?.[0]?.finish_reason === 'tool_calls') {
        for (const c of calls.values()) yield {type:'tool_call', ...c, arguments:JSON.parse(c.arguments || '{}')};
        calls.clear();
      }
      if (json.choices?.[0]?.finish_reason) yield { type: 'done', reason: json.choices[0].finish_reason, usage: json.usage || {} };
    }
  }
}

function wireMessages(messages, system) {
  const out = system ? [{role:'system',content:system}] : [];
  for (const m of messages || []) {
    if (typeof m.content === 'string') { out.push({role:m.role,content:m.content}); continue; }
    const blocks = m.content || [];
    const text = blocks.filter(b=>b.type==='text').map(b=>b.text).join('\n');
    const calls = blocks.filter(b=>b.type==='tool_use').map(b=>({id:b.id,type:'function',function:{name:b.name,arguments:JSON.stringify(b.input)}}));
    for (const b of blocks.filter(b=>b.type==='tool_result')) out.push({role:'tool',tool_call_id:b.tool_use_id,content:typeof b.content==='string'?b.content:JSON.stringify(b.content)});
    if (text || calls.length) out.push({role:m.role,content:text || null,...(calls.length?{tool_calls:calls}:{})});
  }
  return out;
}
