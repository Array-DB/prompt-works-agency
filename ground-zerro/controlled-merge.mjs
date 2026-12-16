import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {realpath} from 'node:fs/promises';
const exec=promisify(execFile);
const git=async(cwd,...args)=>(await exec('git',['-c','core.hooksPath=/dev/null',...args],{cwd,timeout:60000,maxBuffer:4*1024*1024})).stdout.trim();
export async function mergeMission({workspace,source,baseline,approved=false}){
 if(!approved)throw Error('Explicit merge approval required');
 workspace=await realpath(workspace);source=await realpath(source);if(workspace===source)throw Error('Separate repositories required');
 if(await git(source,'status','--porcelain'))throw Error('Source working tree must be clean');
 if(await git(source,'rev-parse','HEAD')!==baseline)throw Error('Source HEAD changed; review manually');
 if(await git(workspace,'rev-parse','HEAD')!==baseline)throw Error('Workspace HEAD changed; review manually');
 await git(workspace,'add','-A');
 if(!await git(workspace,'diff','--cached','--name-only'))throw Error('No changes');
 await git(workspace,'-c','user.name=PromptWorks','-c','user.email=local@promptworks.invalid','commit','-m','Approved PromptWorks mission');
 const commit=await git(workspace,'rev-parse','HEAD');
 await git(source,'fetch','--no-tags','--',workspace,commit);
 if(await git(source,'status','--porcelain')||await git(source,'rev-parse','HEAD')!==baseline)throw Error('Source changed during preparation');
 await git(source,'merge','--ff-only',commit);return commit;
}
