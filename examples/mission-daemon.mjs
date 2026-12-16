import {acquireProcessLock} from '../ground-zerro/process-lock.mjs';
import {createServer} from 'node:net';
import {mkdir,stat,unlink,open,readFile,realpath,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {daemonDirectory,daemonSocket} from '../ground-zerro/mission-daemon-client.mjs';
import {createMissionControl,discoverJournal} from '../ground-zerro/mission-control.mjs';
process.umask(0o077);
const dir=daemonDirectory(),socket=daemonSocket(),lock=join(dir,'owner');await mkdir(dir,{recursive:true,mode:0o700});const st=await stat(dir);if(st.uid!==process.getuid()||(st.mode&0o077))throw Error('Unsafe daemon directory');
// Exclusive owner. Stale ownership is deliberately not removed automatically.
const owner=await acquireProcessLock(lock);
const desired=join(dir,'queue-enabled');
async function persist(enabled){const tmp=desired+'.'+process.pid;await writeFile(tmp,enabled?'1':'0',{mode:0o600});await rename(tmp,desired);}
let control,server,closing=false;
async function close(){if(closing)return;closing=true;server?.close();try{await control?.close();}finally{await unlink(socket).catch(()=>{});await owner.close();await unlink(lock).catch(()=>{});}}
try{const config=await discoverJournal();if(process.argv[2]&&await realpath(process.argv[2])!==await realpath(config.vault))throw Error('Daemon vault mismatch');control=createMissionControl(config);if(await readFile(desired,'utf8').catch(e=>{if(e.code==='ENOENT')return '0';throw e;})==='1')await control.action({action:'start'});await unlink(socket).catch(e=>{if(e.code!=='ENOENT')throw e;});server=createServer(s=>{let input='';s.setEncoding('utf8');s.setTimeout(20000,()=>s.destroy());s.on('error',()=>{});s.on('data',async chunk=>{input+=chunk;if(input.length>65536){s.destroy();return;}if(!input.includes('\n'))return;s.pause();try{const b=JSON.parse(input);if(b.vault&&await realpath(b.vault)!==await realpath(config.vault))throw Error('Daemon is attached to another Vault');let result;if(b.action==='ping')result={pid:process.pid};else if(b.action==='status')result={...await control.status(),daemon:true,pid:process.pid};else if(['start','pause','approve','retry-engineering','retry-validation'].includes(b.action)){result=await control.action(b);if(['start','pause'].includes(b.action))await persist(b.action==='start');}else if(b.action==='shutdown'){result={stopping:true};s.end(JSON.stringify({result}));void close();return;}else throw Error('Unknown action');s.end(JSON.stringify({result}));}catch(e){s.end(JSON.stringify({error:e.message}));}});});await new Promise((res,rej)=>{server.once('error',rej);server.listen(socket,res);});process.on('SIGTERM',()=>void close());process.on('SIGINT',()=>void close());}catch(e){await close();throw e;}
