// Batch 46: isolated, benign project lifecycle integration tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
import {syncObsidian} from './obsidian-sync.mjs';
import {journalsReport} from './journals-report.mjs';
import {readJournal} from './journal-intake.mjs';
const catalog=createAgentCatalog(defaultAgentProfiles());
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'g046-'));
 const config={registry:join(root,'registry'),continuity:join(root,'continuity')};
 const source=join(root,'Prompt Works Journals.md');
 const original='## Desktop notebook\nDevelop a Manjaro desktop notebook. PRIVATE_BODY_46\n';
 await writeFile(source,original);
 t.after(()=>rm(root,{recursive:true,force:true}));
 async function session(fn){const r=await openProjectRegistry(config.registry);try{const c=await openProjectContinuity(config.continuity);try{return await fn(r,c);}finally{await c.close();}}finally{await r.close();}}
 return {root,config,source,original,session};
}
test('journal to persistent checkpoint to snapshot and Studio report',async t=>{
 const f=await fixture(t);
 const note=await f.session(async(r,c)=>{
  assert.equal((await readJournal(f.root)).entries.length,1);
  await r.ingest(f.original);const p=r.list()[0];await c.register(p,catalog);
  await c.resume(p,catalog);await c.checkpoint(p,catalog,'scope','PRIVATE_CHECKPOINT_46');
  return (await syncObsidian(f.root,r,c)).results[0].note;
 });
 const report=await journalsReport(f.config);assert.equal(report.status,'loaded');
 const p=report.projects[0];assert.equal(p.continuityStatus,'current');assert.equal(p.progress.checkpoints[0].taskId,'scope');assert.equal(p.authorized,false);
 assert.ok(p.tasks.every(t=>t.authorized===false));assert.ok(!JSON.stringify(report).includes('PRIVATE_BODY_46'));assert.ok(!JSON.stringify(report).includes('PRIVATE_CHECKPOINT_46'));
 assert.match(await readFile(join(f.root,note),'utf8'),/PRIVATE_CHECKPOINT_46/);
 assert.equal(await readFile(f.source,'utf8'),f.original);
 await f.session(async(r,c)=>{assert.equal((await syncObsidian(f.root,r,c)).results[0].status,'unchanged');});
});
test('revision changes invalidate continuity across reporting and synchronization',async t=>{
 const f=await fixture(t);await f.session(async(r,c)=>{await r.ingest(f.original);await c.register(r.list()[0],catalog);});
 const revised=f.original+'Add offline notes.\n';await writeFile(f.source,revised);
 await f.session(async(r,c)=>{assert.equal((await syncObsidian(f.root,r,c)).results[0].status,'source-missing-or-stale');await r.ingest(revised);const result=(await syncObsidian(f.root,r,c)).results[0];assert.equal(result.continuityStatus,'stale');});
 const report=await journalsReport(f.config);assert.equal(report.projects[0].revision,2);assert.equal(report.projects[0].continuityStatus,'stale');assert.equal(report.projects[0].progress,null);
});

test('conflicting journal entries preserve committed records and snapshots',async t=>{
 const f=await fixture(t);
 await f.session(async(r,c)=>{
  await r.ingest(f.original);
  const a=(await syncObsidian(f.root,r,c)).results[0];
  const snapshot=join(f.root,a.note), before=await readFile(snapshot);
  const registry=join(f.config.registry,'projects.json'), committed=await readFile(registry);
  const conflict=f.original+'## Desktop notebook\nDifferent scope.\n';
  await writeFile(f.source,conflict);
  assert.ok((await r.ingest(conflict)).every(e=>e.status==='conflict'));
  assert.equal((await syncObsidian(f.root,r,c)).results[0].status,'source-missing-or-stale');
  assert.deepEqual(await readFile(registry),committed);
  assert.deepEqual(await readFile(snapshot),before);
  assert.equal(await readFile(f.source,'utf8'),conflict);
 });
});
test('revision snapshots preserve historical bytes and exclude stale progress',async t=>{
 const f=await fixture(t);
 await f.session(async(r,c)=>{
  await r.ingest(f.original);const p=r.list()[0];await c.register(p,catalog);
  await c.resume(p,catalog);await c.checkpoint(p,catalog,'scope','OLD_PRIVATE_CHECKPOINT');
  const a=(await syncObsidian(f.root,r,c)).results[0], path=join(f.root,a.note), before=await readFile(path);
  const revised=f.original+'Add a local notes view.\n';await writeFile(f.source,revised);await r.ingest(revised);
  const b=(await syncObsidian(f.root,r,c)).results[0];
  assert.equal(b.continuityStatus,'stale');assert.notEqual(a.note,b.note);
  assert.doesNotMatch(await readFile(join(f.root,b.note),'utf8'),/OLD_PRIVATE_CHECKPOINT/);
  assert.deepEqual(await readFile(path),before);
  assert.equal(r.list()[0].revisions[0].original,f.original);
  assert.equal(await readFile(f.source,'utf8'),revised);
 });
 const report=await journalsReport(f.config);assert.equal(report.projects[0].progress,null);
 assert.equal(report.projects[0].authorized,false);
});

test('edited generated snapshot remains untouched and reporting stays independent',async t=>{
 const f=await fixture(t);
 await f.session(async(r,c)=>{
  await r.ingest(f.original);
  const first=(await syncObsidian(f.root,r,c)).results[0];
  assert.equal(first.status,'created');
  const path=join(f.root,first.note);
  const edited='User annotation in generated note.\n';
  await writeFile(path,edited);
  const before=await readFile(join(f.config.registry,'projects.json'));
  const again=(await syncObsidian(f.root,r,c)).results[0];
  assert.equal(again.status,'conflict');
  assert.equal(again.note,first.note);
  assert.equal(await readFile(path,'utf8'),edited);
  assert.deepEqual(await readFile(join(f.config.registry,'projects.json')),before);
  assert.equal(await readFile(f.source,'utf8'),f.original);
 });
 const report=await journalsReport(f.config);
 assert.equal(report.status,'loaded');
 assert.equal(report.projects[0].revision,1);
 assert.equal(report.authorized,false);
 assert.doesNotMatch(JSON.stringify(report),/User annotation in generated note/);
});

test('current continuity report excludes private checkpoint notes and preserves both registries',async t=>{
 const f=await fixture(t);
 await f.session(async(r,c)=>{
  await r.ingest(f.original);const p=r.list()[0];await c.register(p,catalog);
  await c.resume(p,catalog);await c.checkpoint(p,catalog,'scope','B77_PRIVATE_FIXTURE_NOTE');
 });
 const paths=[join(f.config.registry,'projects.json'),join(f.config.continuity,'continuity.json')];
 const before=await Promise.all(paths.map(p=>readFile(p)));
 const report=await journalsReport(f.config);
 assert.equal(report.status,'loaded');assert.equal(report.authorized,false);
 const project=report.projects[0];assert.equal(project.authorized,false);
 assert.equal(project.continuityStatus,'current');assert.equal(project.progress.checkpoints.length,1);
 assert.deepEqual(Object.keys(project.progress.checkpoints[0]).sort(),['at','taskId']);
 assert.doesNotMatch(JSON.stringify(report),/B77_PRIVATE_FIXTURE_NOTE/);
 assert.deepEqual(await Promise.all(paths.map(p=>readFile(p))),before);
});
