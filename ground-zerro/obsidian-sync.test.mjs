import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {syncObsidian} from './obsidian-sync.mjs';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
async function fixture(t){const root=await mkdtemp(join(tmpdir(),'g044-'));const original='## Desktop\nDevelop a Manjaro application.\n';const source=join(root,'Prompt Works Journals.md');await writeFile(source,original);const registry=await openProjectRegistry(join(root,'registry'));const continuity=await openProjectContinuity(join(root,'continuity'));t.after(async()=>{await continuity.close();await registry.close();await rm(root,{recursive:true,force:true});});await registry.ingest(original);return {root,source,original,registry,continuity,sync:()=>syncObsidian(root,registry,continuity)};}
test('snapshot creation, idempotence and source preservation',async t=>{const f=await fixture(t);const a=(await f.sync()).results[0];assert.equal(a.status,'created');assert.equal((await f.sync()).results[0].status,'unchanged');assert.equal(await readFile(f.source,'utf8'),f.original);assert.match(await readFile(join(f.root,a.note),'utf8'),/\[\[Prompt Works Journals\]\]/);});
test('human edits preserved and missing snapshot recoverable',async t=>{const f=await fixture(t);const a=(await f.sync()).results[0],p=join(f.root,a.note);await writeFile(p,'human edit');assert.equal((await f.sync()).results[0].status,'conflict');assert.equal(await readFile(p,'utf8'),'human edit');await rm(p);assert.equal((await f.sync()).results[0].status,'created');});
test('stale source skipped',async t=>{const f=await fixture(t);await writeFile(f.source,f.original+'New scope');assert.equal((await f.sync()).results[0].status,'source-missing-or-stale');});
test('checkpoint changes create separate snapshots',async t=>{const f=await fixture(t);const p=f.registry.list()[0],c=createAgentCatalog(defaultAgentProfiles());await f.continuity.register(p,c);const a=(await f.sync()).results[0];await f.continuity.resume(p,c);await f.continuity.checkpoint(p,c,'scope','Reviewed');const b=(await f.sync()).results[0];assert.notEqual(a.note,b.note);assert.match(await readFile(join(f.root,b.note),'utf8'),/Reviewed/);assert.doesNotMatch(await readFile(join(f.root,a.note),'utf8'),/Reviewed/);});
test('symlink output directory rejected',async t=>{const f=await fixture(t);await symlink(join(f.root,'registry'),join(f.root,'Ground Zerro Generated'));await assert.rejects(f.sync(),/Unsafe storage directory/);});
