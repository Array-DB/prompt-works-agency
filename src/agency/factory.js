// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-controlled, versioned agent blueprints and persistent instances.
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const validId = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(x);
const freeze = x => Object.freeze(x);
export class AgentFactory {
  #blueprints = new Map();
  #allowed;
  #agency;
  constructor(agency, { allowedTools = [] } = {}) {
    this.#agency = agency;
    this.#allowed = new Set(allowedTools);
  }
  register({ id, version = 1, instructions, tools = [] }) {
    if (!validId(id) || !Number.isSafeInteger(version) || version < 1 || typeof instructions !== 'string' || !instructions.trim() || instructions.length > 20000 || !Array.isArray(tools)) throw new TypeError('Invalid blueprint');
    if (tools.some(t => !validId(t) || !this.#allowed.has(t))) throw new Error('Blueprint tool permission denied');
    for (const t of tools) this.#agency.tools.get(t);
    const key = `${id}@${version}`;
    if (this.#blueprints.has(key)) throw new Error('Blueprint version already exists');
    const blueprint = freeze({ id, version, instructions, tools: freeze([...new Set(tools)]) });
    this.#blueprints.set(key, blueprint);
    return blueprint;
  }
  async saveBlueprints(store) { return store.save({ schema: 1, blueprints: this.list() }); }
  async restoreBlueprints(store, id) {
    const record = await store.load(id);
    if (record?.schema !== 1 || !Array.isArray(record.blueprints)) throw new Error("Invalid blueprint snapshot");
    // Stage validation before committing; current host permissions still apply.
    const staged = new AgentFactory(this.#agency, {allowedTools: [...this.#allowed]});
    for (const blueprint of this.list()) staged.register(blueprint);
    for (const blueprint of record.blueprints) staged.register(blueprint);
    this.#blueprints = staged.#blueprints;
    return this.list();
  }
  list() { return [...this.#blueprints.values()]; }
  create(id, version = 1) {
    const blueprint = this.#blueprints.get(`${id}@${version}`);
    if (!blueprint) throw new Error('Unknown blueprint');
    return this.#instantiate(`agent-${randomUUID()}`, blueprint);
  }
  #instantiate(id, blueprint) {
    return this.#agency.agents.register({ id, instructions: blueprint.instructions, tools: blueprint.tools, blueprint: blueprint.id, version: blueprint.version });
  }
  async save(id, directory) {
    const agent = this.#agency.agents.get(id);
    if (!/^agent-[a-f0-9-]{36}$/.test(id) || !agent.blueprint) throw new Error('Not a factory agent');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(join(directory, `${id}.json`), JSON.stringify({ id, blueprint: agent.blueprint, version: agent.version }), { flag: 'wx', mode: 0o600 });
  }
  async restore(id, directory) {
    if (typeof id !== 'string' || !/^agent-[a-f0-9-]{36}$/.test(id)) throw new Error('Invalid instance id');
    const record = JSON.parse(await readFile(join(directory, `${id}.json`), 'utf8'));
    if (record.id !== id || !validId(record.blueprint) || !Number.isSafeInteger(record.version)) throw new Error('Invalid instance record');
    const blueprint = this.#blueprints.get(`${record.blueprint}@${record.version}`);
    if (!blueprint) throw new Error('Unknown blueprint');
    return this.#instantiate(id, blueprint);
  }
}
