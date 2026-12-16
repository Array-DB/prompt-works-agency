// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {parseDefinition} from './definition-yaml.js';
import { DatabaseSync } from 'node:sqlite';
const id = v => typeof v==='string' && /^[a-z][a-z0-9-]{0,63}$/.test(v);
const str = (v,n=16000) => typeof v==='string' && v.trim() && v.length<=n;
// Fixed, parameterized operations; never accept arbitrary SQL from a model.
export class DatabaseTools {
  #db; #collections;
  constructor(file,{collections=[]}={}) {
    if(!str(file,4096)||!Array.isArray(collections)||![...collections].every(id)) throw Error('Invalid database configuration');
    this.#collections=new Set(collections);this.#db=new DatabaseSync(file);
    try { this.#db.exec('CREATE TABLE IF NOT EXISTS agency_records_v1 (collection TEXT, key TEXT, value TEXT NOT NULL, PRIMARY KEY(collection,key))'); }
    catch (error) { this.#db.close(); throw error; }
  }
  #check(c,k){if(!this.#collections.has(c)||!str(k,256))throw Error('Database scope denied');}
  get(c,k){this.#check(c,k);const row=this.#db.prepare('SELECT value FROM agency_records_v1 WHERE collection=? AND key=?').get(c,k);return row?JSON.parse(row.value):null;}
  put(c,k,value,{confirm=false}={}){this.#check(c,k);if(confirm!==true)throw Error('Write approval required');const data=JSON.stringify(value);if(!str(data,32000))throw Error('Invalid record');this.#db.prepare('INSERT INTO agency_records_v1 VALUES (?,?,?) ON CONFLICT(collection,key) DO UPDATE SET value=excluded.value').run(c,k,data);}
  close(){this.#db.close();}
}
// Trusted adapter must independently enforce network restrictions, including redirects.
export class BrowserGateway {
  #adapter; #origins;
  constructor(adapter,{origins=[]}={}){if(typeof adapter?.readPage!=='function'||!Array.isArray(origins))throw Error('Browser adapter required');this.#adapter=adapter;this.#origins=new Set(origins.map(o=>{const u=new URL(o);if(u.protocol!=='https:'||u.origin!==o)throw Error('Invalid origin');return o;}));}
  async read(url,{signal}={}){const u=new URL(url);if(u.username||u.password||!this.#origins.has(u.origin))throw Error('Browser origin denied');signal?.throwIfAborted();const result=await this.#adapter.readPage(u.href,{signal,allowedOrigins:[...this.#origins]});signal?.throwIfAborted();if(!result||!this.#origins.has(new URL(result.url).origin)||typeof result.text!=='string')throw Error('Invalid browser result');return {url:result.url,text:result.text.slice(0,32000)};}
}
// Host supplies an initialized LSP JSON-RPC transport. Read-only requests only.
export class LanguageServerGateway {
  #request; #documents;
  constructor(request,{documents=[]}={}){if(typeof request!=='function'||!Array.isArray(documents)||!documents.every(u=>typeof u==='string'&&u.startsWith('file:///')))throw Error('Invalid LSP configuration');this.#request=request;this.#documents=new Set(documents);}
  async query(method,uri,position,{signal}={}){if(!['textDocument/hover','textDocument/definition','textDocument/references'].includes(method)||!this.#documents.has(uri)||!Number.isSafeInteger(position?.line)||position.line<0||!Number.isSafeInteger(position?.character)||position.character<0)throw Error('LSP request denied');signal?.throwIfAborted();const result=await this.#request(method,{textDocument:{uri},position:{line:position.line,character:position.character},...(method==='textDocument/references'?{context:{includeDeclaration:false}}:{})},{signal});signal?.throwIfAborted();return result;}
}
// Parse the full data syntax before enforcing the bounded stage contract.
export function parseWorkflowYAML(source){
  if(!str(source,64000))throw Error('Invalid workflow YAML');
  const stages=parseDefinition(source);
  const keys=new Set(['id','agent','objective','maxSteps','retries','dependsOn','when','approval']);
  if(!Array.isArray(stages)||stages.some(s=>!s||typeof s!=='object'||Array.isArray(s)||
    Object.keys(s).some(k=>!keys.has(k))))throw Error('Invalid workflow stage');
  if(!stages.length||stages.length>20)throw Error('Invalid stage count');const seen=new Set();for(const s of stages){if(!id(s.id)||seen.has(s.id)||!str(s.agent,128)||!str(s.objective)||!Number.isInteger(s.maxSteps)||s.maxSteps<1||s.maxSteps>100||!Number.isInteger(s.retries??0)||(s.retries??0)<0||(s.retries??0)>2||!Array.isArray(s.dependsOn??[])||(s.dependsOn??[]).some(d=>!seen.has(d))||!['success','always'].includes(s.when??'success')||(s.approval!==undefined&&typeof s.approval!=='boolean'))throw Error('Invalid workflow stage');seen.add(s.id);}return stages;
}
// Explicit host dispatch, bounded and non-recursive; no automatic event subscriptions.
export class WorkflowEvents {
  #engine; #routes=new Map(); #busy=false;
  constructor(engine){if(typeof engine?.run!=='function')throw Error('Workflow engine required');this.#engine=engine;}
  register(event,definition){if(!id(event)||this.#routes.has(event)||this.#routes.size>=100)throw Error('Invalid event registration');this.#routes.set(event,parseWorkflowYAML(definition));}
  async dispatch(event,{confirm=false,signal,maxSteps=40,maxDurationMs=30000,approve}={}){if(confirm!==true||!this.#routes.has(event)||this.#busy)throw Error('Event dispatch denied');this.#busy=true;try{return await this.#engine.run(structuredClone(this.#routes.get(event)),{signal,maxSteps,maxDurationMs,approve});}finally{this.#busy=false;}}
}
