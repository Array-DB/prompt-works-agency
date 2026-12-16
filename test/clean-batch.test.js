// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {CleanBatch} from '../src/protocols/clean-batch.js';
import {saveMaintainOrder} from '../src/protocols/maintainOrder.js';
const approve={confirm:true,referencesChecked:true};

function fixture(t){
  const home=fs.mkdtempSync(join(tmpdir(),'batch-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const path=name=>join(home,name);
  for(const name of ['Documents','Pictures','Music','Videos','Downloads','Projects/app/.git'])
    fs.mkdirSync(path(name),{recursive:true});
  for(const name of ['note.txt','Downloads/flower.jpg','Downloads/music.mp3','Projects/app/test.txt','token.txt'])
    fs.writeFileSync(path(name),name);
  const batch=new CleanBatch({home,verifyHost:p=>p===home});
  return {home,path,batch,review(){saveMaintainOrder(home);return batch.review();}};
}
test('real host check, strict approval, identity, rollback and replay protection',t=>{
  const {home,path,batch,review}=fixture(t);
  const plan=review();
  assert.throws(()=>new CleanBatch({home}).review(),/Manjaro/);
  assert.equal(plan.entries.length,2);
  assert.equal(plan.areas.length,7);
  assert.throws(()=>batch.apply(plan,{confirm:true}),/reference/);
  assert.throws(()=>batch.apply(structuredClone(plan),approve),/Unknown/);
  assert.throws(()=>{plan.entries[0].target=path('override');},TypeError);
  const result=batch.apply(plan,approve);
  assert.equal(result.moved,2);
  assert.equal(result.bytesReclaimed,0);
  assert.equal(fs.statSync(result.receipt).mode&0o777,0o600);
  assert.equal(fs.readFileSync(path('Pictures/flower.jpg'),'utf8'),'Downloads/flower.jpg');
  assert.throws(()=>batch.apply(plan,approve),/consumed/);
  assert.throws(()=>batch.rollback(plan.id),/approval/);
  assert.equal(batch.rollback(plan.id,approve).length,2);
  assert.deepEqual(batch.rollback(plan.id,approve),[]);
  assert.equal(fs.readFileSync(path('note.txt'),'utf8'),'note.txt');
});
test('stale source blocks only its own move and rollback never overwrites',t=>{
  const {path,batch,review}=fixture(t);
  const plan=review();
  fs.writeFileSync(path('note.txt'),'changed');
  assert.equal(batch.apply(plan,approve).moved,1);
  assert.equal(fs.readFileSync(path('note.txt'),'utf8'),'changed');
  fs.writeFileSync(path('Downloads/flower.jpg'),'collision');
  assert.throws(()=>batch.rollback(plan.id,approve),/occupied/);
  assert.equal(fs.readFileSync(path('Downloads/flower.jpg'),'utf8'),'collision');
});
test('new collisions, changed reports and redirected parent directories block writes',t=>{
  const {path,batch,review}=fixture(t);
  const old=review();
  fs.appendFileSync(path('.prompt-works/maintain-order/latest.json'),' ');
  assert.throws(()=>batch.apply(old,approve),/Inventory changed/);
  const plan=batch.review();
  fs.writeFileSync(path('Documents/note.txt'),'other');
  fs.renameSync(path('Pictures'),path('renamed'));
  fs.symlinkSync(path('renamed'),path('Pictures'));
  assert.equal(batch.apply(plan,approve).moved,0);
  assert.equal(fs.readFileSync(path('Documents/note.txt'),'utf8'),'other');
  assert.equal(fs.existsSync(path('renamed/flower.jpg')),false);
});
test('paired assets, hardlinks, exact duplicates and protected paths stay in place',t=>{
  const {path,review}=fixture(t);
  fs.linkSync(path('note.txt'),path('.linked'));
  fs.writeFileSync(path('Downloads/flower.xmp'),'metadata');
  fs.writeFileSync(path('Downloads/extra.pdf'),'duplicate');
  fs.writeFileSync(path('Documents/copy.pdf'),'duplicate');
  assert.deepEqual(review().entries,[]);
});
test('an unfinished filesystem operation is never replayed or auto-reversed',t=>{
  const {path,batch,review}=fixture(t);
  const plan=review();
  const original=fs.unlinkSync;
  let result;
  try{
    fs.unlinkSync=p=>{if(p===path('note.txt'))throw Error('interrupted');return original(p);};
    result=batch.apply(plan,approve);
  }finally{fs.unlinkSync=original;}
  assert.equal(result.moved,1);
  assert.equal(fs.statSync(path('note.txt')).ino,fs.statSync(path('Documents/note.txt')).ino);
  assert.equal(batch.rollback(plan.id,approve).length,1);
  assert.equal(fs.existsSync(path('note.txt')),true);
  assert.throws(()=>batch.apply(plan,approve),/consumed/);
});
test('conflicting user timer is rejected before service installation',t=>{
  const {home,path}=fixture(t);
  const units=path('config/systemd/user');
  fs.mkdirSync(units,{recursive:true});
  fs.symlinkSync(path('note.txt'),join(units,'prompt-works-maintain-order.timer'));
  assert.throws(()=>execFileSync(process.execPath,['bin/prompt-works.js','maintain-order','schedule'],
    {env:{...process.env,HOME:home,XDG_CONFIG_HOME:path('config')},stdio:'pipe'}),/Existing unit differs/);
  assert.equal(fs.existsSync(join(units,'prompt-works-maintain-order.service')),false);
});
test('intake areas each receive up to three moves and six-entry rollback works',t=>{
  const {path,batch,review}=fixture(t);
  for(let i=0;i<4;i++){
    fs.writeFileSync(path(`home-${i}.txt`),`home ${i}`);
    fs.writeFileSync(path(`Downloads/download-${i}.txt`),`download ${i}`);
  }
  const plan=review();
  assert.equal(plan.entries.filter(e=>e.area==='Home').length,3);
  assert.equal(plan.entries.filter(e=>e.area==='Downloads').length,3);
  assert.equal(batch.apply(plan,approve).moved,6);
  assert.equal(batch.rollback(plan.id,approve).length,6);
});
