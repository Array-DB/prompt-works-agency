import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {CleanBatch} from '../src/protocols/clean-batch.js';
import {saveMaintainOrder} from '../src/protocols/maintainOrder.js';
function fixture(t){
 const home=fs.mkdtempSync(join(tmpdir(),'clean-state-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 for(const name of ['Documents','Pictures','Videos','Downloads'])fs.mkdirSync(join(home,name));
 fs.writeFileSync(join(home,'note.txt'),'note');
 const {path}=saveMaintainOrder(home);
 return {home,path,batch:new CleanBatch({home,verifyHost:()=>true})};
}
test('public inventory is rejected before review or application',t=>{
 const {home,path,batch}=fixture(t);
 const plan=batch.review();
 fs.chmodSync(path,0o644);
 assert.throws(()=>batch.review(),/Unsafe state/);
 assert.throws(()=>batch.apply(plan,{confirm:true,referencesChecked:true}),/Unsafe state/);
 assert.equal(fs.readFileSync(join(home,'note.txt'),'utf8'),'note');
});
test('public rollback receipt cannot authorize a move',t=>{
 const {home,batch}=fixture(t);const plan=batch.review();
 const result=batch.apply(plan,{confirm:true,referencesChecked:true});
 fs.chmodSync(result.receipt,0o644);
 assert.throws(()=>batch.rollback(plan.id,{confirm:true}),/Unsafe state/);
 assert.equal(fs.readFileSync(join(home,'Documents/note.txt'),'utf8'),'note');
});
