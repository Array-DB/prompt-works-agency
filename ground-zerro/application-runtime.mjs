// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Alpha.19 Application Runtime Manager (Linux). Registry records are evidence,
// never authority to signal a process. Only live IPC supervisor handles can stop.
import {DatabaseSync} from 'node:sqlite';
import {fork} from 'node:child_process';
import {createServer} from 'node:net';
import {request} from 'node:http';
import {readFileSync} from 'node:fs';
import {mkdir,lstat,realpath,readdir,readFile,readlink,writeFile,rename,unlink,mkdtemp,rm} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {homedir} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {discoverApplications,validatedWorkspace,copyApplication,missionKey} from './application-runtime-discovery.mjs';

const activeStates=new Set(['starting','running','unhealthy','stopping','stop-failed']);
const supervisor=fileURLToPath(new URL('./application-runtime-supervisor.mjs',import.meta.url));
const staticServer=fileURLToPath(new URL('./application-static.mjs',import.meta.url));
const now=()=>new Date().toISOString();
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function identity(pid){
 try{
  const parts=readFileSync('/proc/'+pid+'/stat','utf8').split(') ').at(-1).split(' ');
  return {pid,start:parts[19],group:Number(parts[2]),session:Number(parts[3]),boot:readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim()};
 }catch(e){if(e.code==='ENOENT'||e.code==='ESRCH')return null;throw e;}
}
function stillAlive(expected){
 if(!expected)return false;
 const current=identity(expected.pid);
 return current?.start===expected.start&&current?.boot===expected.boot;
}
async function privateDir(path){
 await mkdir(path,{recursive:true,mode:0o700});
 const st=await lstat(path);
 if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077)||await realpath(path)!==path)throw Error('Unsafe application runtime directory');
 return path;
}
export async function allocatePort(){
 const socket=createServer();
 await new Promise((resolve,reject)=>{socket.once('error',reject);socket.listen(0,'127.0.0.1',resolve);});
 const port=socket.address().port;
 await new Promise((resolve,reject)=>socket.close(e=>e?reject(e):resolve()));
 return port;
}
// Linux kernel ownership check: HTTP on the port alone is not sufficient.
async function listenerOwnership(owner,port){
 if(!stillAlive(owner))return 'missing';
 const matching=[];
 for(const file of ['/proc/net/tcp','/proc/net/tcp6']){
  let raw;try{raw=await readFile(file,'utf8');}catch(e){if(e.code==='ENOENT')continue;throw e;}
  for(const line of raw.trim().split('\n').slice(1)){
   const fields=line.trim().split(/\s+/),[address,hex]=fields[1].split(':');
   if(fields[3]==='0A'&&parseInt(hex,16)===port)matching.push({address,inode:fields[9],file});
  }
 }
 if(!matching.length)return 'missing';
 const sockets=new Set();
 for(const pid of (await readdir('/proc')).filter(s=>/^\d+$/.test(s))){
  let current;try{current=identity(Number(pid));}catch(e){if(e.code==='EACCES'||e.code==='EPERM')continue;throw e;}
  if(current?.session!==owner.pid||current.group!==owner.pid)continue;
  const dir='/proc/'+pid+'/fd';
  let fds;try{fds=await readdir(dir);}catch(e){if(['ENOENT','ESRCH','EACCES','EPERM'].includes(e.code))continue;throw e;}
  for(const fd of fds){
   try{const match=/^socket:\[(\d+)\]$/.exec(await readlink(join(dir,fd)));if(match)sockets.add(match[1]);}
   catch(e){if(!['ENOENT','ESRCH','EACCES','EPERM'].includes(e.code))throw e;}
  }
 }
 const ours=matching.filter(x=>sockets.has(x.inode));
 if(ours.some(x=>x.file!=='/proc/net/tcp'||x.address!=='0100007F'))return 'unsafe-bind';
 return ours.length&&ours.length===matching.length?'owned':'foreign';
}
function httpHealth(port,path){
 return new Promise(resolve=>{
  let settled=false;const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
  const req=request({hostname:'127.0.0.1',port,path,method:'GET',agent:false,headers:{connection:'close'}},res=>{finish(res.statusCode>=200&&res.statusCode<400);res.destroy();});
  const timer=setTimeout(()=>{req.destroy();finish(false);},1000);
  req.on('error',()=>finish(false));req.end();
 });
}
function launchCommand(plan,cwd,port){
 const entry=join(cwd,plan.entry);
 switch(plan.kind){
  case 'node':return [process.execPath,entry];
  case 'python':return ['python3',entry];
  case 'flask':return ['python3','-m','flask','--app',entry,'run','--host','127.0.0.1','--port',String(port),'--no-reload'];
  case 'asgi':return ['python3','-m','uvicorn',basename(entry,'.py')+':app','--app-dir',dirname(entry),'--host','127.0.0.1','--port',String(port)];
  case 'vite':return [process.execPath,entry,'--host','127.0.0.1','--port',String(port),'--strictPort'];
  case 'static':return [process.execPath,staticServer,dirname(entry)];
  default:throw Error('Unsupported runtime kind');
 }
}
function publicRecord(record){
 // Never send process identities, runtime paths or stderr to generated pages.
 const {supervisorIdentity,copy,...safe}=record;
 return safe;
}

