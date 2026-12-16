import {acquireProcessLock} from './process-lock.mjs';
// Single worker, explicit digest-bound authorization, read-only Codex execution.
import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {readJournal} from './journal-intake.mjs';
export async function openJournalWorker({vault,directory,execute}) {
  await mkdir(directory,{recursive:true,mode:0o700});
  const file=join(directory,'missions.json'), lock=file+'.lock';
  const handle=await acquireProcessLock(lock);
  let jobs=[],busy=false;
  async function save(){const tmp=file+'.'+randomUUID();try{await writeFile(tmp,JSON.stringify(jobs,null,2),{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}}
  try {try{jobs=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}if(!Array.isArray(jobs))throw Error('Invalid mission store');for(const j of jobs)if(j.status==='running'){j.status='interrupted';j.error='Previous execution interrupted; inspect workspace before retrying.';}await save();}catch(e){await handle.close();await unlink(lock);throw e;}
  async function exclusive(fn){if(busy)throw Error('Worker busy');busy=true;try{return await fn();}finally{busy=false;}}
  return {
    list:()=>structuredClone(jobs),
    approve:(id,digest,{workspaceAuthorized=false}={})=>exclusive(async()=>{const {entries}=await readJournal(vault);const e=entries.find(x=>x.id===id&&x.digest===digest&&x.status==='candidate');if(!e||entries.filter(x=>x.id===id).length!==1)throw Error('Entry changed or ambiguous');if(jobs.some(j=>j.id===id&&j.digest===digest))throw Error('Already submitted');jobs.push({...e,workspaceAuthorized:workspaceAuthorized===true,status:'queued',approvedAt:new Date().toISOString()});await save();}),
    retryEngineering:(id,digest)=>exclusive(async()=>{const {entries}=await readJournal(vault);if(entries.filter(e=>e.id===id).length!==1||!entries.some(e=>e.id===id&&e.digest===digest&&e.status==='candidate'))throw Error('Entry changed or ambiguous');const j=jobs.find(j=>j.id===id&&j.digest===digest);if(!j||j.status!=='report-ready'||j.workspaceAuthorized||j.report?.mode!=='read-only')throw Error('Only completed read-only missions can be retried here');j.previousAttempts??=[];j.previousAttempts.push({report:j.report,events:j.events,approvedAt:j.approvedAt});delete j.report;delete j.error;j.events=[];j.workspaceAuthorized=true;j.approvedAt=new Date().toISOString();j.attempt=(j.attempt||1)+1;j.status='queued';await save();}),
    retryValidation:(id,digest)=>exclusive(async()=>{const {entries}=await readJournal(vault);if(entries.filter(e=>e.id===id).length!==1||!entries.some(e=>e.id===id&&e.digest===digest&&e.status==='candidate'))throw Error('Entry changed or ambiguous');const j=jobs.find(j=>j.id===id&&j.digest===digest);if(!j||j.status!=='blocked'||!j.workspaceAuthorized||!j.report?.workspace)throw Error('No blocked engineering workspace');j.previousAttempts??=[];j.previousAttempts.push({report:j.report,events:j.events,approvedAt:j.approvedAt});j.validationOnly=true;j.attempt=(j.attempt||1)+1;j.status='queued';delete j.error;await save();}),
    step:()=>exclusive(async()=>{const j=jobs.find(x=>x.status==='queued');if(!j)return false;const {entries}=await readJournal(vault);if(!entries.some(e=>e.id===j.id&&e.digest===j.digest&&e.status==='candidate')||entries.filter(e=>e.id===j.id).length!==1){j.status='blocked';await save();return true;}j.status='running';await save();try{j.report=await execute(j,async event=>{j.events??=[];j.events.push({...event,at:new Date().toISOString()});if(j.events.length>300)j.events.splice(0,j.events.length-300);await save();});j.status=(j.workspaceAuthorized&&j.report?.engineering?.validation!=='passed')?'blocked':'report-ready';}catch(e){j.status='blocked';j.error=String(e.message).slice(0,2000);}await save();return true;}),
    close:async()=>{if(busy)throw Error('Worker busy');await handle.close();await unlink(lock);}
  };
}
