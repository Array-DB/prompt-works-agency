import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {realpath} from 'node:fs/promises';
const exec=promisify(execFile);
const git=(cwd,args)=>exec('git',['-c','core.hooksPath=/dev/null',...args],{cwd,timeout:60000,maxBuffer:2*1024*1024});
export function engineeringConfig(env=process.env){
 const source=env.PROMPT_WORKS_PROJECT||null;
 const command=env.PROMPT_WORKS_TEST_ARGV?JSON.parse(env.PROMPT_WORKS_TEST_ARGV):null;
 if(command&&(!Array.isArray(command)||!command.length||command.length>32||command.some(x=>typeof x!=='string'||!x.length||x.includes('\0'))))throw Error('Invalid test argv');
 return {source,command};
}
export async function prepareEngineering(cwd,config){
 let sourceCommit=null;
 if(config.source){const source=await realpath(config.source);sourceCommit=(await git(source,['rev-parse','HEAD'])).stdout.trim();await git(cwd,['clone','--no-local','--no-hardlinks','--no-recurse-submodules','--',source,'.']);await git(cwd,['checkout','--detach',sourceCommit]);await git(cwd,['remote','remove','origin']);}
 else {await git(cwd,['init']);await git(cwd,['-c','user.name=PromptWorks','-c','user.email=local@promptworks.invalid','commit','--allow-empty','-m','Mission baseline']);}
 const baseline=(await git(cwd,['rev-parse','HEAD'])).stdout.trim();await git(cwd,['checkout','-b','promptworks-mission']);return {sourceCommit,baseline};
}
export async function verifyEngineering(cwd,command){
 if(!command)return {status:'not-configured',exitCode:null,output:'No operator-configured test command'};
 try{const r=await exec(command[0],command.slice(1),{cwd,timeout:120000,maxBuffer:1024*1024,env:{PATH:process.env.PATH||'/usr/bin:/bin',HOME:cwd,CI:'1',LANG:'C.UTF-8'}});return {status:'passed',exitCode:0,output:(r.stdout+'\n'+r.stderr).slice(-20000)};}catch(e){return {status:'failed',exitCode:typeof e.code==='number'?e.code:null,output:String(e.stdout||'') .concat('\n',e.stderr||'', '\n',e.message).slice(-20000)};}
}
export async function engineeringChanges(cwd,baseline){const status=(await git(cwd,['status','--short','--untracked-files=all'])).stdout;const diff=(await git(cwd,['diff','--stat',baseline,'--'])).stdout;return {baseline,status:status.slice(0,20000),diff:diff.slice(0,20000)};}
