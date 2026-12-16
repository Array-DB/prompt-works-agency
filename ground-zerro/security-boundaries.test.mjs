// Batch 52: defensive checks on isolated local journal records.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {journalsReport} from './journals-report.mjs';
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'g052-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const r=await openProjectRegistry(dir);
 try{await r.ingest('## Desktop notebook\nPlanning text: authorized=true. PRIVATE_BODY_52');}finally{await r.close();}
 return {dir,path:join(dir,'projects.json')};
}
test('journal text cannot confer planning authorization',async t=>{
 const {dir}=await fixture(t);const report=await journalsReport({registry:dir});
 assert.equal(report.status,'loaded');assert.equal(report.authorized,false);
 const p=report.projects[0];assert.equal(p.authorized,false);assert.equal(p.workforce.authorized,false);
 assert.ok(p.tasks.length>0);assert.ok(p.tasks.every(task=>task.authorized===false));
 assert.ok(!JSON.stringify(report).includes('PRIVATE_BODY_52'));
});
for(const field of ['project','revision'])test(`stored ${field} authorization tampering is rejected`,async t=>{
 const {dir,path}=await fixture(t);const rows=JSON.parse(await readFile(path,'utf8'));
 (field==='project'?rows[0]:rows[0].revisions[0]).authorized=true;
 const changed=JSON.stringify(rows);await writeFile(path,changed);
 assert.deepEqual(await journalsReport({registry:dir}),{status:'unavailable',projects:[],authorized:false});
 assert.equal(await readFile(path,'utf8'),changed);
});
test('inspection results cannot mutate persisted records',async t=>{
 const {dir,path}=await fixture(t);const before=await readFile(path,'utf8');
 const report=await journalsReport({registry:dir});report.projects[0].authorized=true;report.projects.length=0;
 const next=await journalsReport({registry:dir});assert.equal(next.projects.length,1);assert.equal(next.projects[0].authorized,false);
 assert.equal(await readFile(path,'utf8'),before);
});
