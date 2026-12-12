// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-defined versioned capability bundles; composition never grants authority.
import {definitions} from './definitions.js';
const idOK = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(x);
const refOK = x => typeof x === 'string' && /^[a-z][a-z0-9-]{0,79}@[1-9][0-9]{0,8}$/.test(x);
function list(value, validate) {
  if (!Array.isArray(value) || value.length > 100 || !Array.from(value).every(validate) || new Set(value).size !== value.length) throw new TypeError('Invalid capability list');
  return Object.freeze([...value]);
}
export class CapabilityRegistry {
  #agency;
  #entries = new Map();
  #save; #stored=new Map();
  constructor(agency,file) {
    this.#agency=agency;
    this.#save=definitions(file,'capability',row=>{
      this.#stored.set(row.ref,row);
      return row;
    });
  }
  register({id, version = 1, tools = [], requires = [], conflicts = []}) {
    if (!idOK(id) || !Number.isInteger(version) || version < 1 || version > 999999999) throw new TypeError('Invalid capability identity');
    const ref = `${id}@${version}`;
    if (this.#entries.has(ref)) throw new Error('Duplicate capability');
    const entry = Object.freeze({id, version, ref, tools: list(tools,idOK), requires: list(requires,refOK), conflicts: list(conflicts,idOK)});
    for (const tool of entry.tools) this.#agency.tools.get(tool);
    const stored=this.#stored.get(ref);
    if(stored&&JSON.stringify(stored)!==JSON.stringify(entry))throw Error('Stored capability mismatch');
    if(!stored)this.#save?.(entry);
    this.#entries.set(ref,entry);
    return entry;
  }
  compose(parentId, refs, {allowedTools = []} = {}) {
    const requested = list(refs,refOK);
    const ceiling = list(allowedTools,idOK);
    const parent = this.#agency.agents.get(parentId);
    const selected = new Map(), visiting = new Set();
    const visit = ref => {
      if (visiting.has(ref)) throw new Error('Capability dependency cycle');
      const entry = this.#entries.get(ref);
      if (!entry) throw new Error('Unknown capability dependency');
      if (selected.has(entry.id)) {
        if (selected.get(entry.id).ref !== ref) throw new Error('Capability version conflict');
        return;
      }
      if (selected.size + visiting.size >= 100) throw new Error('Capability composition limit');
      visiting.add(ref);
      for (const dependency of entry.requires) visit(dependency);
      visiting.delete(ref);
      if (selected.has(entry.id) && selected.get(entry.id).ref !== ref) throw new Error('Capability version conflict');
      selected.set(entry.id,entry);
    };
    for (const ref of requested) visit(ref);
    const tools = new Set();
    for (const entry of selected.values()) {
      if (entry.conflicts.some(id => selected.has(id))) throw new Error('Capability conflict');
      for (const tool of entry.tools) {
        if (!ceiling.includes(tool) || !(parent.tools ?? []).includes(tool)) throw new Error('Capability permission denied');
        this.#agency.tools.get(tool);
        tools.add(tool);
      }
    }
    return Object.freeze({parentId, capabilities: Object.freeze([...selected.values()].map(e=>e.ref)), tools: Object.freeze([...tools])});
  }
}
