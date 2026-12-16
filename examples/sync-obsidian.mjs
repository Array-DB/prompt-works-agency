import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
import {openProjectContinuity} from '../ground-zerro/project-continuity.mjs';
import {syncObsidian} from '../ground-zerro/obsidian-sync.mjs';
const [vault,registryDir,continuityDir]=process.argv.slice(2);
if(!vault||!registryDir||!continuityDir)throw Error('Usage: sync-obsidian.mjs VAULT REGISTRY CONTINUITY');
const registry=await openProjectRegistry(registryDir);let continuity;
try{continuity=await openProjectContinuity(continuityDir);console.log(JSON.stringify(await syncObsidian(vault,registry,continuity),null,2));}finally{try{await continuity?.close();}finally{await registry.close();}}
