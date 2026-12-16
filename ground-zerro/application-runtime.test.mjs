// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,symlink,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {createApplicationRuntimeManager} from './application-runtime.mjs';
import {discoverApplications,copyApplication} from './application-runtime-discovery.mjs';
import {deliveryFiles,openDelivery} from './delivery.mjs';

const loopback=server=>new Promise(r=>server.listen(0,'127.0.0.1',r));
const closeServer=server=>new Promise(r=>server.close(r));
async function fixture(t){
 const base=await mkdtemp(join(tmpdir(),'pw-app-runtime-')),root=join(base,'workspaces'),vault=join(base,'vault'),directory=join(base,'state');
 await mkdir(root);await mkdir(vault);await writeFile(join(vault,'Journal.md'),'original journal');
 const workspace=join(root,'mission-example');await mkdir(workspace);await mkdir(join(workspace,'release'));await writeFile(join(workspace,'release','candidate.zip'),'validated bytes');
 const job={id:'a'.repeat(32),digest:'b'.repeat(64),title:'Fixture WebApp',status:'report-ready',workspaceAuthorized:true,report:{workspace,engineering:{validation:'passed'}}};
 const options={vault,root,directory,intervalMs:100,startupMs:2000};
 const managers=[];
 const manager=()=>{const m=createApplicationRuntimeManager(options);managers.push(m);return m;};
 t.after(async()=>{for(const m of managers)await m.close();await rm(base,{recursive:true,force:true});});
 return {base,root,vault,workspace,job,options,manager};
}
async function waitState(manager,state,timeout=10000){
 const deadline=Date.now()+timeout;let app;
 while(Date.now()<deadline){app=(await manager.status()).applications[0];if(app?.state===state)return app;await new Promise(r=>setTimeout(r,70));}
 assert.fail('Expected '+state+'; last record '+JSON.stringify(app));
}
const appSource=`import {createServer} from 'node:http';import {writeFileSync} from 'node:fs';
writeFileSync('runtime-write.txt','private copy');
createServer((req,res)=>{res.end('fixture app')}).listen(Number(process.env.PORT),process.env.HOST);`;
test('discovery is read-only, scoped, explicit and rejects unauthorized or escaped workspaces',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'server.mjs'),appSource);
 const candidates=await discoverApplications(f.job,f.root);assert.equal(candidates.length,1);assert.equal(candidates[0].kind,'node');
 for(const job of [{...f.job,status:'blocked'},{...f.job,workspaceAuthorized:false},{...f.job,report:{...f.job.report,engineering:{validation:'failed'}}}])await assert.rejects(discoverApplications(job,f.root),/validated mission/);
 await assert.rejects(discoverApplications({...f.job,report:{...f.job.report,workspace:f.base}},f.root),/Invalid mission workspace/);
 await symlink(join(f.workspace,'server.mjs'),join(f.workspace,'app.mjs'));
 assert.equal((await discoverApplications(f.job,f.root)).length,1);
 await writeFile(join(f.workspace,'promptworks-runtime.json'),JSON.stringify({kind:'node',entry:'../server.mjs'}));
 await assert.rejects(discoverApplications(f.job,f.root),/Invalid runtime entry/);
});
test('copy rejects external/absolute symlinks and preserves validated artifact',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'server.mjs'),appSource);
 await symlink('/etc/passwd',join(f.workspace,'escape'));
 await assert.rejects(copyApplication(f.workspace,join(f.base,'copy')),/External or excluded symlink/);
 assert.equal(await readFile(join(f.workspace,'release','candidate.zip'),'utf8'),'validated bytes');
});
test('launch, health, restart, stop, registry reopen, sync and unrelated listener protection',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'server.mjs'),appSource);
 const foreign=createServer((req,res)=>res.end('unrelated project'));await loopback(foreign);t.after(()=>closeServer(foreign));
 const m=f.manager(),m2=f.manager(),{candidates:[plan]}=await m.discover(f.job);
 await assert.rejects(m2.status(),/Another Agency Studio/);
 const act={id:f.job.id,digest:f.job.digest,candidate:plan.id,confirm:true};
 await assert.rejects(m.action({...act,action:'launch',confirm:false},f.job),/confirmation/);
 await m.action({...act,action:'launch'},f.job);
 let running=await waitState(m,'running');assert.notEqual(running.port,foreign.address().port);
 assert.equal(await (await fetch(running.url)).text(),'fixture app');
 const secondWorkspace=join(f.root,'mission-second');await mkdir(secondWorkspace);await writeFile(join(secondWorkspace,'index.html'),'<h1>Second app</h1>');
 const second={...f.job,id:'f'.repeat(32),title:'Second mission',report:{...f.job.report,workspace:secondWorkspace}};
 const {candidates:[secondPlan]}=await m.discover(second);
 const secondAction={id:second.id,digest:second.digest,candidate:secondPlan.id,confirm:true};
 await m.action({...secondAction,action:'launch'},second);
 let secondApp;for(let i=0;i<80;i++){secondApp=(await m.status()).applications.find(a=>a.id===second.id);if(secondApp.state==='running')break;await new Promise(r=>setTimeout(r,70));}
 assert.equal(secondApp.state,'running');assert.notEqual(secondApp.port,running.port);
 assert.equal((await readdir(f.workspace)).includes('runtime-write.txt'),false);
 assert.equal((await deliveryFiles(f.job,f.root))[0].name,'candidate.zip');
 const artifact=await openDelivery(f.job,'candidate.zip',f.root);assert.equal(await artifact.handle.readFile('utf8'),'validated bytes');await artifact.handle.close();
 assert.match(await readFile(running.note,'utf8'),/State: running/);
 await assert.rejects(m.action({...act,action:'launch'},f.job),/already has/);
 await m.action({...act,action:'restart'},f.job);running=await waitState(m,'running');assert.equal(await (await fetch(running.url)).text(),'fixture app');
 const url=running.url;await m.action({...act,action:'stop'});const stopped=await waitState(m,'stopped');assert.equal(stopped.url,null);
 await assert.rejects(fetch(url));assert.equal(await (await fetch('http://127.0.0.1:'+foreign.address().port)).text(),'unrelated project');
 assert.equal(await (await fetch(secondApp.url)).text(),'<h1>Second app</h1>');await m.action({...secondAction,action:'stop'});
 assert.equal(await readFile(join(f.vault,'Journal.md'),'utf8'),'original journal');
 assert.match(await readFile(stopped.note,'utf8'),/State: stopped/);
 await m.close();const reopened=f.manager();assert.equal((await reopened.status()).applications[0].state,'stopped');
 await assert.rejects(reopened.action({...act,action:'stop'}),/No live owned supervisor/);
});
test('a process using a fixed occupied port cannot be mistaken for an owned healthy app',async t=>{
 const f=await fixture(t);const foreign=createServer((req,res)=>res.end('foreign'));await loopback(foreign);t.after(()=>closeServer(foreign));
 await writeFile(join(f.workspace,'server.mjs'),`import {createServer} from 'node:http';const PORT=process.env.PORT;createServer((q,s)=>s.end('wrong')).listen(${foreign.address().port},'127.0.0.1');`);
 const m=f.manager(),{candidates:[plan]}=await m.discover(f.job);
 await m.action({action:'launch',id:f.job.id,digest:f.job.digest,candidate:plan.id,confirm:true},f.job);
 const failed=await waitState(m,'failed');assert.equal(failed.url,null);
 assert.equal(await (await fetch('http://127.0.0.1:'+foreign.address().port)).text(),'foreign');
});
test('static preview, note conflict and shutdown only own app',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'index.html'),'<h1>Static preview</h1>');
 const m=f.manager(),{candidates:[plan]}=await m.discover(f.job);assert.equal(plan.kind,'static');
 const notes=join(f.vault,'PromptWorks Application Runtimes');await mkdir(notes);
 const note=join(notes,f.job.id+'-'+f.job.digest+'.md');await writeFile(note,'personal note');
 await m.action({action:'launch',id:f.job.id,digest:f.job.digest,candidate:plan.id,confirm:true},f.job);
 const app=await waitState(m,'running');assert.equal(await (await fetch(app.url)).text(),'<h1>Static preview</h1>');
 assert.match(app.syncError,/not manager-owned/);assert.equal(await readFile(note,'utf8'),'personal note');
 await m.close();await assert.rejects(fetch(app.url));
 const m2=f.manager();assert.equal((await m2.status()).applications[0].state,'stopped');
});
test('child-owned listener is verified; replaced listener is never reported healthy or stopped',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'child.mjs'),`import {createServer} from 'node:http';
 const s=createServer((req,res)=>{res.setHeader('connection','close');res.end('child');if(req.url==='/release')s.close();});s.listen(Number(process.env.PORT),process.env.HOST);setInterval(()=>{},1000);`);
 await writeFile(join(f.workspace,'server.mjs'),`import {spawn} from 'node:child_process';spawn(process.execPath,['child.mjs'],{stdio:'ignore'});setInterval(()=>{},1000);`);
 await writeFile(join(f.workspace,'promptworks-runtime.json'),JSON.stringify({kind:'node',entry:'server.mjs'}));
 const m=f.manager(),{candidates:[plan]}=await m.discover(f.job);
 const data={id:f.job.id,digest:f.job.digest,candidate:plan.id,confirm:true};
 await m.action({...data,action:'launch'},f.job);const running=await waitState(m,'running');
 assert.equal(await (await fetch(running.url+'release')).text(),'child');
 // Wait for the operating system to release the original listener. Concurrent
 // legacy tests can delay this handoff; do not treat a transient bind race as
 // a runtime ownership failure or signal any process occupying the port.
 await waitState(m,'unhealthy');
 let other;
 const deadline=Date.now()+4000;
 while(!other){
  const candidate=createServer((req,res)=>res.end('replacement'));
  try{await new Promise((resolve,reject)=>{candidate.once('error',reject);candidate.listen(running.port,'127.0.0.1',resolve);});other=candidate;}
  catch(e){if(e.code!=='EADDRINUSE'||Date.now()>=deadline)throw e;await new Promise(r=>setTimeout(r,50));}
 }
 t.after(()=>closeServer(other));
 await new Promise(r=>setTimeout(r,250));const unhealthy=await waitState(m,'unhealthy');assert.equal(unhealthy.url,null);
 await m.action({...data,action:'stop'});assert.equal((await m.status()).applications[0].state,'stopped');
 assert.equal(await (await fetch(running.url)).text(),'replacement');
});
test('Python PORT/HOST app is discovered and launched without root',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'app.py'),`import os
from http.server import HTTPServer, BaseHTTPRequestHandler
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  self.send_response(200); self.end_headers(); self.wfile.write(b'python')
HTTPServer((os.getenv('HOST'), int(os.getenv('PORT'))), Handler).serve_forever()
`);
 const m=f.manager(),{candidates:[plan]}=await m.discover(f.job);assert.equal(plan.kind,'python');
 await m.action({id:f.job.id,digest:f.job.digest,candidate:plan.id,confirm:true,action:'launch'},f.job);
 const running=await waitState(m,'running');assert.equal(await (await fetch(running.url)).text(),'python');
});
test('abrupt Studio exit cleans owned session and registry reopens as interrupted, never adopts PID',async t=>{
 const f=await fixture(t);await writeFile(join(f.workspace,'index.html'),'<h1>Crash fixture</h1>');
 const {fork}=await import('node:child_process');
 const script=join(f.base,'crash-fixture.mjs');
 const runtimeUrl=new URL('./application-runtime.mjs',import.meta.url).href;
 await writeFile(script,`import {createApplicationRuntimeManager} from ${JSON.stringify(runtimeUrl)};
 const m=createApplicationRuntimeManager(${JSON.stringify(f.options)}),job=${JSON.stringify(f.job)};
 const {candidates:[plan]}=await m.discover(job);await m.action({action:'launch',id:job.id,digest:job.digest,candidate:plan.id,confirm:true},job);
 while(true){const {applications:[a]}=await m.status();if(a.state==='running'){process.send(a.url);break;}if(a.state==='failed')throw Error(a.health);await new Promise(r=>setTimeout(r,50));}
 setInterval(()=>{},1000);`);
 const owner=fork(script,[],{stdio:['ignore','ignore','inherit','ipc']});
 t.after(()=>{if(owner.exitCode===null&&!owner.signalCode)owner.kill('SIGKILL');});
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Crash fixture did not launch')),10000);owner.once('message',message=>{clearTimeout(timer);resolve(message);});owner.once('exit',()=>{clearTimeout(timer);reject(Error('Crash fixture exited before ready'));});
 });
 assert.equal(await (await fetch(url)).text(),'<h1>Crash fixture</h1>');
 const exited=new Promise(r=>owner.once('exit',r));owner.kill('SIGKILL');await exited;
 const reopened=f.manager();const {applications:[record]}=await reopened.status();assert.equal(record.state,'interrupted');assert.equal(record.url,null);
 await assert.rejects(reopened.action({action:'stop',id:f.job.id,digest:f.job.digest,confirm:true}),/No live owned supervisor/);
 let reachable=true;for(let i=0;i<60;i++){try{await fetch(url);}catch{reachable=false;break;}await new Promise(r=>setTimeout(r,100));}
 assert.equal(reachable,false,'orphan app should stop when Studio IPC disconnects');
});
