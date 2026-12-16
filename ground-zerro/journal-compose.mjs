import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {readJournal,JOURNAL} from './journal-intake.mjs';
export const fields=['title','objective','deliverables','constraints','acceptance'];
export function composeEntry(input,id=randomUUID()){
 const clean={};for(const key of fields){const value=input?.[key];if(typeof value!=='string'||!value.trim()||value.length>(key==='objective'?16000:4000))throw Error('Invalid '+key);clean[key]=value.trim().replace(/[\r\n]+/g,' ').replace(/[\u0000-\u001f]/g,' ');}
 return {id,markdown:`\n\n## ${clean.title} — ${id}\n\n> Status: candidate (execution not authorized)\n\n### Objectives\n- ${clean.objective}\n\n### Deliverables\n- ${clean.deliverables}\n\n### Constraints\n- ${clean.constraints}\n\n### Acceptance evidence\n- ${clean.acceptance}\n`};
}
export function createJournalComposer(config){let busy=false;return async input=>{if(busy)throw Error('Busy');busy=true;try{const entry=composeEntry(input);const snapshot=await readJournal(config.vault);const file=await open(join(config.vault,JOURNAL),constants.O_WRONLY|constants.O_APPEND|constants.O_NOFOLLOW|constants.O_NONBLOCK);try{const stat=await file.stat();if(!stat.isFile()||stat.size!==Buffer.byteLength(snapshot.original)||stat.size+Buffer.byteLength(entry.markdown)>1024*1024)throw Error('Journal changed or full');const append=snapshot.original.endsWith("\n")?entry.markdown.slice(2):entry.markdown;await file.writeFile(append);await file.sync();}finally{await file.close();}return entry;}finally{busy=false;}};}
