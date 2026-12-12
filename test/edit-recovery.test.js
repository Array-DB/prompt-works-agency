// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync,execFile} from 'node:child_process';
import {promisify} from 'node:util';

function fixture(t){
  const root=fs.mkdtempSync(join(tmpdir(),'edit-recovery-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const file=join(root,'notes');
  fs.writeFileSync(file,'original');
  const env={...process.env,HOME:root,USERPROFILE:root};
  const args=code=>[process.execPath,['--input-type=module','-e',
    "import fs from 'node:fs'; import {writeAtomic,popUndo} from './src/edit/apply.js';const file="+JSON.stringify(file)+";"+code],{env,encoding:'utf8'}];
  return {file,args,run:code=>execFileSync(...args(code)).trim()};
}

for(const phase of ['before','after'])test('recover process exit '+phase+' target rename',t=>{
  const {file,run}=fixture(t);
  assert.throws(()=>run(`
    const rename=fs.renameSync;
    fs.renameSync=(src,dest)=>{
      if(dest===file&&'${phase}'==='before')process.exit(72);
      rename(src,dest);
      if(dest===file)process.exit(72);
    };
    writeAtomic(file,'replacement');
  `),e=>e.status===72);
  assert.equal(fs.readFileSync(file,'utf8'),phase==='before'?'original':'replacement');
  assert.equal(run('console.log(popUndo()?.after??"none")'),phase==='before'?'none':'replacement');
  assert.equal(fs.readFileSync(file,'utf8'),'original');
  assert.equal(run('console.log(popUndo())'),'null');
});

test('eight independent writers unwind in publication order',async t=>{
  const {file,args,run}=fixture(t);
  await Promise.all(Array.from({length:8},(_,i)=>promisify(execFile)(...args("writeAtomic(file,'edit-"+i+"')"))));
  const seen=new Set();
  for(let i=0;i<8;i++){
    const current=fs.readFileSync(file,'utf8');
    assert.equal(run('console.log(popUndo().after)'),current);
    seen.add(current);
  }
  assert.equal(seen.size,8);
  assert.equal(fs.readFileSync(file,'utf8'),'original');
});

test('interrupted undo settles once and preserves the earlier legacy snapshot',t=>{
  const {file,run}=fixture(t);
  run(`
    fs.mkdirSync(process.env.HOME+'/.prompt-works/undo',{recursive:true});
    fs.writeFileSync(process.env.HOME+'/.prompt-works/undo/2025.undo',JSON.stringify({path:file,before:'legacy',after:'original'}));
    writeAtomic(file,'replacement');
  `);
  assert.throws(()=>run(`
    const rename=fs.renameSync;
    fs.renameSync=(src,dest)=>{rename(src,dest);if(dest===file)process.exit(73);};
    popUndo();
  `),e=>e.status===73);
  assert.equal(fs.readFileSync(file,'utf8'),'original');
  assert.equal(run('console.log(popUndo().before)'),'legacy');
  assert.equal(fs.readFileSync(file,'utf8'),'legacy');
  assert.equal(run('console.log(popUndo())'),'null');
});
