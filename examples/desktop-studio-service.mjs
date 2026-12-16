import {discoverJournal} from '../ground-zerro/mission-control.mjs';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: systemd user service. Offline, loopback-only, no scheduled work.
import {randomBytes} from 'node:crypto';
import {lstat,readFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {createDesktopHandoff} from '../ground-zerro/desktop-handoff.mjs';
import {createDesktopControl,desktopSocketPath} from '../ground-zerro/desktop-control.mjs';
import {validateDesktopConfig} from '../ground-zerro/desktop-install.mjs';

async function loadConfig(path){
 const s=await lstat(path);
 if(!s.isFile()||s.isSymbolicLink()||s.uid!==process.getuid()||(s.mode&0o077)!==0||s.size>8192)throw Error('Unsafe Studio desktop configuration');
 return validateDesktopConfig(JSON.parse(await readFile(path,'utf8')));
}
async function journalConfig(config){
 if(config.registry)return {registry:config.registry,continuity:config.continuity??undefined};
 return discoverJournal();
}

async function main(){
 if(process.platform!=='linux'||process.getuid()===0)throw Error('Run Studio as a regular Linux desktop user');
 const config=await loadConfig(process.argv[2]??'');
 const socketPath=desktopSocketPath();
 if(!process.env.RUNTIME_DIRECTORY||resolve(process.env.RUNTIME_DIRECTORY)!==dirname(socketPath))throw Error('Start Studio using the installed user service');
 const state=await lstat(config.stateDirectory);
 if(!state.isDirectory()||state.isSymbolicLink()||state.uid!==process.getuid()||(state.mode&0o077)!==0)throw Error('Unsafe Studio state directory');
 process.umask(0o077);
 process.chdir(config.stateDirectory);
 process.env.PROMPT_WORKS_MISSION_DAEMON='1';
 const journalsConfig=await journalConfig(config);
 const token=randomBytes(32).toString('hex');
 const handoff=createDesktopHandoff();
 const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Offline Studio demonstration'})})};
 let studio,control,ready=false,stopping=false,closing;
 function shutdown(){
  return closing??=(async()=>{
   handoff.clear();
   try{await control?.close();}finally{await studio?.close();}
  })();
 }
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
  stopping=true;
  if(ready)void shutdown().catch(()=>{console.error('Studio shutdown failed. Inspect local records.');process.exitCode=1;});
 });
 try{
  const {createResearchStudio}=await import('../src/agency/studio.js');
  studio=await createResearchStudio({schemaVersion:1},{directory:join(config.stateDirectory,'agency-data'),token,manager,journalsConfig,desktopHandoff:handoff});
  if(stopping){await shutdown();return;}
  const {port}=await studio.server.listen(0);
  if(stopping){await shutdown();return;}
  control=await createDesktopControl({socketPath,port,handoff});
  if(stopping){await shutdown();return;}
  ready=true;
  console.log('Agency Studio offline desktop service ready on loopback.'); // never log the token or launch URL
 }catch(error){
  try{await shutdown();}catch{console.error('Studio cleanup failed. Inspect local records.');}
  throw error;
 }
}
try{await main();}
catch(error){console.error('Agency Studio desktop startup failed:',error.message);process.exitCode=1;}
