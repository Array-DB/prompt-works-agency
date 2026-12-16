import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {journalDesktopConfig,journalDesktopStatus,createJournalDesktop} from './journal-desktop.mjs';
import {journalsReport} from './journals-report.mjs';
test('dedicated vault setup, absolute URI, repeated import preserves notes',async t=>{
 const home=await mkdtemp(join(tmpdir(),'g0-journal-'));t.after(()=>rm(home,{recursive:true,force:true}));
 const config=journalDesktopConfig(home),run=createJournalDesktop(config);
 assert.equal((await journalDesktopStatus(config)).ready,false);
 const result=await run();assert.equal(result.ready,true);
 const file=join(config.vault,'Prompt Works Journals.md');assert.equal(decodeURIComponent(result.uri.split('path=')[1]),file);
 const edited=(await readFile(file,'utf8'))+'\n## New project\nBuild a local tool.\n';await writeFile(file,edited);await run();assert.equal(await readFile(file,'utf8'),edited);
 const report=await journalsReport(config);assert.equal(report.authorized,false);assert(report.projects.some(p=>p.title==='New project'));
});
