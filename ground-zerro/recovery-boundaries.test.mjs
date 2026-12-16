// Batch 59: defensive reporting checks using disposable local fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
import {journalsReport} from './journals-report.mjs';
const unavailable={status:'unavailable',projects:[],authorized:false};
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'g059-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const config={registry:join(root,'projects'),continuity:join(root,'continuity')};
 const r=await openProjectRegistry(config.registry);
 try{
  await r.ingest('## Desktop notebook\nPrivate notebook body.');
  const c=await openProjectContinuity(config.continuity);
  try{await c.register(r.list()[0],createAgentCatalog(defaultAgentProfiles()));}finally{await c.close();}
 }finally{await r.close();}
 return config;
}
test('locked continuity hides report and releases project lock',async t=>{
 const config=await fixture(t),c=await openProjectContinuity(config.continuity);
 try{
  assert.deepEqual(await journalsReport(config),unavailable);
  await assert.rejects(access(join(config.registry,'projects.json.lock')),{code:'ENOENT'});
  await access(join(config.continuity,'continuity.json.lock'));
 }finally{await c.close();}
 assert.equal((await journalsReport(config)).status,'loaded');
});
test('corrupt continuity is preserved and report fails closed',async t=>{
 const config=await fixture(t),path=join(config.continuity,'continuity.json');
 const before=await readFile(path);await writeFile(path,'{"partial":');
 assert.deepEqual(await journalsReport(config),unavailable);
 assert.equal(await readFile(path,'utf8'),'{"partial":');
 for(const [dir,file] of [[config.registry,'projects.json'],[config.continuity,'continuity.json']])await assert.rejects(access(join(dir,file+'.lock')),{code:'ENOENT'});
 await writeFile(path,before);
 assert.equal((await journalsReport(config)).status,'loaded');
});
test('report without continuity does not expose progress or grant authority',async t=>{
 const config=await fixture(t),report=await journalsReport({registry:config.registry});
 assert.equal(report.status,'loaded');assert.equal(report.authorized,false);
 assert.equal(report.projects[0].continuityStatus,'missing');assert.equal(report.projects[0].progress,null);
 assert.equal(report.projects[0].authorized,false);
});
