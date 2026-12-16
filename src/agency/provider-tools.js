// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {compileToolSchema} from './tool-engine.js';
// Host-configured routing and accounting; no automatic permission grants.
const name = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v);
const tokens = v => Number.isSafeInteger(v) && v >= 0 ? v : null;
export function normalizeUsage(u = {}) {
  if (!u || typeof u !== 'object' || Array.isArray(u)) u = {};
  return Object.freeze({input: tokens(u.input_tokens ?? u.prompt_tokens ?? u.promptTokenCount), output: tokens(u.output_tokens ?? u.completion_tokens ?? u.candidatesTokenCount)});
}
// Unknown or unrepresentable costs must never appear as zero or infinity.
export function estimateUsageUSD({input, output}, inputRate, outputRate) {
  if (tokens(input) === null || tokens(output) === null ||
      ![inputRate, outputRate].every(rate => Number.isFinite(rate) && rate >= 0)) return null;
  const usd = (input / 1e6) * inputRate + (output / 1e6) * outputRate;
  return Number.isFinite(usd) ? usd : null;
}
export class ProviderRouter {
  #routes = new Map(); #health = new Map(); #usage = [];
  constructor(agency) { this.agency = agency; }
  register({id, provider, model, capabilities = [], inputRate, outputRate}) {
    if (!name(id) || this.#routes.has(id) || !name(provider) || typeof model !== 'string' || !model.trim() || !Array.isArray(capabilities) || !Array.from(capabilities).every(name)) throw new TypeError('Invalid route');
    for (const rate of [inputRate, outputRate]) if (rate !== undefined && (!Number.isFinite(rate) || rate < 0)) throw new TypeError('Invalid rate');
    const route = Object.freeze({id, provider, model, capabilities: Object.freeze([...capabilities]), inputRate, outputRate});
    this.#routes.set(id, route); return route;
  }
  select(required = []) {
    if (!Array.isArray(required) || !Array.from(required).every(name)) throw new TypeError('Invalid requirements');
    const routes = [...this.#routes.values()].filter(r => required.every(c => r.capabilities.includes(c)) && this.#health.get(r.id)?.available !== false);
    routes.sort((a,b) => (this.#health.get(a.id)?.latencyMs ?? Infinity) - (this.#health.get(b.id)?.latencyMs ?? Infinity));
    if (!routes.length) throw new Error('No eligible route'); return routes[0];
  }
  async probe(id, check) {
    const route = this.#routes.get(id); if (!route || typeof check !== 'function') throw new TypeError('Invalid probe');
    const start = performance.now(); let available = false;
    try { available = await check(route) === true; } catch { /* Do not retain credentials or error text. */ }
    const report = Object.freeze({id, available, latencyMs: performance.now()-start}); this.#health.set(id, report); return report;
  }
  health() { return [...this.#health.values()]; }
  usage() { return [...this.#usage]; }
  async run(agent, prompt, {required = []} = {}) {
    const route = this.select(required); const start = performance.now();
    const result = await this.agency.run(agent,prompt,{provider:route.provider,model:route.model});
    const usage = normalizeUsage(result.usage ?? {});
    const matched = result.provider === route.provider && result.model === route.model;
    const estimatedUSD = matched ? estimateUsageUSD(usage, route.inputRate, route.outputRate) : null;
    const record = Object.freeze({route:route.id,provider:result.provider,model:result.model, ...usage, estimatedUSD, latencyMs:performance.now()-start, matched});
    this.#usage.push(record); if(this.#usage.length>1000)this.#usage.shift(); return {result, accounting:record};
  }
}
// Plugins are trusted host code. Registration does not change Agency's allowlist.
export class ToolPlugins {
  #plugins = new Map();
  constructor(agency) { this.agency = agency; }
  register({id, version = 1, tools}) {
    if (!name(id) || this.#plugins.has(id) || !Number.isSafeInteger(version) || version<1 || !Array.isArray(tools) || !tools.length || tools.length>50) throw new TypeError('Invalid plugin');
    const existing = new Set(this.agency.tools.list().map(t=>t.id));
    const entries = Array.from(tools, t => {
      if (!t || !name(t.id) || (t.schema===undefined&&typeof t.validate!=='function') || (t.validate!==undefined&&typeof t.validate!=='function') || typeof t.execute !== 'function') throw new TypeError('Invalid plugin tool');
      const full = `${id}-${t.id}`; if(existing.has(full))throw new Error('Duplicate tool'); existing.add(full);
      const check=t.schema===undefined?null:compileToolSchema(t.schema);
      const custom=t.validate;
      const validate=async value=>(!check||check(value))&&(!custom||await custom(value)===true);
      return {id:full,validate,execute:t.execute};
    });
    for(const entry of entries)this.agency.tools.register(entry);
    const manifest=Object.freeze({id,version,tools:Object.freeze(entries.map(t=>t.id))}); this.#plugins.set(id,manifest); return manifest;
  }
  list(){return [...this.#plugins.values()];}
}
// Transport-neutral MCP tool adapter. Caller supplies an initialized client.
// No process launch, network connection or remote schema trust is implicit.
export function mcpTool(client,{id,remoteName,validate}) {
  if (!name(id) || typeof remoteName !== 'string' || !remoteName.trim() || typeof validate !== 'function' || typeof client?.callTool !== 'function') throw new TypeError('Invalid MCP adapter');
  return Object.freeze({id,validate,execute:async input=>client.callTool({name:remoteName,arguments:input})});
}
