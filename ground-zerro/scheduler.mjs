// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted-host, single-writer durable queue. Never automatically replay uncertain work.
import {mkdir,open,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {openTransactionJournal} from './transaction-journal.mjs';
import {scoreOrientation} from './capability-inheritance.mjs';
import {boundedRead,checkDirectories} from './bounded-storage.mjs';
export function validateQueue(data){
  if(data?.schema!==1||!Array.isArray(data.jobs)||data.jobs.length>256)throw Error('Invalid queue');
  const seen=new Map();
  for(const j of data.jobs){
    if(!j||typeof j.id!=='string'||! /^[\w-]{1,64}$/.test(j.id)||seen.has(j.id)||!j.input||!['strict','loose'].includes(j.input.context)||typeof j.input.a!=='string'||typeof j.input.b!=='string'||j.input.a.length>4096||j.input.b.length>4096||!Array.isArray(j.dependsOn)||new Set(j.dependsOn).size!==j.dependsOn.length||j.dependsOn.some(d=>!seen.has(d))||!Number.isInteger(j.maxAttempts)||j.maxAttempts<1||j.maxAttempts>3||!Number.isInteger(j.attempts)||j.attempts<0||j.attempts>j.maxAttempts||!['queued','running','completed','interrupted','cancelled'].includes(j.status)|| (j.status==='queued'&&j.attempts>=j.maxAttempts)||(['running','completed','interrupted'].includes(j.status)&&j.attempts===0)||(['running','completed','interrupted'].includes(j.status)&&j.dependsOn.some(d=>seen.get(d).status!=='completed')))throw Error('Invalid queue task');
    scoreOrientation({precision:0,recall:0},j.weights);seen.set(j.id,j);
  }
  return data.jobs;
}
export async function openScheduler({directory,governance}={}) {
  if(typeof directory!=='string'||!directory.trim()||typeof governance?.run!=='function') throw Error('Invalid scheduler configuration');
  await mkdir(directory,{recursive:true,mode:0o700});
  await checkDirectories(directory);
  const path=join(directory,'queue.json'), lock=path+'.lock';
  const handle=await open(lock,'wx',0o600);
  let jobs=[],busy=false,closed=false,journal;
  async function save(next){validateQueue({schema:1,jobs:next});const data=JSON.stringify({schema:1,jobs:next});if(Buffer.byteLength(data)>8*1024*1024)throw Error('Queue size limit');const tmp=path+'.'+randomUUID();try{await writeFile(tmp,data,{flag:'wx',mode:0o600});await rename(tmp,path);jobs=next;}finally{await unlink(tmp).catch(()=>{});}}
  const exclusive=async fn=>{if(closed||busy)throw Error('Scheduler unavailable');busy=true;try{return await fn();}finally{busy=false;}};
  try {try{jobs=validateQueue(JSON.parse(await boundedRead(path,8*1024*1024)));}catch(e){if(e.code!=='ENOENT')throw e;}journal=await openTransactionJournal(join(directory,'transactions'));
    const records=new Map(journal.list().map(r=>[r.id,r.state]));
    for(const j of jobs)if(j.operationId&&!records.has(j.operationId))throw Error('Missing operation record');
    if(jobs.some(j=>j.status==='running'))await save(jobs.map(j=>j.status==='running'?{...j,status:'interrupted'}:j));}catch(e){await journal?.close();await handle.close();await unlink(lock);throw e;}
  const update=async(id,patch)=>{await save(jobs.map(j=>j.id===id?{...j,...patch}:j));return structuredClone(jobs.find(j=>j.id===id));};
  return Object.freeze({
    list:()=>structuredClone(jobs),
    enqueue:({id,input,weights,dependsOn=[],maxAttempts=2}={})=>exclusive(async()=>{
      if(jobs.length>=256||typeof id!=='string'||! /^[\w-]{1,64}$/.test(id)||jobs.some(j=>j.id===id)||!input||!['strict','loose'].includes(input.context)||typeof input.a!=='string'||typeof input.b!=='string'||input.a.length>4096||input.b.length>4096||!Array.isArray(dependsOn)||new Set(dependsOn).size!==dependsOn.length||dependsOn.some(d=>!jobs.some(j=>j.id===d))||!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>3)throw Error('Invalid task');
      scoreOrientation({precision:0,recall:0},weights);const job={id,input:{a:input.a,b:input.b,context:input.context},weights:{precision:weights.precision,recall:weights.recall},dependsOn:[...dependsOn],maxAttempts,attempts:0,status:'queued'};await save([...jobs,job]);return structuredClone(job);
    }),
    step:(credentials,{agents,signal}={})=>exclusive(async()=>{
      if(signal?.aborted)return null;
      const job=jobs.find(j=>j.status==='queued'&&j.dependsOn.every(d=>jobs.find(k=>k.id===d)?.status==='completed'));if(!job)return null;
      const operationId=randomUUID();
      await journal.prepare(operationId);
      await update(job.id,{status:'running',attempts:job.attempts+1,operationId});
      await journal.start(operationId);
      let result;try{result=await governance.run(credentials,{agents,tasks:[{id:job.id,input:job.input,weights:job.weights}],rotors:1,maxExecutions:1,signal});}catch{await journal.interrupt(operationId);return update(job.id,{status:'interrupted'});}
      const completed=result?.status==='completed'&&result.workforce?.completed===1;
      if(completed)await journal.commit(operationId);else await journal.interrupt(operationId);
      return update(job.id,{status:completed?'completed':'interrupted',reportId:typeof result?.id==='string'?result.id:null});
    }),
    retry:(id,{acknowledgeUncertain=false}={})=>exclusive(async()=>{const j=jobs.find(j=>j.id===id);if(!j||j.status!=='interrupted'||j.attempts>=j.maxAttempts)throw Error('Retry denied');if(j.operationId){const state=journal.list().find(r=>r.id===j.operationId)?.state;if(state==='committed')throw Error('Operation already committed');if(state!=='prepared'&&!acknowledgeUncertain)throw Error('Uncertain operation requires explicit acknowledgment');}return update(id,{status:'queued',operationId:null});}),
    cancel:id=>exclusive(async()=>{const j=jobs.find(j=>j.id===id);if(!j||!['queued','interrupted'].includes(j.status))throw Error('Cancellation denied');return update(id,{status:'cancelled'});}),
    close:async()=>{if(busy)throw Error('Scheduler busy');if(!closed){closed=true;await journal.close();await handle.close();await unlink(lock);}}
  });
}
