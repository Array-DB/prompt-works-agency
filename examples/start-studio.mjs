process.env.PROMPT_WORKS_MISSION_DAEMON ??= '1';
import {discoverJournal} from '../ground-zerro/mission-control.mjs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
// Batch 81: validate the port before allocating resources and close the
// application on failed startup or SIGTERM, as well as Ctrl+C.
import {createDesktopHandoff} from '../ground-zerro/desktop-handoff.mjs';
import {randomBytes} from 'node:crypto';
import {createStudio,createResearchStudio} from '../src/agency/index.js';
const requestedPort=Number(process.env.STUDIO_PORT ?? '0');
if(!Number.isInteger(requestedPort)||requestedPort<0||requestedPort>65535)throw new Error('Invalid STUDIO_PORT');
const token=randomBytes(32).toString('hex');
const manager=process.argv.includes('--offline')?{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Offline Studio demonstration'})})}:undefined;
const desktopHandoff=createDesktopHandoff();
let studio,closing;
async function shutdown(){
 if(!studio)return;
 return closing??=studio.close();
}
try{
 const journalsConfig=await discoverJournal();
 const data=join(homedir(),'PromptWorks-G0','Studio Data','agency-data');await mkdir(data,{recursive:true,mode:0o700});
 studio=process.argv.includes('--research')?await createResearchStudio({schemaVersion:1},{token,manager,desktopHandoff,scheduleAccess:process.argv.includes('--schedules'),knowledgeAccess:process.argv.includes('--documents'),journalsConfig,directory:data}):createStudio({schemaVersion:1},{token,manager,desktopHandoff,journalsConfig,lifecycleFile:join(data,'agents.db'),queueFile:join(data,'tasks.db'),memoryDirectory:data});
 const {port}=await studio.server.listen(requestedPort);
 if(process.argv.includes('--schedules')&&studio.groundZerro){
  studio.groundZerro.foundation.services.journal.start({
   actor:'studio',confirm:true,event:'studio-once',onError:()=>console.error('Scheduler stopped. Inspect workflow states before restarting.')
  });
 }
 console.log(`Studio: http://127.0.0.1:${port}/\nSession token: ${token}\nAuto-connect (one use, 60 seconds): http://127.0.0.1:${port}/#desktop=${desktopHandoff.issue()}&view=home`);
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>void shutdown().catch(e=>{console.error('Studio shutdown failed:',e.message);process.exitCode=1;}));
}catch(error){
 try{await shutdown();}catch(closeError){console.error('Studio shutdown failed:',closeError.message);}
 throw error;
}
