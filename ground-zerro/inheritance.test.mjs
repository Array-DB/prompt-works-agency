import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runRotor} from './rotor.mjs';
import {recordInheritance,readRegistry,scoreOrientation,selectCapability} from './capability-inheritance.mjs';
test('persistent ancestry and repeated evidence deduplication',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'g0-inherit-'));
 try{const a=await runRotor(join(dir,'experiments'));const b=await runRotor(join(dir,'experiments'));
 assert.equal((await recordInheritance(dir,a)).duplicate,false);
 assert.equal((await recordInheritance(dir,b)).duplicate,true);
 const r=await readRegistry(dir);assert.equal(r.evidence.length,1);assert.equal(r.capabilities.length,3);assert.deepEqual(r.capabilities[2].parents,['exact@1','folded@1']);assert.equal(r.capabilities[2].approved,false);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('objective weights change preference without authorization',()=>{
 const c=[{id:'a',metrics:{precision:1,recall:0}},{id:'b',metrics:{precision:0,recall:1}}];
 assert.equal(selectCapability(c,{precision:.8,recall:.2})[0].id,'a');assert.equal(selectCapability(c,{precision:.2,recall:.8})[0].id,'b');assert.equal(selectCapability(c,{precision:.2,recall:.8})[0].approved,false);
});
test('invalid orientation rejected',()=>{assert.throws(()=>scoreOrientation({precision:1,recall:1},{precision:1,recall:1}));assert.throws(()=>scoreOrientation({precision:NaN,recall:1},{precision:.5,recall:.5}));});
