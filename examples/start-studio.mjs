import {randomBytes} from 'node:crypto';
import {createStudio,createResearchStudio} from '../src/agency/index.js';
const token=randomBytes(32).toString('hex');
const manager=process.argv.includes('--offline')?{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Offline Studio demonstration'})})}:undefined;
const studio=process.argv.includes('--research')?await createResearchStudio({schemaVersion:1},{token,manager,scheduleAccess:process.argv.includes('--schedules'),knowledgeAccess:process.argv.includes('--documents'),directory:'./agency-data'}):createStudio({schemaVersion:1},{token,manager,...(process.argv.includes('--persistent')?{lifecycleFile:'./agency-data/agents.db',queueFile:'./agency-data/tasks.db',memoryDirectory:'./agency-data'}:{})});
const {port}=await studio.server.listen(8765);
if(process.argv.includes('--schedules')&&studio.groundZerro){
  studio.groundZerro.foundation.services.journal.start({
    actor:'studio',confirm:true,event:'studio-once',onError:()=>console.error('Scheduler stopped. Inspect workflow states before restarting.')
  });
}
console.log(`Studio: http://127.0.0.1:${port}/\nSession token: ${token}`);
process.once('SIGINT',async()=>{studio.queue.close();await studio.server.close();await studio.close?.();});
