// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local journal I/O, cooperative writer lock and reversible retention.
import fs from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';

const dir=join(homedir(),'.promptworks-legacy');
const journal=join(dir,'journal.md');
export function regular(file){
  const st=fs.lstatSync(file,{throwIfNoEntry:false});
  if(st&&(!st.isFile()||st.nlink!==1))throw Error('Unsafe journal file');
  return st;
}
export function checkDirectory(){
  if(!fs.lstatSync(dir).isDirectory())throw Error('Unsafe journal directory');
}
export function locked(fn){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  checkDirectory();
  const lock=join(dir,'journal.lock');
  fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600});
  try{return fn();}finally{fs.unlinkSync(lock);}
}
export function replace(file,data){
  const temp=join(dir,randomUUID()+'.tmp');
  fs.writeFileSync(temp,data,{flag:'wx',flush:true,mode:0o600});
  try{regular(file);fs.renameSync(temp,file);}
  finally{fs.rmSync(temp,{force:true});}
}
// Match only complete generated entries. Leave edited or promoted text alone.
const block=/^## \d{4}-\d\d-\d\d \d\d:\d\d \(auto\)\n_from session [\w.-]+ — \d+ turns_\n\n(?:- (?:topics: |files: |commands: |\(no extractable activity\))[^\n]*\n){1,3}\n_ops-log this entry to promote it past the auto tag\._\n\n---(?:\n|$)/gm;
export function retainJournal(keep,confirm){
  if(!Number.isSafeInteger(keep)||keep<0)throw Error('Expected nonnegative keep count');
  return locked(()=>{
    const st=regular(journal);
    if(!st||st.size>16777216)throw Error('Missing or oversized journal');
    const before=fs.readFileSync(journal);
    const text=before.toString();
    if(!Buffer.from(text).equals(before))throw Error('Invalid journal encoding');
    const matches=[...text.matchAll(block)];
    const count=Math.max(0,matches.length-keep);
    const token=createHash('sha256').update(String(keep)+'\n').update(before).digest('hex');
    const report={keep,eligible:matches.length,count,token};
    if(confirm===undefined)return report;
    if(confirm!==token)throw Error('Stale or invalid review token');
    if(!count)return report;
    let index=0;
    const after=text.replace(block,entry=>index++<count?'':entry);
    const backup=join(dir,'journal-'+randomUUID()+'.bak');
    fs.writeFileSync(backup,before,{flag:'wx',mode:0o600,flush:true});
    if(!before.equals(fs.readFileSync(journal)))throw Error('Journal changed during retention');
    replace(journal,after);
    return {...report,backup};
  });
}
