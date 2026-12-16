import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {studioReports} from './studio-reports.mjs';
import {runEffectoMotor} from './effecto-motor.mjs';
test('dashboard reads persisted Motor and inheritance without authorizing changes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'g0-studio-'));try{
 const matrix=join(dir,'matrix.md');await writeFile(matrix,'| 1.1 | Example | P |\n');
 const empty=await studioReports(dir,matrix);assert.deepEqual(empty.motor,[]);assert.equal(empty.inheritance.evidenceCount,0);
 await runEffectoMotor({directory:dir,rotors:2});const r=await studioReports(dir,matrix);
 assert.equal(r.motor[0].completed,2);assert.equal(r.inheritance.evidenceCount,1);assert.equal(r.developer.reviewCandidates,1);assert.equal(r.automaticPromotion,false);assert.equal(r.sourceModification,false);assert.deepEqual(r.errors,[]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('dashboard isolates unavailable registry and matrix',async()=>{const dir=await mkdtemp(join(tmpdir(),'g0-studio-'));try{await writeFile(join(dir,'inheritance.json'),'bad');const r=await studioReports(dir,join(dir,'missing'));assert.equal(r.inheritance,null);assert.equal(r.developer,null);assert.deepEqual(r.motor,[]);assert.equal(r.errors.length,2);}finally{await rm(dir,{recursive:true,force:true});}});
