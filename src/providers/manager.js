import {localFormat} from './local-format.js';
import { AnthropicProvider } from './anthropic.js';
import { GeminiProvider } from './gemini.js';
import { OllamaProvider } from './ollama.js';
import { OpenAICompatibleProvider } from './openai-compatible.js';
import { ChatGPTCodexProvider } from './chatgpt-codex.js';

const localAdapters=new WeakSet();
export class ProviderManager {
  constructor(cfg) {
    this.cfg = cfg;
    const p = cfg.providers;
    this.providers = new Map([
      ['anthropic', new AnthropicProvider(cfg)],
      ['openai', new OpenAICompatibleProvider({ id: 'openai', name: 'OpenAI API', ...p.openai })],
      ['chatgpt', new ChatGPTCodexProvider(p.chatgpt)],
      ['gemini', new GeminiProvider(p.gemini)],
      ['ollama', new OllamaProvider(p.ollama)],
      ['openrouter', new OpenAICompatibleProvider({
        id: 'openrouter', name: 'OpenRouter', ...p.openrouter,
        headers: {
          ...(p.openrouter.siteUrl ? { 'HTTP-Referer': p.openrouter.siteUrl } : {}),
          ...(p.openrouter.appName ? { 'X-Title': p.openrouter.appName } : {}),
        },
      })],
    ]);
    this.active = cfg.defaultProvider;
  }

