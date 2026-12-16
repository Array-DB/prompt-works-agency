import {monitorJournal} from '../ground-zerro/journal-intake.mjs';
const vault = process.argv[2];
if (!vault) { console.error('Usage: node examples/watch-journal.mjs /path/to/vault'); process.exitCode=1; }
else {
 const monitor = monitorJournal(vault,{onChange:s=>console.log(JSON.stringify({digest:s.digest,entries:s.entries.map(({id,status})=>({id,status})),authorized:false})),onError:e=>console.error('Journal read failed:',e.code ?? e.message)});
 process.once('SIGINT',()=>monitor.close());
 process.once('SIGTERM',()=>monitor.close());
}
