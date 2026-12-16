import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
import {loadAgentCatalog} from '../ground-zerro/agent-registry.mjs';
import {openProjectContinuity} from '../ground-zerro/project-continuity.mjs';
import {fileURLToPath} from 'node:url';
const [registryDir,continuityDir,action='list',id,arg,note]=process.argv.slice(2);
if(!registryDir||!continuityDir)throw Error('Usage: project-continuity.mjs REGISTRY CONTINUITY [list|register|resume|pause|schedule|ready|checkpoint] [PROJECT_ID] [TIME_MS|TASK_ID] [NOTE]');
const catalog=await loadAgentCatalog(fileURLToPath(new URL('../ground-zerro/agent-profiles.json',import.meta.url)));
const registry=await openProjectRegistry(registryDir);let store;
try{store=await openProjectContinuity(continuityDir);const projects=registry.list();let result;if(action==='list')result=store.list();else if(action==='register'&&!id){result=[];for(const p of projects)result.push(await store.register(p,catalog));}else{const p=projects.find(p=>p.id===id);if(!p)throw Error('Unknown project ID');switch(action){case 'register':case 'resume':case 'pause':case 'ready':result=await store[action](p,catalog);break;case 'schedule':result=await store.schedule(p,catalog,Number(arg));break;case 'checkpoint':result=await store.checkpoint(p,catalog,arg,note);break;default:throw Error('Unknown action');}}console.log(JSON.stringify(result,null,2));}finally{try{await store?.close();}finally{await registry.close();}}