  // Host-registered private inference servers. Never infer one from model output.
  registerLocal({id,model,baseUrl,apiKey}){
    const url=new URL(baseUrl);
    if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,62}$/.test(id)||this.providers.has(id)||
      typeof model!=='string'||!model.trim()||model.length>160||typeof apiKey!=='string'||!apiKey.trim()||
      url.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||url.username||url.password||
      url.pathname!=='/v1'||url.search||url.hash)throw Error('Invalid local provider');
    const adapter=new OpenAICompatibleProvider({id,name:id,model,baseUrl:url.href,apiKey});
    localAdapters.add(adapter);
    this.providers.set(id,adapter);
    return adapter;
  }

  // Resolve startup selection without changing saved preferences or credentials.
  selectStartup({ provider, model } = {}) {
    const explicit = provider || (model?.includes(':') && this.providers.has(model.split(':')[0]) ? model.split(':')[0] : null);
    const preferred = explicit || this.active;
    this.get(preferred);
    let selected = preferred;
    if (!explicit && !model && !this.get(preferred).isConfigured()) {
      // Ollama reports configured even when offline; never prefer it over a login.
      selected = [...new Set(['chatgpt', ...this.cfg.fallbackOrder, ...this.providers.keys()])]
        .find(id => !localAdapters.has(this.providers.get(id)) && id !== 'ollama' && this.providers.has(id) && this.get(id).isConfigured()) || preferred;
    }
    this.setActive(selected);
    this.cfg.defaultProvider = selected;
    this.cfg.model = `${selected}:${model ? (model.startsWith(`${selected}:`) ? model.slice(selected.length + 1) : model) : this.get(selected).model}`;
    return this.cfg.model;
  }

  get(id = this.active) {
    const provider = this.providers.get(id);
    if (!provider) throw new Error(`Unknown provider: ${id}`);
    return provider;
  }

  setActive(id) { this.get(id); this.active = id; return this.get(id); }

  parseTarget(target) {
    if (!target) return { provider: this.active, model: this.get().model };
    const i = target.indexOf(':');
    if (i > 0 && this.providers.has(target.slice(0, i))) {
      return { provider: target.slice(0, i), model: target.slice(i + 1) };
    }
    return { provider: this.active, model: target };
  }

  // Verify a fresh model inventory. Configured fallback lists cannot prove readiness.
  async checkRoute({provider,model},{signal}={}){
    signal?.throwIfAborted();
    const adapter=this.get(provider);
    if(!adapter.isConfigured())return false;
    const timeout=AbortSignal.timeout(5000);
    const options={redirect:'error',signal:signal?AbortSignal.any([signal,timeout]):timeout};
    let suffix='/models';
    if(provider==='ollama')suffix='/api/tags';
    else if(provider==='gemini')options.headers={'x-goog-api-key':adapter.apiKey};
    else if(adapter instanceof OpenAICompatibleProvider)options.headers=adapter.headers();
    else throw Error('A host probe is required for this provider');
    const response=await fetch(adapter.baseUrl+suffix,options);
    if(!response.ok){await response.body?.cancel();return false;}
    const data=await response.json();
    const entries=provider==='ollama'||provider==='gemini'?data.models:data.data;
    return Array.isArray(entries)&&entries.some(item=>{
      if(provider==='gemini')return item?.name==='models/'+model;
      if(provider==='ollama')return (item?.name??item?.model)===model;
      return item?.id===model;
    });
  }

  async statuses() {
    return Promise.all([...this.providers.values()].map(async (p) => ({ id: p.id, name: p.name, ...await p.status() })));
  }

  async models() {
    return Promise.all([...this.providers.values()].map(async (p) => ({
      id: p.id, name: p.name, configured: p.isConfigured(), models: await p.listModels(),
    })));
  }

  prepareExact(req){
    return localAdapters.has(this.providers.get(req.provider))?localFormat(req):req;
  }
  async completeExact(req) {
    req.signal?.throwIfAborted();
    const provider = this.get(req.provider);
    if (!provider.isConfigured()) throw new Error('Provider not configured');
    const local=localAdapters.has(this.providers.get(req.provider));
    const payload=this.prepareExact(req);
    const result = await provider.complete(payload);
    if(local&&req.outputMode==='citation'){
      const {type,answer,citation}=JSON.parse(result.text);
      if(type!=='finish'||typeof answer!=='string'||!answer.trim()||citation==='none'||
        !payload.responseSchema.properties.citation.enum.includes(citation))throw Error('No supported citation');
      result.text=JSON.stringify({type,answer:answer.includes(citation)?answer:answer+' '+citation});
    }
    if(local&&req.outputMode==='plan'){
      if(!Array.isArray(JSON.parse(result.text)))throw Error('Invalid plan output');
      result.text=JSON.stringify({type:'finish',answer:result.text});
    }
    return {...result, provider:req.provider, model:result.model || req.model};
  }
  async complete(req) { return this.withFallback('complete', req); }

  async *stream(req) {
    const preferred = req.provider || this.active;
    const order = this.order(preferred, req.skipProviders);
    let last;
    for (const id of order) {
      req.signal?.throwIfAborted();
      const provider = this.get(id);
      if (!provider.isConfigured()) continue;
      const model = id === preferred ? (req.model || provider.model) : provider.model;
      let started = false;
      try {
        for await (const event of provider.stream({ ...req, model })) {
          req.signal?.throwIfAborted();
          if (!started) {
            started = true;
            if (id !== preferred) {
              this.active = id;
              yield { type: 'fallback', from: preferred, provider: id, model, reason: this.describe(last) };
            }
          }
          yield { ...event, provider: id, model };
        }
        if (!started && id !== preferred) {
          this.active = id;
          yield { type: 'fallback', from: preferred, provider: id, model, reason: this.describe(last) };
        }
        return;
      } catch (error) {
        req.signal?.throwIfAborted();
        last = error;
        if (started || !this.cfg.fallbackEnabled || !this.isRetryable(error)) throw error;
      }
    }
    throw last || new Error('No configured AI provider is available.');
  }

  async withFallback(method, req) {
    const preferred = req.provider || this.active;
    const order = this.order(preferred, req.skipProviders);
    let last;
    for (const id of order) {
      req.signal?.throwIfAborted();
      const provider = this.get(id);
      if (!provider.isConfigured()) continue;
      const model = id === preferred ? (req.model || provider.model) : provider.model;
      try {
        const result = await provider[method]({ ...req, model });
        req.signal?.throwIfAborted();
        if (id !== preferred) this.active = id;
        return {
          ...result,
          provider: id,
          model: result.model || model,
          fallback: id !== preferred ? { from: preferred, to: id, reason: this.describe(last) } : null,
        };
      } catch (error) {
        req.signal?.throwIfAborted();
        last = error;
        if (!this.cfg.fallbackEnabled || !this.isRetryable(error)) throw error;
      }
    }
    throw last || new Error('No configured AI provider is available.');
  }

  order(preferred = this.active, skipProviders = []) {
    const skip = new Set(skipProviders || []);
    // A loopback route may contain private data. Cross-provider fallback
    // needs explicit Foundation routes, never implicit manager discovery.
    const order=this.cfg.fallbackEnabled&&!localAdapters.has(this.providers.get(preferred))?
      [preferred,...this.cfg.fallbackOrder,...this.providers.keys()]:[preferred];
    return [...new Set(order)].filter(id=>!skip.has(id)&&this.providers.has(id)&&(id===preferred||!localAdapters.has(this.providers.get(id))));
  }

  isRateLimited(error) {
    const status = Number(error?.status || error?.cause?.status || error?.response?.status || 0);
    return status === 429 || /(?:HTTP\s+429|rate.?limit|too many requests|quota exceeded|resource exhausted)/i.test(String(error?.message || error));
  }

  isRetryable(error) {
    const status = Number(error?.status || error?.cause?.status || error?.response?.status || 0);
    const code = String(error?.code || error?.cause?.code || error?.cause?.cause?.code || '');
    return this.isRateLimited(error)
      || [408, 409, 425, 500, 502, 503, 504].includes(status)
      || /ERR_HTTP2_(?:INVALID_SESSION|GOAWAY_SESSION|SESSION_ERROR)|ANTHROPIC_(?:NETWORK_ERROR|REQUEST_TIMEOUT)/i.test(code)
      || /HTTP\s+(408|409|425|429|5\d\d)|fetch failed|ECONN|EAI_AGAIN|Unable to reach Anthropic|Unavailable|timed?\s*out|socket hang up|session has been destroyed/i.test(String(error?.message || error));
  }

  describe(error) { return error ? String(error.message || error) : 'preferred provider unavailable'; }
}
