// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Test-only process owner for two offline llama.cpp servers.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as wait} from 'node:timers/promises';
import {loadConfig} from '../src/config.js';
import {ProviderManager} from '../src/providers/manager.js';
export function localInference(root,{weights='qwen.gguf',maxTokens=160}={}){

const temp=mkdtempSync(join(tmpdir(),'live-inference-'));
const apiKey=randomBytes(32).toString('hex');
const keyfile=join(temp,'local.key');
writeFileSync(keyfile,apiKey,{mode:0o600});
const manager=new ProviderManager({...loadConfig(),fallbackEnabled:false});
const processes=new Map();
const routes=['qwen','smol'].map((id,i)=>{
  const model=id+'-local',port=18329+i;
  manager.registerLocal({id,model,apiKey,baseUrl:'http://127.0.0.1:'+port+'/v1'});
  return {id,provider:id,model,capabilities:['text']};
});
async function start(route){
 const id=route.id;
 const file=join(root,id==='qwen'?weights:id+'.gguf');
 const child=spawn(join(root,'llama/llama-server'),['--offline','--host','127.0.0.1','--port',new URL(manager.get(id).baseUrl).port,
   '-m',file,'-a',route.model,'--api-key-file',keyfile,'-t','3','-c','4096','-np','1','-n',String(maxTokens)],{stdio:'ignore',env:{PATH:process.env.PATH,HOME:temp}});
 processes.set(id,child);
 await once(child,'spawn');
 for(let i=0;i<120;i++){
   if(child.exitCode!==null)throw Error('Server exited');
   if(await manager.checkRoute(route).catch(()=>false))return;
   await wait(250);
 }
 throw Error('Startup timeout');
}
async function stop(id){
 const child=processes.get(id);
 if(child?.pid&&child.exitCode===null&&!child.signalCode){
   const exit=once(child,'exit');
   child.kill('SIGTERM');
   const timer=setTimeout(()=>child.kill('SIGKILL'),3000);
   await exit;clearTimeout(timer);
 }
 processes.delete(id);
}
return {temp,apiKey,manager,processes,routes,start,stop};
}
