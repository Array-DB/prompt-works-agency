import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,symlink,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectDeployment} from '../scripts/deployment-recovery.mjs';
test('inspection reports interrupted lock and incomplete release without modifying them',async()=>{
 const base=await mkdtemp(join(tmpdir(),'g0-recovery-'));try{
 await mkdir(join(base,'releases'),{mode:0o700});await mkdir(join(base,'lock'));await mkdir(join(base,'releases','partial'));
 const a=await inspectDeployment(base);assert.equal(a.locked,true);assert.equal(a.releases[0].ready,false);assert.equal(a.issues.length,2);assert.deepEqual(await inspectDeployment(base),a);
 }finally{await rm(base,{recursive:true,force:true});}
});
test('inspection rejects external and dangling release pointers',async()=>{
 const base=await mkdtemp(join(tmpdir(),'g0-recovery-'));try{
 await mkdir(join(base,'releases'),{mode:0o700});await symlink(tmpdir(),join(base,'current'));await symlink(join(base,'missing'),join(base,'previous'));
 const a=await inspectDeployment(base);assert.equal(a.current,null);assert.equal(a.previous,null);assert.equal(a.issues.length,2);
 }finally{await rm(base,{recursive:true,force:true});}
});
