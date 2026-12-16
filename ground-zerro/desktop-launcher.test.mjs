// Batch 81 — dependency-free desktop install, private IPC, and handoff tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,rm,stat,lstat,symlink,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createDesktopHandoff,desktopSessionResponse} from './desktop-handoff.mjs';
import {createDesktopControl,desktopSocketPath,desktopLaunchURL,validateDesktopLaunchURL,requestDesktopURL,waitForDesktopURL,RUNTIME_NAME} from './desktop-control.mjs';
import {installStudioLauncher,desktopInstallPaths} from './desktop-install.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
async function fixture(t,prefix='g081-'){
 const dir=await mkdtemp(join(tmpdir(),prefix));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;
}
test('desktop handoff expires, is single-use, and bounds pending grants',()=>{
 let now=100;
 const handoff=createDesktopHandoff({ttlMs:1000,maxPending:2,clock:()=>now});
 const a=handoff.issue(),b=handoff.issue();
 assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);
 assert.throws(()=>handoff.issue(),/Too many/);
 assert.equal(handoff.redeem('bad'),false);
 assert.equal(handoff.redeem(a),true);
 assert.equal(handoff.redeem(a),false);
 const c=handoff.issue();now=1100;
 assert.equal(handoff.redeem(b),false);assert.equal(handoff.redeem(c),false);
 const d=handoff.issue();handoff.clear();assert.equal(handoff.redeem(d),false);
});

