// Read-only operational summaries; never expose task inputs, tokens or raw journals.
import {readdir} from 'node:fs/promises';
import {boundedRead as read,checkDirectories} from './bounded-storage.mjs';
import {join} from 'node:path';
import {evaluateHistory} from './evaluation.mjs';
const id=v=>typeof v==='string'&&/^[\w@.-]{1,128}$/.test(v)?v:null;
const status=v=>['queued','running','completed','interrupted','cancelled','failed','partial','stopped','allowed','denied','revoked'].includes(v)?v:null;
const json=async(p,n)=>JSON.parse(await read(p,n));
async function entries(p){return checkDirectories(p).then(()=>readdir(p,{withFileTypes:true})).catch(e=>{if(e.code==='ENOENT')return [];throw e;});}
export async function operationsReports(root='ground-zerro-data'){
 const errors=[];const capture=async(name,fn)=>{try{return await fn();}catch(e){if(e.code==='ENOENT')return null;errors.push(name+' unavailable');return null;}};
 const governance=join(root,'governance'), execution=join(governance,'execution');
 const queue=await capture('Queue',async()=>{const q=await json(join(root,'scheduler','queue.json'),8*1024*1024);if(q.schema!==1||!Array.isArray(q.jobs)||q.jobs.length>256)throw Error('Invalid queue');return q.jobs.map(j=>({id:id(j.id),status:status(j.status),attempts:Number.isInteger(j.attempts)?j.attempts:null,dependsOn:Array.isArray(j.dependsOn)?j.dependsOn.slice(0,256).map(id):[],reportId:id(j.reportId),operationId:id(j.operationId)}));});
 const workforce=await capture('Workforce',async()=>{const out=[];for(const base of [root,execution]){const dir=join(base,'integration');for(const e of (await entries(dir)).filter(e=>e.isFile()&&/^[a-f0-9-]{36}\.json$/.test(e.name)).sort((a,b)=>a.name.localeCompare(b.name)).slice(0,20)){const r=await json(join(dir,e.name),2*1024*1024);out.push({id:id(r.id),status:status(r.status),scope:base===root?'local':'governed',attempted:Number.isInteger(r.workforce?.attempted)?r.workforce.attempted:null,completed:Number.isInteger(r.workforce?.completed)?r.workforce.completed:null});}}return out;});
 const experience=await capture('Experience',async()=>{const out=[];for(const base of [root,execution]){const dir=join(base,'agents');for(const e of (await entries(dir)).filter(e=>e.isDirectory()&&/^[\w-]{1,64}$/.test(e.name)).slice(0,16)){const j=await json(join(dir,e.name,'experience.json'),16*1024*1024);if(j.schema!==1)throw Error('Invalid journal');const v=evaluateHistory(j.events);out.push({agent:e.name,scope:base===root?'local':'governed',overall:v.overall,unlabeled:v.unlabeled,independent:false});}}return out;});
 const audit=await capture('Governance',async()=>{const raw=await read(join(governance,'governance.jsonl'),2*1024*1024);return raw.trim().split('\n').filter(Boolean).slice(-100).map(line=>{const a=JSON.parse(line);return {id:id(a.id),requestId:id(a.requestId),action:['integration:run','capability:review','credential:revoke'].includes(a.action)?a.action:null,decision:status(a.decision)};});});
 const transactions=await capture('Transactions',async()=>{const records=await json(join(root,'scheduler','transactions','transactions.json'),1024*1024);if(!Array.isArray(records)||records.length>1000||records.some(r=>!r||!id(r.id)||!['prepared','running','uncertain','committed'].includes(r.state))||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid transactions');return records.map(r=>({id:r.id,state:r.state}));});
 return {queue,workforce,experience,audit,transactions,errors,readOnly:true,automaticPromotion:false};
}
