import {readJournal} from '../ground-zerro/journal-intake.mjs';
import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
const [vault,directory]=process.argv.slice(2);
if(!vault||!directory)throw Error('Usage: node examples/register-journal.mjs VAULT REGISTRY_DIRECTORY');
const snapshot=await readJournal(vault);
const registry=await openProjectRegistry(directory);
try{console.log(JSON.stringify({changes:await registry.ingest(snapshot.original),projects:registry.list().length,authorized:false},null,2));}finally{await registry.close();}
