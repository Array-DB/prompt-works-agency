// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Alpha.19: discover candidates without importing or executing project code.
import {lstat,realpath,readdir,readFile,cp,readlink} from 'node:fs/promises';
import {join,dirname,basename,relative,isAbsolute,resolve,sep} from 'node:path';
import {createHash} from 'node:crypto';

const excluded=new Set(['release','.git','.venv','venv','__pycache__']);
const excludedPath=path=>path.split(sep).some(part=>excluded.has(part)||part.startsWith('.env'));
const inside=(root,path)=>path===root||path.startsWith(root+sep);
const regular=async path=>{
 try{return (await lstat(path)).isFile()&&await realpath(path)===path;}
 catch(e){if(e.code==='ENOENT')return false;throw e;}
};
async function smallText(path){
 if(!await regular(path))return null;
 if((await lstat(path)).size>512*1024)throw Error('Runtime descriptor or entry is too large');
 return readFile(path,'utf8');
}
export function missionKey(id,digest){
 if(typeof id!=='string'||typeof digest!=='string'||!/^[a-f0-9]{32}$/.test(id)||!/^[a-f0-9]{64}$/.test(digest))throw Error('Invalid mission identity');
 return id+'-'+digest;
}
export async function validatedWorkspace(job,root){
 missionKey(job?.id,job?.digest);
 if(job.status!=='report-ready'||job.workspaceAuthorized!==true||job.report?.engineering?.validation!=='passed')throw Error('Runtime requires an authorized, independently validated mission');
 const base=await realpath(root), workspace=await realpath(job.report.workspace);
 if(dirname(workspace)!==base||!basename(workspace).startsWith('mission-')||await realpath(join(base,basename(workspace)))!==workspace||!(await lstat(job.report.workspace)).isDirectory())throw Error('Invalid mission workspace');
 return workspace;
}
export async function discoverApplications(job,root){
 const workspace=await validatedWorkspace(job,root);
 const dirs=[workspace,...(await readdir(workspace,{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.name.startsWith('.')&&!excluded.has(e.name)&&!['node_modules','public','dist','build','assets','tests','scripts'].includes(e.name)).map(e=>join(workspace,e.name))];
 const candidates=[];
 for(const cwd of dirs){
  if(await realpath(cwd)!==cwd)continue;
  const add=async(kind,entry,healthPath='/')=>{
   if(typeof entry!=='string'||isAbsolute(entry)||entry.split(/[\\/]/).some(s=>!s||s==='.'||s==='..')||excludedPath(entry))throw Error('Invalid runtime entry');
   if(typeof healthPath!=='string'||!/^\/[A-Za-z0-9/_-]*$/.test(healthPath)||healthPath.startsWith('//'))throw Error('Invalid health path');
   const file=join(cwd,entry);
   if(!await regular(file))throw Error('Runtime entry missing or not a regular in-project file: '+entry);
   if(kind==='asgi'&&!/^[A-Za-z_][A-Za-z0-9_]*\.py$/.test(basename(entry)))throw Error('ASGI entry must be an importable Python module');
   if(kind==='static'&&basename(entry)!=='index.html')throw Error('Static runtime requires index.html');
   if(['node','vite'].includes(kind)&&! /\.(?:mjs|cjs|js)$/.test(entry))throw Error('Invalid Node entry');
   if(['python','flask','asgi'].includes(kind)&&!entry.endsWith('.py'))throw Error('Invalid Python entry');
   const plan={kind,entry,project:relative(workspace,cwd)||'.',healthPath};
   candidates.push({...plan,id:createHash('sha256').update(JSON.stringify(plan)).digest('hex').slice(0,32)});
  };
  const manifest=await smallText(join(cwd,'promptworks-runtime.json'));
  if(manifest!==null){
   const spec=JSON.parse(manifest);
   if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).some(k=>!['kind','entry','healthPath'].includes(k))||!['node','python','flask','asgi','static','vite'].includes(spec.kind))throw Error('Unsupported runtime manifest');
   await add(spec.kind,spec.entry,spec.healthPath);continue;
  }
  const pkg=await smallText(join(cwd,'package.json'));
  if(pkg!==null){
   const p=JSON.parse(pkg);
   if(p.dependencies?.vite||p.devDependencies?.vite){
    if(await regular(join(cwd,'node_modules','vite','bin','vite.js')))await add('vite','node_modules/vite/bin/vite.js');
    else if(await regular(join(cwd,'dist','index.html')))await add('static','dist/index.html');
   }
  }
  const count=candidates.length;
  for(const entry of ['app.py','server.py','main.py']){
   const source=await smallText(join(cwd,entry));
   if(source===null)continue;
   if(/(?:from\s+flask\s+import|import\s+flask\b)/.test(source)&&/\bFlask\s*\(/.test(source))await add('flask',entry);
   else if(/(?:from\s+fastapi\s+import|import\s+fastapi\b)/.test(source)&&/\bFastAPI\s*\(/.test(source))await add('asgi',entry);
   else if(/\bPORT\b/.test(source)&&/(?:getenv|environ)/.test(source))await add('python',entry);
  }
  for(const entry of ['server.js','server.mjs','app.js','app.mjs','index.js','index.mjs']){
   const source=await smallText(join(cwd,entry));
   if(source!==null&&/\bPORT\b/.test(source)&&/\blisten\s*\(/.test(source))await add('node',entry);
  }
  // Prefer a real application over a static fallback in the same project.
  if(candidates.length===count&&!candidates.some(c=>c.project===(relative(workspace,cwd)||'.'))){
   for(const entry of ['dist/index.html','build/index.html','public/index.html','index.html']){
    if(await regular(join(cwd,entry))){await add('static',entry);break;}
   }
  }
 }
 return candidates;
}

// Independent copies: no hard links or links to the original workspace.
// Relative in-project symlinks (e.g. npm .bin files) are preserved only when safe.
export async function copyApplication(source,destination){
 const root=await realpath(source);let files=0,bytes=0;
 await cp(root,destination,{recursive:true,verbatimSymlinks:true,force:false,errorOnExist:true,filter:async path=>{
  const rel=relative(root,path);if(excludedPath(rel))return false;
  const st=await lstat(path);
  if(++files>100000)throw Error('Application copy exceeds file limit');
  if(st.isFile()){bytes+=st.size;if(bytes>1024*1024*1024)throw Error('Application copy exceeds 1 GiB limit');}
  else if(st.isSymbolicLink()){
   const link=await readlink(path),target=await realpath(path);
   if(isAbsolute(link)||!inside(root,resolve(dirname(path),link))||!inside(root,target)||excludedPath(relative(root,target)))throw Error('External or excluded symlink in application: '+rel);
  }else if(!st.isDirectory())throw Error('Unsupported file in application: '+rel);
  return true;
 }});
}
