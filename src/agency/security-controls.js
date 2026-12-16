// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted host controls. Secrets must never be exposed as model tools.
import { ProjectReader } from './security-observability.js';
const identifier = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(s);
export class SecretBroker {
  #secrets = new Map(); #grants = new Map();
  set(name,value){if(!identifier(name)||typeof value!=='string'||!value||value.length>65536)throw new TypeError('Invalid secret');this.#secrets.set(name,value);}
  grant(service,name){if(!identifier(service)||!this.#secrets.has(name))throw new Error('Invalid grant');if(!this.#grants.has(service))this.#grants.set(service,new Set());this.#grants.get(service).add(name);}
  revoke(service,name){this.#grants.get(service)?.delete(name);}
  async use(service,name,consumer){if(typeof consumer!=='function'||!this.#grants.get(service)?.has(name)||!this.#secrets.has(name))throw new Error('Secret access denied');return consumer(this.#secrets.get(name));}
  delete(name){if(!identifier(name))throw new TypeError('Invalid secret name');for(const grants of this.#grants.values())grants.delete(name);return this.#secrets.delete(name);}
  clear(){this.#grants.clear();this.#secrets.clear();}
}
// Exact relative path grants; underlying reader requires a trusted static tree.
export class ScopedWorkspace {
  #reader; #paths;
  constructor(root,{paths=[],maxBytes}={}){if(!Array.isArray(paths)||!Array.from(paths).every(p=>typeof p==='string'&&p.length>0&&p.split('/').every(s=>s&&s!=='.'&&s!=='..')&&!p.includes('\\')&&!p.includes('\0')))throw new TypeError('Invalid workspace grants');this.#paths=new Set(paths);this.#reader=new ProjectReader(root,{maxBytes});}
  async read(path){if(!this.#paths.has(path))throw new Error('Workspace grant denied');return this.#reader.read(path);}
}
