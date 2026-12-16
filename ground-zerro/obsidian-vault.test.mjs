// Batch 80: fixture-only starter vault lifecycle; never uses a real user vault.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,mkdir,symlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {initializeObsidianVault,setupObsidianJournal,STARTER_FILES} from './obsidian-vault.mjs';
import {JOURNAL,readJournal} from './journal-intake.mjs';
import {journalsReport} from './journals-report.mjs';
import {openProjectContinuity} from './project-continuity.mjs';

async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'g0-obsidian-vault-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 return {root,vault:join(root,'Prompt Works G0 Journals'),registry:join(root,'registry'),continuity:join(root,'continuity')};
}

test('starter vault is a valid Markdown intake with linked templates and no phantom project',async t=>{
 const paths=await fixture(t);
 const result=await initializeObsidianVault(paths.vault);
 assert.equal(result.authorized,false);
 assert.equal(result.files.length,STARTER_FILES.length);
 assert(result.files.every(f=>f.status==='created'));
 const source=await readJournal(paths.vault);
 assert.equal(source.entries.length,2);
 assert(source.entries.every(e=>e.status==='candidate'&&e.authorized===false&&!e.title.includes('Untitled')));
 const home=await readFile(join(paths.vault,'Home.md'),'utf8');
 for(const name of ['Prompt Works Journals','Templates/Project Entry','Templates/Daily Review','Reviews/Review Log'])assert(home.includes('[['+name+']]'));
 assert((await readFile(join(paths.vault,'.obsidian/snippets/promptworks-journal.css'),'utf8')).includes('--pw-cyan'));
 assert.deepEqual(await readdir(join(paths.vault,'.obsidian')),['snippets']);
});

test('explicit setup registers real starter records and publishes existing immutable snapshots',async t=>{
 const paths=await fixture(t);
 const created=await setupObsidianJournal({...paths,snapshots:true});
 assert.equal(created.projects,2);
 assert.equal(created.authorized,false);
 assert.equal(created.snapshots.length,2);
 assert(created.snapshots.every(r=>r.status==='created'));
 const before=await readFile(join(paths.vault,JOURNAL));
 const overview=await journalsReport({registry:paths.registry,continuity:paths.continuity});
 assert.equal(overview.status,'loaded');
 assert.equal(overview.projects.length,2);
 assert(overview.projects.every(p=>p.authorized===false&&p.continuityStatus==='missing'));
 assert.deepEqual(await readFile(join(paths.vault,JOURNAL)),before);
 const generated=await readFile(join(paths.vault,created.snapshots[0].note),'utf8');
 assert.match(generated,/no execution authorization/);
 const original=await readFile(join(paths.registry,'projects.json'));
 const repeated=await setupObsidianJournal({...paths,snapshots:true});
 assert(repeated.files.every(f=>f.status==='preserved'));
 assert(repeated.changes.every(r=>r.status==='unchanged'));
 assert(repeated.snapshots.every(r=>r.status==='unchanged'));
 assert.deepEqual(await readFile(join(paths.registry,'projects.json')),original);
});

test('rerun preserves edited source, templates and generated-note conflicts while registering revisions',async t=>{
 const paths=await fixture(t);
 const first=await setupObsidianJournal({...paths,snapshots:true});
 const source=join(paths.vault,JOURNAL),home=join(paths.vault,'Home.md');
 const revised=(await readFile(source,'utf8')).replace('Improve project navigation and inspection.','Improve project navigation, inspection and filtering.');
 await writeFile(source,revised);
 await writeFile(home,'# My edited home\n');
 // The second project's unchanged snapshot is edited. It must not be overwritten.
 const edited=join(paths.vault,first.snapshots[1].note);
 await writeFile(edited,'My local edited snapshot\n');
 const second=await setupObsidianJournal({...paths,snapshots:true});
 assert.equal(second.projects,2);
 assert.deepEqual(second.changes.map(c=>c.status),['modified','unchanged']);
 assert(second.snapshots.some(s=>s.status==='conflict'));
 assert.equal(await readFile(source,'utf8'),revised);
 assert.equal(await readFile(home,'utf8'),'# My edited home\n');
 assert.equal(await readFile(edited,'utf8'),'My local edited snapshot\n');
});

test('setup without snapshot flag registers without creating generated output',async t=>{
 const paths=await fixture(t);
 const report=await setupObsidianJournal(paths);
 assert.equal(report.projects,2);
 assert.equal(report.snapshots,null);
 assert(!(await readdir(paths.vault)).includes('Ground Zerro Generated'));
});

test('unrelated nonempty vault, unsafe symlinks and overlapping data paths fail closed',async t=>{
 const paths=await fixture(t);
 await mkdir(paths.vault);
 await writeFile(join(paths.vault,'Personal.md'),'private');
 await assert.rejects(initializeObsidianVault(paths.vault),/Existing non-empty vault/);
 assert.deepEqual(await readdir(paths.vault),['Personal.md']);
 const target=join(paths.root,'external.md');await writeFile(target,'private');
 await symlink(target,join(paths.vault,JOURNAL));
 await assert.rejects(initializeObsidianVault(paths.vault));
 assert.equal(await readFile(target,'utf8'),'private');
 await assert.rejects(setupObsidianJournal({...paths,registry:join(paths.vault,'registry')}),/separate/);
 await assert.rejects(setupObsidianJournal({...paths,vault:paths.registry}),/separate/);
});

test('held continuity lock blocks registry ingestion without destroying the lock',async t=>{
 const paths=await fixture(t);
 const held=await openProjectContinuity(paths.continuity);
 try{
  await assert.rejects(setupObsidianJournal(paths));
  assert(!(await readdir(paths.registry)).includes('projects.json'));
  assert((await readdir(paths.continuity)).includes('continuity.json.lock'));
 }finally{await held.close();}
});
