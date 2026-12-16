// Read-only inspection: never remove locks or change release pointers.
import {lstat,readdir,realpath,readFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';
export async function inspectDeployment(base){
 const exists=async p=>{try{return await lstat(p)}catch(e){if(e.code==='ENOENT')return null;throw e;}};
 const result={locked:false,current:null,previous:null,releases:[],issues:[]};
 const b=await exists(base);if(!b)return result;
 if(!b.isDirectory()||b.uid!==process.getuid()||(b.mode&0o077))throw Error('Unsafe deployment directory');
 result.locked=Boolean(await exists(join(base,'lock')));
 if(result.locked)result.issues.push('Deployment lock present; operation may be active or interrupted.');
 const root=join(base,'releases'),r=await exists(root);
 if(!r)return result;
 if(!r.isDirectory()||r.uid!==process.getuid()||(r.mode&0o077))throw Error('Unsafe releases directory');
 const canonical=await realpath(root);
 for(const name of ['current','previous']){
  const p=join(base,name),s=await exists(p);if(!s)continue;
  try{if(!s.isSymbolicLink())throw Error('not a symlink');const t=await realpath(p);if(dirname(t)!==canonical)throw Error('outside releases');result[name]=t;}catch(e){result.issues.push(`${name}: ${e.message}`);}
 }
 for(const entry of await readdir(root,{withFileTypes:true})){
  if(!entry.isDirectory())continue;
  const path=join(canonical,entry.name);let batch=null,ready=false;
  try{const meta=JSON.parse(await readFile(join(path,'release.json'),'utf8'));batch=meta.batch;ready=Number.isInteger(batch)&&Boolean((await exists(join(path,'examples/desktop-studio-service.mjs')))?.isFile())&&Boolean((await exists(join(path,'node_modules')))?.isDirectory());}catch{}
  result.releases.push({path,batch,ready,referenced:path===result.current||path===result.previous});
  if(!ready)result.issues.push(`Incomplete release: ${entry.name}`);
 }
 return result;
}
