import {open,readFile,unlink} from 'node:fs/promises';
// Never steal a live or ambiguous lock. Linux service restart kills its entire cgroup.
export async function acquireProcessLock(path){
 try{return await create();}catch(e){if(e.code!=='EEXIST')throw e;}
 const pid=Number(await readFile(path,'utf8'));if(!Number.isSafeInteger(pid)||pid<2)throw Error('Ambiguous lock: '+path);
 try{process.kill(pid,0);throw Error('Live owner: '+pid);}catch(e){if(e.code!=='ESRCH')throw e;}
 // Recovery only under the systemd singleton, never competing detached clients.
 if(process.env.PROMPTWORKS_SYSTEMD_OWNER!=='1')throw Error('Stale lock; inspect before recovery: '+path);
 await unlink(path);return create();
 async function create(){const h=await open(path,'wx',0o600);await h.writeFile(String(process.pid));return h;}
}
