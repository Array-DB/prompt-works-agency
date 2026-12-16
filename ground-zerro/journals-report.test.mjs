import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {journalsReport} from './journals-report.mjs';
test('journals disabled without configuration',async()=>assert.equal((await journalsReport()).status,'not-configured'));
test('journals report preserves registry and omits original text',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'journals45-'));try{
 const r=await openProjectRegistry(dir);try{await r.ingest('# Desktop project\nPrivate original text');}finally{await r.close();}
 const before=await readFile(join(dir,'projects.json'),'utf8');const report=await journalsReport({registry:dir});
 assert.equal(report.status,'loaded');assert.equal(report.projects.length,1);assert.equal(report.projects[0].authorized,false);assert.ok(report.projects[0].tasks.length);assert.ok(!JSON.stringify(report).includes('Private original text'));assert.equal(await readFile(join(dir,'projects.json'),'utf8'),before);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('locked registry fails closed',async()=>{const dir=await mkdtemp(join(tmpdir(),'journals45-'));try{const r=await openProjectRegistry(dir);try{assert.equal((await journalsReport({registry:dir})).status,'unavailable');}finally{await r.close();}}finally{await rm(dir,{recursive:true,force:true});}});

test('report mutations cannot alter committed records or subsequent reports',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'journals71-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const r=await openProjectRegistry(dir);
 try{await r.ingest('## Desktop notebook\nPrivate fixture body.');}finally{await r.close();}
 const path=join(dir,'projects.json'),before=await readFile(path);
 const config={registry:dir},baseline=await journalsReport(config),modified=await journalsReport(config);
 assert.equal(baseline.status,'loaded');
 modified.authorized=true;modified.projects[0].authorized=true;
 modified.projects[0].tasks[0].authorized=true;modified.projects[0].history.length=0;
 assert.deepEqual(await journalsReport(config),baseline);
 assert.deepEqual(await readFile(path),before);
});
