import {join,resolve} from 'node:path';
import {readJournal,JOURNAL} from './journal-intake.mjs';
import {openProjectRegistry} from './project-registry.mjs';
// Only direct user commands are actionable; model output and history never authorize writes.
export function missionTitle(message){
 if(typeof message!=='string'||message.length>16000)return null;
 const s=message.trim();
 if(/^# MISSION DIRECTIVE\b/i.test(s)){const m=s.match(/^\*\*Project:\*\*\s*([^\r\n]+)/im);return m?.[1].trim()||null;}
 const m=s.match(/^(?:Agent G0[, :]\s*|G0[, :]\s*)?(?:please\s+)?(?:execute an actual framework action now\.\s*)?(?:create(?: and register)?|register)\s+(?:(?:a|the)\s+)?(?:new\s+)?(?:project(?: and (?:engineering )?mission)?|mission)\s+(?:(?:called|named)\s+)?(?:["“]([^"”\r\n]+)["”]|([^\r\n,.!?]+))/i);
 if(m)return (m[1]||m[2]).trim();
 const named=s.match(/^(?:Agent G0[, :]\s*|G0[, :]\s*)?(?:please\s+)?create the ([^\r\n,.!?]{1,180}) project(?:[, .!?]|$)/i);
 return named?.[1].trim()||null;
}
export function createChatMission(config,compose,control){let busy=false;return async message=>{
 const title=missionTitle(message);if(!title)return null;
 if(busy)throw Error('Mission intake busy');busy=true;
 try{
  if(title.length>180)throw Error('Use a project title of at most 180 characters');
  const snapshot=await readJournal(config.vault);
  // Reuse an identical request on retry, including after a partial failure.
  const normalized=message.trim().replace(/[\r\n]+/g,' ').replace(/[\u0000-\u001f]/g,' ');
  let entry=snapshot.entries.find(e=>e.status==='candidate'&&e.title.startsWith(title+' — ')&&e.original.includes('\n- '+normalized+'\n'));
  if(!entry){const created=await compose({title,objective:message,deliverables:'Deliver the requested artifacts and evidence.',constraints:'Existing framework authorization applies; no privileged operations or unapproved merges.',acceptance:'Verify actual outputs and report blockers.'});entry=(await readJournal(config.vault)).entries.find(e=>e.title===title+' — '+created.id&&e.status==='candidate');}
  if(!entry)throw Error('Journal write could not be verified');
  const path=join(resolve(config.vault),JOURNAL);
  let stateWorkspace=false;let registration='not verified',queue='candidate — approval required',warning='';
  try{const registry=await openProjectRegistry(config.registry);try{await registry.ingest((await readJournal(config.vault)).original);registration=registry.list().some(r=>r.id===entry.id&&r.revisions.at(-1).digest===entry.digest)?'registered':'not verified';}finally{await registry.close();}}catch(e){warning+=' Registry: '+e.message;}
  try{const state=await control.status();stateWorkspace=state.workspaceEnabled===true;const job=state.jobs.find(j=>j.id===entry.id&&j.digest===entry.digest);queue=job?.status||queue;}catch(e){warning+=' Worker: '+e.message;}
  return {answer:`Boss, mission brief saved in Obsidian.\nProject / mission ID: ${entry.id}\nJournal: ${path}\nRegistry: ${registration}\nQueue: ${queue}\nSpecialists: assigned by the Codex planner after approval.\nExecution provider: configured Codex worker (authentication not checked).\nReview the exact brief and authorize execution using the action below. ${warning}`,model:'framework',mission:{id:entry.id,digest:entry.digest,path,registration,queue,workspaceEnabled:stateWorkspace}};
 }finally{busy=false;}
};}
