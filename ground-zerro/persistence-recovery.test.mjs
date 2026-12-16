// Batch 51: isolated storage recovery checks; no production data is touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
const original='## Notebook\nDevelop a desktop notebook.\n';
const catalog=createAgentCatalog(defaultAgentProfiles());
async function fixture(t){const root=await mkdtemp(join(tmpdir(),'g051-'));t.after(()=>rm(root,{recursive:true,force:true}));return root;}
for(const [name,open,file] of [['project',openProjectRegistry,'projects.json'],['continuity',openProjectContinuity,'continuity.json']]){
 test(`${name}: abandoned temporary file does not replace committed data`,async t=>{
  const root=await fixture(t);const store=await open(root);try{if(name==='project')await store.ingest(original);else{const r=await openProjectRegistry(join(root,'fixture'));try{await r.ingest(original);await store.register(r.list()[0],catalog);}finally{await r.close();}}}finally{await store.close();}
  const path=join(root,file),before=await readFile(path);await writeFile(path+'.abandoned','{"partial":');
  const reopened=await open(root);try{assert.equal(reopened.list().length,1);assert.deepEqual(await readFile(path),before);assert.equal(await readFile(path+'.abandoned','utf8'),'{"partial":');}finally{await reopened.close();}
 });
 test(`${name}: existing lock is preserved and blocks opening`,async t=>{
  const root=await fixture(t),lock=join(root,file+'.lock');await writeFile(lock,'operator-owned lock');await assert.rejects(open(root),{code:'EEXIST'});assert.equal(await readFile(lock,'utf8'),'operator-owned lock');await rm(lock);const store=await open(root);await store.close();await assert.rejects(access(lock),{code:'ENOENT'});
 });
 test(`${name}: malformed committed data fails closed without overwrite`,async t=>{
  const root=await fixture(t),path=join(root,file);await writeFile(path,'{"partial":');await assert.rejects(open(root),SyntaxError);assert.equal(await readFile(path,'utf8'),'{"partial":');await assert.rejects(access(path+'.lock'),{code:'ENOENT'});
 });
}
