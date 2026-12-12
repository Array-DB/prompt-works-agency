// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Host-controlled, immutable JSON snapshots; no automatic execution on restore.
import { randomUUID } from 'node:crypto';
import { readdir, lstat, mkdir, writeFile, readFile, link, unlink } from 'node:fs/promises';
import { join } from 'node:path';
export class SnapshotStore {
  constructor(directory) { this.directory = directory; }
  async save(value) {return this.#publish(randomUUID(),value);}
  async saveWorkflow(report) {
    if(typeof report.id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(report.id))
      throw Error('Invalid workflow report ID');
    return this.#publish(report.id,report);
  }
  async #publish(id,value) {
    await mkdir(this.directory, {recursive:true, mode:0o700});
    const path = join(this.directory, `${id}.json`);
    const temp = `${path}.${randomUUID()}.tmp`;
    await writeFile(temp, JSON.stringify(value,null,2), {flag:'wx',mode:0o600});
    try { await link(temp,path); } finally { await unlink(temp); }
    return id;
  }
  async workflowSummaries() {
    let names;
    try { names=await readdir(this.directory); }
    catch(error){ if(error.code==='ENOENT')return []; throw error; }
    const files=[];
    for(const name of names){
      if(!/^[a-f0-9-]{36}\.json$/.test(name))continue;
      const stat=await lstat(join(this.directory,name));
      if(stat.isFile() && stat.size<=16777216)files.push({name,time:stat.mtimeMs});
    }
    const summaries=[];
    for(const {name} of files.sort((a,b)=>b.time-a.time).slice(0,100)){
      const {id,status,schema}=await this.load(name.slice(0,-5));
      if(schema!==1 || typeof id!=='string'|| !/^[a-f0-9-]{36}$/.test(id) ||
         !['completed','failed','cancelled','exhausted'].includes(status))throw Error('Invalid workflow report');
      summaries.push({id,status});
    }
    return summaries;
  }
  async load(id) {
    if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new TypeError('Invalid snapshot id');
    return JSON.parse(await readFile(join(this.directory,`${id}.json`),'utf8'));
  }
}
