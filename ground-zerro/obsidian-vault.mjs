// Batch 80: local, opt-in Obsidian starter vault. No plugins or agent execution.
// Existing notes are never overwritten. The caller deliberately chooses paths.
import {mkdir,lstat,readdir,readFile,open,link,unlink} from 'node:fs/promises';
import {resolve,dirname,join,relative,isAbsolute,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
import {checkDirectories} from './bounded-storage.mjs';
import {JOURNAL,readJournal} from './journal-intake.mjs';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {syncObsidian} from './obsidian-sync.mjs';

export const STARTER_FILES=Object.freeze([
 JOURNAL,'Home.md','Templates/Project Entry.md','Templates/Daily Review.md',
 'Reviews/Review Log.md','.obsidian/snippets/promptworks-journal.css'
]);
const starterRoot=new URL('../examples/obsidian-vault/',import.meta.url);

async function existing(path){
 try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}
}
// Do not create descendants through a known symlink. This is a trusted-local
// filesystem check, not a race-proof sandbox against concurrent replacement.
async function ensureDirectory(path){
 const root=resolve(path),parent=dirname(root);
 if(parent!==root)await ensureDirectory(parent);
 const current=await existing(root);
 if(!current){
  await mkdir(root,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 }
 await checkDirectories(root);
}
async function publishStarter(path,bytes){
 const current=await existing(path);
 if(current){
  if(!current.isFile()||current.isSymbolicLink())throw Error('Unsafe existing starter path');
  return 'preserved';
 }
 const temp=path+'.'+randomUUID()+'.tmp';
 const f=await open(temp,'wx',0o600);
 try{
  try{await f.writeFile(bytes);await f.sync();}finally{await f.close();}
  try{await link(temp,path);return 'created';}
  catch(e){
   if(e.code!=='EEXIST')throw e;
   const now=await lstat(path);
   if(!now.isFile()||now.isSymbolicLink())throw Error('Unsafe existing starter path');
   return 'preserved';
  }
 }finally{await unlink(temp);}
}

function inside(a,b){
 const rel=relative(a,b);
 return rel===''||(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep));
}
function requireSeparate(paths){
 for(let i=0;i<paths.length;i++)for(let j=i+1;j<paths.length;j++){
  if(inside(paths[i],paths[j])||inside(paths[j],paths[i]))throw Error('Vault, registry and continuity directories must be separate, non-nested paths');
 }
}

export async function initializeObsidianVault(vault){
 if(typeof vault!=='string'||!vault.trim())throw Error('A vault path is required');
 const root=resolve(vault);
 // Load all bundled files before touching the destination.
 const assets=await Promise.all(STARTER_FILES.map(async file=>[file,await readFile(new URL(file,starterRoot))]));
 await ensureDirectory(root);
 const sourcePath=join(root,JOURNAL),source=await existing(sourcePath);
 if(!source){
  // Never inject starter projects into an unrelated existing vault.
  if((await readdir(root)).length)throw Error('Existing non-empty vault has no Prompt Works Journals.md; choose an empty folder or create the source note deliberately');
 }else{
  // Reject symlink, invalid UTF-8, oversized or non-regular existing source.
  await readJournal(root);
 }
 const files=[];
 for(const [file,bytes] of assets){
  const path=join(root,file);
  await ensureDirectory(dirname(path));
  files.push({file,status:await publishStarter(path,bytes)});
 }
 return {vault:root,files,authorized:false};
}

// Deliberate local command: create/preserve the starter, register the current
// source note once, and optionally publish existing immutable snapshot format.
export async function setupObsidianJournal({vault,registry,continuity,snapshots=false}={}){
 if([vault,registry,continuity].some(p=>typeof p!=='string'||!p.trim()))throw Error('Vault, registry and continuity paths are required');
 if(typeof snapshots!=='boolean')throw Error('Invalid snapshot option');
 const [v,r,c]=[vault,registry,continuity].map(p=>resolve(p));
 requireSeparate([v,r,c]);
 // Check data directory ancestry before importing any source or writing registry data.
 await ensureDirectory(r);await ensureDirectory(c);
 const initialized=await initializeObsidianVault(v);
 const source=await readJournal(v);
 const projectRegistry=await openProjectRegistry(r);
 let continuityRegistry;
 try{
  continuityRegistry=await openProjectContinuity(c);
  const changes=await projectRegistry.ingest(source.original);
  const projects=projectRegistry.list().length;
  const generated=snapshots?await syncObsidian(v,projectRegistry,continuityRegistry):null;
  return {...initialized,registry:r,continuity:c,projects,changes,snapshots:generated?.results??null,authorized:false};
 }finally{try{await continuityRegistry?.close();}finally{await projectRegistry.close();}}
}
