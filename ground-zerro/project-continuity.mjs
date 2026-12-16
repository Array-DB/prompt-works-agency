// Batch 42: persistent human planning checkpoints, never execution authority.
import {mkdir,open,rename,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {boundedRead,checkDirectories} from './bounded-storage.mjs';
import {planAssemblyLine} from './assembly-line.mjs';
const LIMIT=16*1024*1024;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function validate(rows){
 if(!Array.isArray(rows)||rows.length>256||new Set(rows.map(r=>r.plan?.projectId)).size!==rows.length)throw Error('Invalid continuity registry');
 for(const r of rows){
  const {planDigest,...body}=r.plan;
  if(hash(body)!==planDigest||body.authorized!==false||body.executionReady!==false||!Array.isArray(body.tasks)||body.tasks.length>64||!['active','paused'].includes(r.state)||!Array.isArray(r.checkpoints)||!Number.isSafeInteger(r.notBefore)||r.notBefore<0)throw Error('Invalid continuity record');
  const seen=new Set();for(const t of body.tasks){if(typeof t.id!=='string'||seen.has(t.id)||t.authorized!==false||!Array.isArray(t.dependsOn)||!t.dependsOn.every(d=>seen.has(d)))throw Error('Invalid task graph');seen.add(t.id);}
  const done=new Set();for(const c of r.checkpoints){const t=body.tasks.find(t=>t.id===c.taskId);if(!t||!t.specialistId||done.has(c.taskId)||!t.dependsOn.every(d=>done.has(d))||typeof c.note!=='string'||!c.note.trim()||c.note.length>4096||!Number.isSafeInteger(c.at)||c.at<0)throw Error('Invalid checkpoint');done.add(c.taskId);}
 }
}
export async function openProjectContinuity(directory){
 const root=resolve(directory);await mkdir(root,{recursive:true,mode:0o700});await checkDirectories(root);
 const path=join(root,'continuity.json'),lock=path+'.lock',handle=await open(lock,'wx',0o600);let rows=[],busy=false,closed=false;
 try{try{rows=JSON.parse(await boundedRead(path,LIMIT));}catch(e){if(e.code!=='ENOENT')throw e;}validate(rows);}catch(e){await handle.close();await unlink(lock);throw e;}
 function available(){if(closed||busy)throw Error('Continuity unavailable');}
 async function change(fn){available();busy=true;try{const next=structuredClone(rows);const result=fn(next);validate(next);const data=JSON.stringify(next);if(Buffer.byteLength(data)>LIMIT)throw Error('Continuity size limit');const tmp=path+'.'+randomUUID();try{const f=await open(tmp,'wx',0o600);try{await f.writeFile(data);await f.sync();}finally{await f.close();}await rename(tmp,path);rows=next;}finally{await unlink(tmp).catch(()=>{});}return structuredClone(result);}finally{busy=false;}}
 function current(next,project,catalog,options){const plan=planAssemblyLine(project,catalog,options);const r=next.find(r=>r.plan.projectId===plan.projectId);if(!r||r.plan.planDigest!==plan.planDigest)throw Error('Missing or stale roadmap');return r;}
 return Object.freeze({
  list(){available();return structuredClone(rows);},
  register(project,catalog,options={}){return change(next=>{const plan=planAssemblyLine(project,catalog,options);const existing=next.find(r=>r.plan.projectId===plan.projectId);if(existing){if(existing.plan.planDigest!==plan.planDigest)throw Error('Roadmap changed; explicit migration required');return existing;}const r={plan,state:'paused',notBefore:0,checkpoints:[]};next.push(r);return r;});},
  schedule(project,catalog,notBefore,options={}){return change(next=>{const r=current(next,project,catalog,options);r.notBefore=notBefore;return r;});},
  pause(project,catalog,options={}){return change(next=>{const r=current(next,project,catalog,options);r.state='paused';return r;});},
  resume(project,catalog,options={}){return change(next=>{const r=current(next,project,catalog,options);r.state='active';return r;});},
  ready(project,catalog,options={}){available();const r=current(rows,project,catalog,options);const done=new Set(r.checkpoints.map(c=>c.taskId));return structuredClone(r.state==='active'&&Date.now()>=r.notBefore?r.plan.tasks.filter(t=>t.specialistId&&!done.has(t.id)&&t.dependsOn.every(d=>done.has(d))):[]);},
  checkpoint(project,catalog,taskId,note,options={}){return change(next=>{const r=current(next,project,catalog,options);const done=new Set(r.checkpoints.map(c=>c.taskId));const t=r.plan.tasks.find(t=>t.id===taskId);if(r.state!=='active'||Date.now()<r.notBefore||!t?.specialistId||done.has(taskId)||!t.dependsOn.every(d=>done.has(d)))throw Error('Planning task not ready');r.checkpoints.push({taskId,note,at:Date.now()});return r;});},
  async close(){if(busy)throw Error('Continuity busy');if(!closed){closed=true;await handle.close();await unlink(lock);}}
 });
}
