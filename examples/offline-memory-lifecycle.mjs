import { Agency, AgentRuntime, AgentMemoryStore } from '../src/agency/index.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'ground-zerro-'));
const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'Architecture reviewed.'})})}});
const store=new AgentMemoryStore(agency,{file:join(dir,'memory.db')});
try {
 const runtime=new AgentRuntime(agency,{memoryStore:store});
 const first=await runtime.run('developer','architecture',{memory:true});
 const second=await runtime.run('developer','architecture',{memory:true});
 console.log(JSON.stringify({first:first.status,second:second.status,recalled:second.memory.recalledIds,workingRemoved:second.memory.workingRemoved},null,2));
 if(!second.memory.recalledIds.includes(first.memory.experienceId))process.exitCode=1;
} finally {store.close();rmSync(dir,{recursive:true,force:true});}
