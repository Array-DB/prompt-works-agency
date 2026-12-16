import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inspectSource,auditMatrix,proposeChange,verifyProposal} from './developer-toolkit.mjs';
test('inspection excludes hidden files and symlinks; proposals never write source',async()=>{
 const root=await mkdtemp(join(tmpdir(),'g0-dev-'));
 try {
 await writeFile(join(root,'a.js'),'export const a=1;');
 await writeFile(join(root,'.secret.json'),'secret');
 await symlink(join(root,'.secret.json'),join(root,'link.json'));
 const snapshot=await inspectSource(root);
 assert.deepEqual(snapshot.files.map(f=>f.path),['a.js']);
 const p=proposeChange(snapshot,{objective:'Update constant',path:'a.js',replacement:'export const a=2;'});
 assert.equal(p.authorized,false); assert.equal(verifyProposal(p,snapshot),true);
 assert.equal(verifyProposal({...p,replacement:'tampered'},snapshot),false);
 assert.equal((await inspectSource(root)).fingerprint,snapshot.fingerprint);
 await writeFile(join(root,'a.js'),'changed');
 assert.equal(verifyProposal(p,await inspectSource(root)),false);
 assert.throws(()=>proposeChange(snapshot,{objective:'x',path:'../a.js',replacement:'x'}));
 } finally {await rm(root,{recursive:true,force:true});}
});
test('matrix audit preserves baseline classifications',()=>{
 assert.deepEqual(auditMatrix('| 01.05 | Planning | P | evidence | target |'),[{id:'01.05',requirement:'Planning',status:'P',reviewRequired:true}]);
});
