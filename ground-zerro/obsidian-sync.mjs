// Batch 44: immutable generated snapshots. Never overwrite an existing note.
import {mkdir,open,link,unlink} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {checkDirectories,boundedRead} from './bounded-storage.mjs';
import {readJournal} from './journal-intake.mjs';
import {planAssemblyLine} from './assembly-line.mjs';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
import {assessCapabilityGaps} from './capability-assessment.mjs';
const LIMIT=2*1024*1024;
const hash=s=>createHash('sha256').update(s).digest('hex');
async function directory(path){await mkdir(path,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});await checkDirectories(path);}
// Publish a complete file using a no-replace hard link. Existing edits are conflicts.
async function publish(path,text){
 if(Buffer.byteLength(text)>LIMIT)throw Error('Snapshot size limit');
 const tmp=path+'.'+randomUUID()+'.tmp';
 const f=await open(tmp,'wx',0o600);
 try{try{await f.writeFile(text);await f.sync();}finally{await f.close();}
  try{await link(tmp,path);return 'created';}catch(e){if(e.code!=='EEXIST')throw e;}
  return await boundedRead(path,LIMIT)===text?'unchanged':'conflict';
 }finally{await unlink(tmp);}
}
export async function syncObsidian(vault,registry,continuity){
 const root=resolve(vault);await checkDirectories(root);
 const source=await readJournal(root), projects=registry.list(), rows=continuity.list();
 const profiles=defaultAgentProfiles(),catalog=createAgentCatalog(profiles);
 const results=[], output=join(root,'Ground Zerro Generated');
 await directory(output);
 for(const project of projects){
  const id=project.id,revision=project.revisions.at(-1);
  if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid project identity');
  const entries=source.entries.filter(e=>e.id===id);
  if(!entries.length||entries.some(e=>e.status==='conflict'||e.digest!==revision.digest)){results.push({id,status:'source-missing-or-stale'});continue;}
  const plan=planAssemblyLine(project,catalog), row=rows.find(r=>r.plan.projectId===id);
  const progress=row?.plan.planDigest===plan.planDigest?{state:row.state,notBefore:row.notBefore,checkpoints:row.checkpoints}:null;
  const payload={projectId:id,revision:revision.number,revisionDigest:revision.digest,plan,assessment:assessCapabilityGaps(project,profiles),progress,continuityStatus:progress?'current':row?'stale':'missing',authorized:false};
  const json=JSON.stringify(payload,null,2), digest=hash(json);
  // JSON is fenced with a delimiter longer than any backtick run in the data.
  let fenceLength=3;for(const m of json.matchAll(/`+/g))fenceLength=Math.max(fenceLength,m[0].length+1);const fence='`'.repeat(fenceLength);
  const text=`# Generated project snapshot\n\nSource: [[Prompt Works Journals]]\n\nPlanning records only; no execution authorization.\n\n${fence}json\n${json}\n${fence}\n`;
  if((await readJournal(root)).digest!==source.digest)throw Error('Source changed during synchronization; rerun');
  const dir=join(output,id);await directory(dir);
  const name=`revision-${revision.number}-${digest}.md`;
  results.push({id,status:await publish(join(dir,name),text),note:`Ground Zerro Generated/${id}/${name}`,continuityStatus:payload.continuityStatus});
 }
 return {results,authorized:false};
}
