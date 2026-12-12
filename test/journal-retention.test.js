// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
function setup(t){
 const home=fs.mkdtempSync(join(tmpdir(),'journal-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const dir=join(home,'.prompt-works'),file=join(dir,'journal.md');
 fs.mkdirSync(join(dir,'sessions'),{recursive:true});
 const cli=(...args)=>execFileSync(process.execPath,['bin/prompt-works.js','journal',...args],{env:{...process.env,HOME:home,USERPROFILE:home},encoding:'utf8',stdio:'pipe'});
 const retain=(...args)=>JSON.parse(cli('retain','--keep','1',...args));
 return {dir,file,cli,retain};
}
test('real CLI retains recent entries, preserves manual text and prevents replay',t=>{
 const {dir,file,cli,retain}=setup(t);
 fs.writeFileSync(file,'## Handwritten\nkeep this\n');
 for(const id of ['first','second'])fs.writeFileSync(join(dir,'sessions',id+'.json'),JSON.stringify({history:[{role:'user',content:'please inspect '+id}]}));
 assert.match(cli('scan'),/stamped 2/);
 const initial=fs.readFileSync(file,'utf8');
 const preview=retain();
 assert.equal(preview.count,1);
 assert.equal(fs.readFileSync(file,'utf8'),initial);
 fs.appendFileSync(file,'manual addition\n');
 assert.throws(()=>retain('--confirm',preview.token),/Stale/);
 const result=retain('--confirm',retain().token);
 assert.equal(fs.readFileSync(result.backup,'utf8'),initial+'manual addition\n');
 assert.match(cli('scan'),/stamped 0/);
 const after=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(after,/first/);
 assert.match(after,/keep this[\s\S]*second[\s\S]*manual addition/);
 assert.equal(retain().count,0);
});
test('retention refuses competing writers and linked journal paths',t=>{
 const {dir,file,retain}=setup(t);
 const lock=join(dir,'journal.lock');
 fs.writeFileSync(lock,'busy');
 assert.throws(()=>retain(),/EEXIST/);
 fs.unlinkSync(lock);
 fs.writeFileSync(join(dir,'other'),'private');
 fs.symlinkSync('other',file);
 assert.throws(()=>retain(),/Unsafe journal/);
});
