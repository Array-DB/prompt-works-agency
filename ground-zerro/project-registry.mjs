// Local project intake registry. Journal text is untrusted data, never authority.
import {mkdir,open,rename,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {boundedRead,checkDirectories} from './bounded-storage.mjs';
import {parseJournal} from './journal-intake.mjs';
const LIMIT=16*1024*1024;
const hash=s=>createHash('sha256').update(s).digest('hex');
export function interpretProject(entry){
  const lines=entry.original.split(/\r?\n/).filter(s=>s.trim()&&!/^#{1,6}\s/.test(s));
  const categories=[['research',/\bresearch\b/i],['game',/\bgame\b/i],['music',/\b(music|audio)\b/i],['film',/\b(movie|film)\b/i],['desktop',/\b(desktop|manjaro)\b/i],['web',/\bweb\b/i],['ai',/\b(ai|agent)\b/i]];
  return {category:categories.find(([,re])=>re.test(entry.title+' '+entry.original))?.[0]??'unclassified',objective:lines[0]??null,requirements:lines.filter(s=>/^\s*[-*]\s+/.test(s)||/\b(must|should|shall)\b/i.test(s)),childObjectives:[],ambiguities:['Confirm scope, constraints and acceptance criteria'],assumptions:[],acceptanceCriteria:[],resources:[],requiredCapabilities:[],status:'needs-review',authorized:false};
}
function validate(records){
 if(!Array.isArray(records)||records.length>256||new Set(records.map(r=>r?.id)).size!==records.length)throw Error('Invalid registry');
 for(const r of records){if(!r||!Array.isArray(r.revisions)||!r.revisions.length||r.revisions.length>100)throw Error('Invalid revisions');
  for(const [i,v] of r.revisions.entries()){if(!v||typeof v.original!=='string'||typeof v.title!=='string'||v.number!==i+1||hash(v.original)!==v.digest||v.authorized!==false||![hash(v.title.trim().normalize('NFC').toLowerCase()).slice(0,32),...(v.title==='Untitled project'?[hash('untitled').slice(0,32)]:[])].includes(r.id))throw Error('Invalid revision');}
  if(r.authorized!==false||r.status!=='needs-review')throw Error('Invalid project state');
 }
}
export async function openProjectRegistry(directory){
 const root=resolve(directory);await mkdir(root,{recursive:true,mode:0o700});await checkDirectories(root);
 const path=join(root,'projects.json'),lock=path+'.lock',handle=await open(lock,'wx',0o600);let records=[],busy=false,closed=false;
 try{try{records=JSON.parse(await boundedRead(path,LIMIT));}catch(e){if(e.code!=='ENOENT')throw e;}validate(records);}catch(e){await handle.close();await unlink(lock);throw e;}
 async function ingest(original){if(busy||closed)throw Error('Registry unavailable');busy=true;try{
  const entries=parseJournal(original),next=structuredClone(records),results=[];
  const conflicts=new Set(entries.filter(e=>e.status==='conflict').map(e=>e.id));
  for(const e of entries){if(conflicts.has(e.id)||e.status==='duplicate'){results.push({id:e.id,status:conflicts.has(e.id)?'conflict':'duplicate'});continue;}
   let r=next.find(r=>r.id===e.id);if(r?.revisions.at(-1).digest===e.digest){results.push({id:e.id,status:'unchanged'});continue;}
   const status=r?'modified':'new';if(!r){r={id:e.id,status:'needs-review',authorized:false,revisions:[]};next.push(r);}
   r.revisions.push({number:r.revisions.length+1,title:e.title,original:e.original,digest:e.digest,authorized:false});results.push({id:e.id,status});
  }
  validate(next);const data=JSON.stringify(next);if(Buffer.byteLength(data)>LIMIT)throw Error('Registry size limit');
  if(results.some(r=>r.status==='new'||r.status==='modified')){const tmp=path+'.'+randomUUID();try{const f=await open(tmp,'wx',0o600);try{await f.writeFile(data);await f.sync();}finally{await f.close();}await rename(tmp,path);records=next;}finally{await unlink(tmp).catch(()=>{});}}
  return results;
 }finally{busy=false;}}
 return Object.freeze({ingest,list:()=>structuredClone(records).map(r=>({...r,interpretation:interpretProject(r.revisions.at(-1))})),close:async()=>{if(busy)throw Error('Registry busy');if(!closed){closed=true;await handle.close();await unlink(lock);}}});
}
