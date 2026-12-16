import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, link, readFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {SecretBroker, ScopedWorkspace} from '../src/agency/security-controls.js';
test('deleted secrets cannot inherit old grants when recreated', async()=>{
 const b=new SecretBroker(); b.set('key','old'); b.grant('worker','key');
 assert.equal(b.delete('key'),true); b.set('key','new');
 await assert.rejects(b.use('worker','key',x=>x),/denied/);
 b.grant('worker','key'); assert.equal(await b.use('worker','key',x=>x),'new');
});
test('workspace denies hard-linked files',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'pw-scope-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(join(dir,'original'),'private'); await link(join(dir,'original'),join(dir,'alias'));
 const w=new ScopedWorkspace(dir,{paths:['alias']}); await assert.rejects(w.read('alias'),/denied/);
});
test('OAuth writer rejects hard-linked lock without modifying target',async t=>{
 const home=await mkdtemp(join(tmpdir(),'pw-auth-'));t.after(()=>rm(home,{recursive:true,force:true}));
 const dir=join(home,'.prompt-works');await mkdir(dir,{mode:0o700});
 const target=join(home,'target');await writeFile(target,'untouched',{mode:0o600});await link(target,join(dir,'oauth-writer.db'));
 const r=spawnSync(process.execPath,['--input-type=module','-e',"import {saveOAuth} from './src/auth/store.js';saveOAuth({access_token:'dummy'})"],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8'});
 assert.notEqual(r.status,0);assert.match(r.stderr,/Unsafe OAuth writer lock/);assert.equal(await readFile(target,'utf8'),'untouched');
});