test('launcher generates private XDG files, terminal-free menu actions, and preserves preferences',async t=>{
 const home=await fixture(t,'g081-install-');
 const env={XDG_DATA_HOME:join(home,'GNOME data %'),XDG_CONFIG_HOME:join(home,'config $ user'),XDG_STATE_HOME:join(home,'state'),
  G0_PROJECT_REGISTRY:join(home,'existing registry'),G0_CONTINUITY_REGISTRY:join(home,'existing continuity')};
 const result=await installStudioLauncher({root,env,home});
 const p=result.paths;
 const entry=await readFile(p.entry,'utf8'),unit=await readFile(p.unit,'utf8');
 assert.match(entry,/\nTerminal=false\n/);assert.match(entry,/Actions=Journals;Stop;/);
 assert.match(entry,/\[Desktop Action Journals\]/);assert.match(entry,/\[Desktop Action Stop\]/);
 assert(entry.includes('Exec="'+p.open.replaceAll('%','%%')+'" open'));
 assert.match(unit,/RuntimeDirectoryMode=0700/);assert.match(unit,/UMask=0077/);
 assert.match(unit,/RuntimeDirectory=promptworks-agency-studio/);
 assert.doesNotMatch(unit,/\[Install\]/);
 assert.match(await readFile(p.open,'utf8'),/desktop-launcher\.mjs/);
 assert.match(await readFile(p.serviceWrapper,'utf8'),/desktop-studio-service\.mjs/);
 assert.deepEqual(await readFile(p.icon),await readFile(join(root,'assets','agency-studio-launcher.png')));
 assert.equal((await stat(p.config)).mode&0o777,0o600);
 assert.equal((await stat(p.open)).mode&0o777,0o755);
 assert.equal((await stat(result.config.stateDirectory)).mode&0o777,0o700);
 const oldCli=join(dirnameForTest(p.entry),'prompt-works.desktop');
 await writeFile(oldCli,'Existing CLI menu remains untouched');
 await writeFile(join(result.config.stateDirectory,'preserve.txt'),'local records');
 const {G0_PROJECT_REGISTRY,G0_CONTINUITY_REGISTRY,...nextEnv}=env;
 const upgraded=await installStudioLauncher({root,env:nextEnv,home});
 assert.deepEqual(upgraded.config,result.config);
 assert.equal(await readFile(oldCli,'utf8'),'Existing CLI menu remains untouched');
 assert.equal(await readFile(join(upgraded.config.stateDirectory,'preserve.txt'),'utf8'),'local records');
 // Use the real freedesktop validator when available, not a mock.
 const checked=spawnSync('/usr/bin/desktop-file-validate',[p.entry],{encoding:'utf8'});
 if(checked.error?.code!=='ENOENT')assert.equal(checked.status,0,checked.stderr||checked.stdout);
});
function dirnameForTest(path){return path.slice(0,path.lastIndexOf('/'));}
test('installer refuses to replace unmanaged or symlinked launcher destinations',async t=>{
 const home=await fixture(t);
 const env={XDG_DATA_HOME:join(home,'data'),XDG_CONFIG_HOME:join(home,'config'),XDG_STATE_HOME:join(home,'state')};
 const p=desktopInstallPaths(env,home);
 await mkdir(dirnameForTest(p.entry),{recursive:true});await writeFile(p.entry,'other desktop file');
 await assert.rejects(installStudioLauncher({root,env,home}),/Unmanaged/);
 assert.equal(await readFile(p.entry,'utf8'),'other desktop file');
 await rm(p.entry);await writeFile(join(home,'private'),'untouched');await symlink(join(home,'private'),p.entry);
 await assert.rejects(installStudioLauncher({root,env,home}),/Unsafe/);
 assert.equal(await readFile(join(home,'private'),'utf8'),'untouched');
});
test('private socket launches home and journals without duplicate server ports or credential URLs',async t=>{
 const base=await fixture(t,'dc-');
 const path=desktopSocketPath(base);
 await mkdir(join(base,RUNTIME_NAME),{mode:0o700});
 const handoff=createDesktopHandoff();
 let control;
 try{control=await createDesktopControl({socketPath:path,port:34567,handoff});}
 catch(error){
  if(process.env.G0_SANDBOX_IPC_UNAVAILABLE==='1'&&error.code==='EPERM'){
   t.skip('Current workspace sandbox disallows Unix socket bind; rerun without G0_SANDBOX_IPC_UNAVAILABLE on Linux desktop');return;
  }
  throw error;
 }
 t.after(()=>control.close());
 assert.equal((await lstat(path)).mode&0o777,0o600);
 const home=await requestDesktopURL(path,'home'),journals=await waitForDesktopURL(path,'journalsPanel');
 assert.match(home,/^http:\/\/127\.0\.0\.1:34567\/#desktop=[a-f0-9]{64}&view=home$/);
 assert.match(journals,/&view=journalsPanel$/);
 assert.notEqual(home,journals);
 assert.throws(()=>validateDesktopLaunchURL('https://remote.example/#desktop='+'a'.repeat(64)+'&view=home','home'));
 assert.throws(()=>validateDesktopLaunchURL(home,'journalsPanel'));
 await assert.rejects(requestDesktopURL(path,'stop'));
 await control.close();
 await assert.rejects(lstat(path),{code:'ENOENT'});
});
test('control socket rejects public runtime directories',async t=>{
 const base=await fixture(t,'dc-');const dir=join(base,RUNTIME_NAME);await mkdir(dir,{mode:0o755});await chmod(dir,0o755);
 await assert.rejects(createDesktopControl({socketPath:desktopSocketPath(base),port:12345,handoff:createDesktopHandoff()}),/Unsafe/);
});
test('real loopback HTTP exchange rejects wrong origins, invalid codes and replay',async t=>{
 const handoff=createDesktopHandoff(),token=randomBytes(32).toString('hex');
 const server=createServer((req,res)=>{
  // Same response function used by the real opt-in Studio route.
  const reply=desktopSessionResponse(req,{port:server.address().port,token,handoff});
  res.writeHead(reply.status,{'content-type':'application/json','cache-control':'no-store'});
  res.end(JSON.stringify(reply.body));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const origin='http://127.0.0.1:'+server.address().port;
 const code=handoff.issue();
 const request=(opts={})=>fetch(origin+'/desktop-session',{method:'POST',...opts,headers:{origin,authorization:'Desktop '+code,...opts.headers}});
 assert.equal((await request({method:'GET'})).status,405);
 assert.equal((await request({headers:{origin:'https://foreign.example'}})).status,403);
 assert.equal((await request({headers:{'sec-fetch-site':'cross-site'}})).status,403);
 assert.equal((await request({headers:{authorization:'Bearer '+token}})).status,401);
 assert.equal((await request({body:'invalid body'})).status,400);
 const success=await request();assert.equal(success.status,200);assert.equal(success.headers.get('cache-control'),'no-store');
 assert.deepEqual(await success.json(),{token});
 const replay=await request();assert.equal(replay.status,401);assert.equal((await replay.json()).token,undefined);
});

test('desktop URL construction is restricted to loopback, a valid port, and fixed routes',()=>{
 const code='a'.repeat(64),url=desktopLaunchURL(45123,code,'home');
 assert.equal(validateDesktopLaunchURL(url,'home'),url);
 for(const port of [0,65536,-1,1.5])assert.throws(()=>desktopLaunchURL(port,code,'home'));
 assert.throws(()=>desktopLaunchURL(42,'token','home'));
 assert.throws(()=>desktopLaunchURL(42,code,'connection'));
 assert.throws(()=>validateDesktopLaunchURL(url.replace('127.0.0.1','localhost'),'home'));
 assert.throws(()=>validateDesktopLaunchURL(url.replace('/#','/?token=x#'),'home'));
});

test('upgrade from a different extracted release rewrites both launcher targets',async t=>{
 const home=await fixture(t), env={XDG_DATA_HOME:join(home,'data'),XDG_CONFIG_HOME:join(home,'config'),XDG_STATE_HOME:join(home,'state')};
 const oldRoot=join(home,'old release'),newRoot=join(home,'new release');
 for(const dir of [oldRoot,newRoot]){
  await mkdir(join(dir,'assets'),{recursive:true});
  await writeFile(join(dir,'package.json'),JSON.stringify({version:dir===oldRoot?'5.30.0-alpha.2':'5.30.0-alpha.7'}));
  await writeFile(join(dir,'assets','agency-studio-launcher.png'),await readFile(join(root,'assets','agency-studio-launcher.png')));
 }
 const old=await installStudioLauncher({root:oldRoot,env,home});
 const next=await installStudioLauncher({root:newRoot,env,home});
 for(const key of ['open','serviceWrapper']){
  const content=await readFile(next.paths[key],'utf8');
  assert(content.includes(newRoot));assert(!content.includes(oldRoot));
 }
 assert.deepEqual(next.config,old.config);
 assert.match(await readFile(next.paths.entry,'utf8'),/v5\.30\.0-alpha\.7/);
});
