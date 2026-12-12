// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Inspection and reviewed staging for trusted local worktrees. Never inherit repository overrides.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {lstat,realpath} from 'node:fs/promises';
import {join} from 'node:path';
const execute=promisify(execFile);
async function inspect(root,args,signal,input){
  signal?.throwIfAborted();
  if(!(await lstat(root)).isDirectory())throw Error('Expected repository directory');
  const cwd=await realpath(root);
  const marker=await lstat(join(cwd,'.git'));
  if(!marker.isDirectory()&&!marker.isFile())throw Error('Expected repository root');
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)));
  env.GIT_TERMINAL_PROMPT='0';
  env.GIT_NO_LAZY_FETCH='1';
  const job=execute('git',['--no-pager','--no-optional-locks','--literal-pathspecs',
    '-c','core.fsmonitor=false','-c','log.showSignature=false',...args],
    {cwd,env,signal,timeout:5000,maxBuffer:1048576});
  if(input!==undefined){
    job.child.stdin.on('error',()=>{}); // git exits nonzero if it rejects the input
    job.child.stdin.end(input);
  }
  return (await job).stdout;
}
export function gitDiff(root,{staged=false,path,signal}={}){
  if(typeof staged!=='boolean')throw Error('Invalid diff mode');
  if(path!==undefined&&(typeof path!=='string'||path.length>4096||/[:\\\0]/.test(path)||
    path.split('/').some(p=>!p||p==='.'||p==='..'||p.toLowerCase()==='.git')))throw Error('Invalid project path');
  return inspect(root,['diff','--no-ext-diff','--no-textconv','--no-color','--no-renames',
    '--ignore-submodules=all',...(staged?['--cached']:[]),'--',...(path?[path]:[])],signal);
}
export async function gitHistory(root,{limit=10,signal}={}){
  if(!Number.isInteger(limit)||limit<1||limit>100)throw Error('Invalid history limit');
  const raw=await inspect(root,['log','--no-color','--no-notes','--no-patch','-z',
    '--format=%H%x00%aI%x00%s','-n',String(limit),'HEAD','--'],signal);
  const fields=raw.split('\0');
  if(fields.pop()!==''||fields.length%3)throw Error('Invalid history response');
  const entries=[];
  for(let i=0;i<fields.length;i+=3)entries.push({commit:fields[i],date:fields[i+1],subject:fields[i+2]});
  return entries;
}

// Stage only a reviewed modification to one tracked regular text file.
// Git applies the approved patch against its index, never rereads bytes to add.
const reviews=new WeakMap();
async function candidate(root,path,signal){
  if(typeof path!=='string'||!path||/[\x00-\x1f\x7f]/.test(path))throw Error('Required tracked path');
  await gitDiff(root,{path,signal}); // same literal path validation as inspection
  const cwd=await realpath(root);
  const target=join(cwd,path);
  if(await realpath(target)!==target||!(await lstat(target)).isFile())throw Error('Unsafe worktree file');
  const args=['--no-ext-diff','--no-textconv','--no-color','--no-renames','--full-index','--src-prefix=a/','--dst-prefix=b/'];
  const patch=await inspect(cwd,['diff',...args,'--',path],signal);
  if(!/^diff --git [^\n]+\nindex [a-f0-9]+\.\.[a-f0-9]+ 100(?:644|755)\n--- a\//.test(patch)||
    !patch.includes('\n@@ ')||patch.includes('\uFFFD')||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(patch))
    throw Error('Expected modified tracked UTF-8 text');
  const head=(await inspect(cwd,['rev-parse','--verify','HEAD'],signal)).trim();
  return {root:cwd,path,head,patch};
}
export async function reviewStage(owner,root,{path,signal}={}){
  const review=Object.freeze(await candidate(root,path,signal));
  reviews.set(review,{owner,expires:performance.now()+300000});
  return review;
}
export async function stageReviewed(owner,review,{confirm,signal}={}){
  const entry=reviews.get(review);
  if(!entry||entry.owner!==owner||confirm!==true)throw Error('Host review and confirmation required');
  reviews.delete(review);
  const {root,path,patch,head}=review;
  const fresh=await candidate(root,path,signal);
  if(entry.expires<performance.now()||fresh.root!==root||patch!==fresh.patch||head!==fresh.head)
    throw Error('Stale Git review');
  await inspect(root,['apply','--cached','--whitespace=nowarn','-'],signal,patch);
  return {path,head,staged:true};
}
