import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
import {defaultAgentProfiles} from '../ground-zerro/agent-registry.mjs';
import {assessCapabilityGaps} from '../ground-zerro/capability-assessment.mjs';
const [directory]=process.argv.slice(2);
if(!directory)throw Error('Usage: node examples/assess-capabilities.mjs REGISTRY_DIRECTORY');
const registry=await openProjectRegistry(directory);
try {console.log(JSON.stringify(registry.list().map(p=>assessCapabilityGaps(p,defaultAgentProfiles())),null,2));} finally {await registry.close();}
