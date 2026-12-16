import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
import {loadAgentCatalog} from '../ground-zerro/agent-registry.mjs';
import {planAssemblyLine} from '../ground-zerro/assembly-line.mjs';
import {fileURLToPath} from 'node:url';
const [directory]=process.argv.slice(2);
if(!directory)throw Error('Usage: node examples/plan-assembly.mjs REGISTRY_DIRECTORY');
const catalog=await loadAgentCatalog(fileURLToPath(new URL('../ground-zerro/agent-profiles.json',import.meta.url)));
const registry=await openProjectRegistry(directory);
try{console.log(JSON.stringify(registry.list().map(p=>planAssemblyLine(p,catalog)),null,2));}finally{await registry.close();}
