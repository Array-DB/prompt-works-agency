import {realpath,readdir,open,lstat} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {homedir} from 'node:os';
import {constants} from 'node:fs';
import {createHash} from 'node:crypto';
export async function deliveryFiles(job,root=join(homedir(),'.promptworks-journal-worker','workspaces')){
 if(job?.status!=='report-ready'||!job.workspaceAuthorized||job.report?.engineering?.validation!=='passed')return [];
 const base=await realpath(root), workspace=await realpath(job.report.workspace);
 if(dirname(workspace)!==base||!basename(workspace).startsWith('mission-'))throw Error('Invalid workspace');
 const dir=join(workspace,'release');
 try{if(await realpath(dir)!==dir)return [];}catch(e){if(e.code==='ENOENT')return [];throw e;}
 const files=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  if(!entry.isFile()||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}\.zip$/.test(entry.name))continue;
  const path=join(dir,entry.name), st=await lstat(path);if(st.isFile())files.push({name:entry.name,path,size:st.size});
 }
 return files;
}
export async function openDelivery(job,name,root){
 const file=(await deliveryFiles(job,root)).find(f=>f.name===name);if(!file)throw Error('Artifact unavailable');
 const handle=await open(file.path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const st=await handle.stat();if(!st.isFile()||st.size>512*1024*1024)throw Error('Unsupported artifact size');return {handle,size:st.size,name:file.name};}catch(e){await handle.close();throw e;}
}
