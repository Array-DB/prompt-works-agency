import {loadAgentCatalog} from '../ground-zerro/agent-registry.mjs';
import {fileURLToPath} from 'node:url';
const catalog=await loadAgentCatalog(process.argv[2]??fileURLToPath(new URL('../ground-zerro/agent-profiles.json',import.meta.url)));
console.log(JSON.stringify(catalog.list(),null,2));