// Generated notes are separate from the source journal and mission report.
async function syncRuntime(vault,record){
 const root=await realpath(vault),dir=join(root,'PromptWorks Application Runtimes');
 await mkdir(dir,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 if(!(await lstat(dir)).isDirectory()||await realpath(dir)!==dir)throw Error('Unsafe runtime note directory');
 const file=join(dir,record.key+'.md'),marker='<!-- PromptWorks managed runtime: '+record.key+' -->';
 try{
  if(!(await lstat(file)).isFile()||await realpath(file)!==file||!(await readFile(file,'utf8')).startsWith(marker+'\n'))throw Error('Existing runtime note is not manager-owned');
 }catch(e){if(e.code!=='ENOENT')throw e;}
 const tmp=join(dir,'.runtime-'+randomUUID()+'.tmp');
 const clean=value=>String(value??'').replace(/[\r\n]/g,' ').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const text=[marker,'# Application runtime','', 'Generated by Agency Studio; do not edit this note.', '',
  '- Mission: '+record.key,'- Entry: '+clean(record.plan.project+'/'+record.plan.entry),'- Adapter: '+record.plan.kind,
  '- State: '+record.state,'- Port: '+(record.port??'none'),'- URL: '+(record.url||'not available'),
  '- Health: '+clean(record.health),'- Updated: '+record.updatedAt,''].join('\n');
 try{await writeFile(tmp,text,{flag:'wx',mode:0o600});await rename(tmp,file);}finally{await unlink(tmp).catch(()=>{});}
 return file;
}

export function createApplicationRuntimeManager({vault,root=join(homedir(),'.promptworks-journal-worker','workspaces'),directory,intervalMs=2000,startupMs=30000}={}){
 let db,opening,timer,tickQueued=false,closed=false,ownerToken=randomUUID(),stateDir,canonicalVault;
 const live=new Map();let pending=Promise.resolve();
 const serialized=fn=>{const task=pending.then(fn);pending=task.catch(()=>{});return task;};
 const getRecord=key=>{const row=db.prepare('SELECT data FROM applications WHERE id=?').get(key);return row?JSON.parse(row.data):null;};
 const records=()=>db.prepare('SELECT data FROM applications ORDER BY id').all().map(row=>JSON.parse(row.data));
 const persist=record=>db.prepare('INSERT INTO applications(id,data) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(record.key,JSON.stringify(record));
 async function save(record,changes={}){
  if(Object.keys(changes).length)Object.assign(record,changes,{updatedAt:now()});persist(record);
  try{record.note=await syncRuntime(canonicalVault,record);delete record.syncError;}
  catch(e){record.syncError=e.message;}
  persist(record);
 }
 async function initialize(){
  if(process.platform!=='linux')throw Error('Application runtime requires Linux process ownership support');
  canonicalVault=await realpath(vault);
  const base=directory??join(homedir(),'.promptworks-journal-worker','application-runtimes',createHash('sha256').update(canonicalVault).digest('hex'));
  // Canonical, private state. No changes inside the validated workspace.
  stateDir=await privateDir(base);
  const path=join(stateDir,'registry.db');
  try{const st=await lstat(path);if(!st.isFile()||st.uid!==process.getuid()||st.nlink!==1)throw Error('Unsafe application registry');}catch(e){if(e.code!=='ENOENT')throw e;}
  const database=new DatabaseSync(path);
  try{
   database.exec('PRAGMA busy_timeout=2000; CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, data TEXT NOT NULL); BEGIN IMMEDIATE;');
   const row=database.prepare('SELECT data FROM owner WHERE id=1').get();
   if(row&&stillAlive(JSON.parse(row.data).identity))throw Error('Another Agency Studio owns this Vault runtime registry');
   database.prepare('INSERT OR REPLACE INTO owner(id,data) VALUES (1,?)').run(JSON.stringify({token:ownerToken,identity:identity(process.pid)}));
   database.exec('COMMIT;');db=database;
  }catch(e){try{database.exec('ROLLBACK');}catch{}database.close();throw e;}
  for(const record of records())if(activeStates.has(record.state))await save(record,{state:'interrupted',url:null,health:'Previous Studio session ended; no process was adopted or signalled.'});
  timer=setInterval(()=>{if(!closed&&!tickQueued){tickQueued=true;void serialized(tick).catch(()=>{}).finally(()=>{tickQueued=false;});}},intervalMs);timer.unref();
 }
 const ensure=()=>opening??=initialize().catch(e=>{opening=null;throw e;});
 async function finish(key,handle){
  if(live.get(key)!==handle)return;
  live.delete(key);
  const rec=getRecord(key);
  if(!rec)return;
  const state=handle.resultState??(handle.failure?'failed':'exited');
  await save(rec,{state,url:null,health:handle.message||handle.failure||'Application process exited',stoppedAt:now()});
  // Runtime output is discarded only when its session leader has exited.
  // Never remove the validated source or release artifacts.
  if(handle.copy&&handle.resultState==='stopped')await rm(handle.copy,{recursive:true,force:true}).catch(()=>{});
 }
 async function stopOwned(key,state='stopped',message='Stopped by Studio'){
  const handle=live.get(key);
  if(!handle)throw Error('No live owned supervisor; refusing to signal a registry PID');
  const rec=getRecord(key);
  handle.resultState=state;handle.message=message;
  await save(rec,{state:'stopping',url:null,health:'Stopping owned application session'});
  if(!handle.exited){
   try{handle.child.send({action:'stop'},error=>{if(error)handle.failure=error.message;});}catch(e){handle.failure=e.message;}
   await Promise.race([handle.done,delay(4000)]);
  }
  if(!handle.exited){await save(rec,{state:'stop-failed',url:null,health:'Supervisor did not exit; no unrelated process was signalled'});throw Error('Owned supervisor did not exit; retry stop or close Studio');}
  await finish(key,handle);return getRecord(key);
 }
 async function tick(){
  if(!db)return;
  for(const [key,handle] of live){
   if(handle.exited){await finish(key,handle);continue;}
   const rec=getRecord(key);
   if(rec.state==='stopping'||rec.state==='stop-failed')continue;
   let ownership;
   try{ownership=await listenerOwnership(handle.identity,rec.port);}catch(e){
    if(rec.health!=='Could not verify listener ownership')await save(rec,{state:'unhealthy',url:null,health:'Could not verify listener ownership'});
    continue;
   }
   if(ownership==='unsafe-bind'){await stopOwned(key,'failed','Application did not bind exclusively to IPv4 loopback');continue;}
   let healthy=false;
   try{healthy=ownership==='owned'&&await httpHealth(rec.port,rec.plan.healthPath)&&await listenerOwnership(handle.identity,rec.port)==='owned';}
   catch{if(rec.health!=='Could not verify listener ownership')await save(rec,{state:'unhealthy',url:null,health:'Could not verify listener ownership'});continue;}
   if(handle.exited){await finish(key,handle);continue;}
   if(healthy){
    handle.ready=true;
    if(rec.state!=='running')await save(rec,{state:'running',url:'http://127.0.0.1:'+rec.port+'/',health:'Owned listener · HTTP healthy'});
   }else if(!handle.ready&&Date.now()-handle.started>startupMs){
    await stopOwned(key,'failed',ownership==='foreign'?'Allocated port was taken by an unrelated listener':'Application did not become healthy on its allocated port'); 
   }else if(handle.ready&&rec.state!=='unhealthy'){
    await save(rec,{state:'unhealthy',url:null,health:'Owned HTTP endpoint is not healthy'});
   }
  }
  for(const rec of records())if(rec.syncError)await save(rec);
 }
 async function launch(job,candidate){
  const key=missionKey(job.id,job.digest),previous=getRecord(key);
  if(live.has(key))throw Error('Application already has an owned session');
  if(stillAlive(previous?.supervisorIdentity))throw Error('Previous supervisor may still be alive; refusing to launch a duplicate');
  if(live.size>=8)throw Error('Runtime capacity reached (8 applications)');
  const plan=(await discoverApplications(job,root)).find(p=>p.id===candidate);
  if(!plan)throw Error('Entry point changed or is unsupported; discover again');
  const workspace=await validatedWorkspace(job,root);
  const source=plan.project==='.'?workspace:join(workspace,plan.project);
  const copy=await mkdtemp(join(stateDir,'run-'));
  let handle,rec={key,id:job.id,digest:job.digest,title:String(job.title??'Mission').slice(0,200),plan,copy,state:'starting',url:null,port:null,health:'Preparing independent application copy',startedAt:now(),updatedAt:now()};
  try{
   await save(rec);
   const cwd=join(copy,'project');await copyApplication(source,cwd);
   const home=await privateDir(join(copy,'home'));const tmp=await privateDir(join(copy,'tmp'));
   const port=await allocatePort();const [command,...args]=launchCommand(plan,cwd,port);
   const env={PATH:process.env.PATH||'/usr/local/bin:/usr/bin:/bin',HOME:home,TMPDIR:tmp,LANG:process.env.LANG||'C.UTF-8',PORT:String(port),HOST:'127.0.0.1',PYTHONUNBUFFERED:'1',PYTHONDONTWRITEBYTECODE:'1',BROWSER:'none'};
   const child=fork(supervisor,[],{detached:true,cwd,env,execArgv:[],stdio:['ignore','pipe','pipe','ipc']});
   handle={child,copy,identity:null,started:Date.now(),exited:false,ready:false};
   handle.done=new Promise(resolve=>{
    child.once('exit',(code,signal)=>{handle.exited=true;handle.failure??='Supervisor exited ('+(code??signal)+')';resolve();void serialized(()=>finish(key,handle)).catch(()=>{});});
    child.once('error',e=>{handle.failure=e.message;if(!child.pid){handle.exited=true;resolve();void serialized(()=>finish(key,handle)).catch(()=>{});}});
   });
   child.stdout?.resume();child.stderr?.resume(); // drain bounded-memory output
   child.on('message',m=>{if(m?.type==='exit')handle.failure=m.error||'Application exited ('+(m.code??m.signal??'unknown')+')';});
   live.set(key,handle);
   handle.identity=identity(child.pid);
   if(!handle.identity||handle.identity.group!==child.pid||handle.identity.session!==child.pid)throw Error('Could not establish dedicated runtime session');
   await save(rec,{port,supervisorIdentity:handle.identity,health:'Waiting for owned HTTP listener'});
   await new Promise((resolve,reject)=>child.send({action:'start',command,args,cwd,env},e=>e?reject(e):resolve()));
   return publicRecord(rec);
  }catch(e){
   if(handle){
    try{await stopOwned(key,'failed',e.message);}catch{}
   }else{await rm(copy,{recursive:true,force:true}).catch(()=>{});await save(rec,{state:'failed',url:null,health:e.message});}
   throw e;
  }
 }
 return {
  async status(){return serialized(async()=>{if(closed)throw Error('Runtime manager closed');await ensure();return {applications:records().map(publicRecord)};});},
  async discover(job){return serialized(async()=>{if(closed)throw Error('Runtime manager closed');await ensure();return {candidates:await discoverApplications(job,root),application:publicRecord(getRecord(missionKey(job.id,job.digest))??{})};});},
  async action(body,job){return serialized(async()=>{
   if(closed)throw Error('Runtime manager closed');await ensure();
   const key=missionKey(body?.id,body?.digest);
   if(body.confirm!==true)throw Error('Explicit runtime action confirmation required');
   if(body.action==='stop')return publicRecord(await stopOwned(key));
   if(!job||missionKey(job.id,job.digest)!==key)throw Error('Mission not found');
   if(body.action==='launch')return launch(job,body.candidate);
   if(body.action==='restart'){
    const prior=getRecord(key);if(!prior)throw Error('Application is not registered');
    if(body.candidate!==prior.plan.id)throw Error('Restart requires the registered entry point');
    // Validate before stopping a working application.
    if(!(await discoverApplications(job,root)).some(p=>p.id===body.candidate))throw Error('Registered entry point no longer available');
    if(live.has(key))await stopOwned(key);
    return launch(job,body.candidate);
   }
   throw Error('Unknown runtime action');
  });},
  close(){closed=true;clearInterval(timer);return serialized(async()=>{
   clearInterval(timer);if(!db)return;
   for(const key of [...live.keys()])try{await stopOwned(key);}catch{const handle=live.get(key);if(handle?.child.connected)handle.child.disconnect();}
   try{const row=db.prepare('SELECT data FROM owner WHERE id=1').get();if(row&&JSON.parse(row.data).token===ownerToken)db.prepare('DELETE FROM owner WHERE id=1').run();}
   finally{db.close();db=null;}
  });}
 };
}
