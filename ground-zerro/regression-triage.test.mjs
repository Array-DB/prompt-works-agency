import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {triageTap,dependencyPreflight} from './regression-triage.mjs';
test('TAP triage preserves counts and distinguishes mentions from failures',()=>{
 const r=triageTap("Cannot find package 'yaml'\nCannot find package 'yaml'\nnot ok 1 - fixture\n# tests 1\n# pass 0\n# fail 1\n");
 assert.equal(r.missingPackageMentions.yaml,2);assert.equal(r.totals.fail,1);assert.deepEqual(r.failedEntries,['fixture']);
});
test('preflight rejects missing and mismatched versions, accepts matching direct manifests',async()=>{
 const root=await mkdtemp(join(tmpdir(),'g0-preflight-'));
 try {const put=(p,v)=>writeFile(join(root,p),JSON.stringify(v));
 await put('package.json',{dependencies:{demo:'^1.0.0'}});await put('package-lock.json',{packages:{'node_modules/demo':{version:'1.0.0'}}});
 assert.equal((await dependencyPreflight(root)).ready,false);
 await mkdir(join(root,'node_modules/demo'),{recursive:true});await put('node_modules/demo/package.json',{version:'2.0.0'});
 assert.equal((await dependencyPreflight(root)).entries[0].status,'mismatch');
 await put('node_modules/demo/package.json',{version:'1.0.0'});assert.equal((await dependencyPreflight(root)).ready,true);
 } finally {await rm(root,{recursive:true,force:true});}
});

test('TAP triage counts package names that overlap object properties',()=>{
 const names=['constructor','__proto__','toString','yaml'];
 const log=names.map(name=>`Cannot find package '${name}'`).join('\n');
 const result=triageTap(`${log}\n${log}`);
 for(const name of names){
  assert.equal(Object.hasOwn(result.missingPackageMentions,name),true);
  assert.equal(result.missingPackageMentions[name],2);
 }
 assert.equal(Object.getPrototypeOf(result.missingPackageMentions),Object.prototype);
});
