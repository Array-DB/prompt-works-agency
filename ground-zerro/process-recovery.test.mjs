// Batch 65: terminate only a dedicated fixture child after a committed write.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';

for (const [kind,open,file] of [['project',openProjectRegistry,'projects.json'],['continuity',openProjectContinuity,'continuity.json']]) {
 test(`${kind}: committed fixture survives abrupt child termination`, {timeout:15000}, async t=>{
  const root=await mkdtemp(join(tmpdir(),'g065-'));
  const source=`
   import {openProjectRegistry} from ${JSON.stringify(new URL('./project-registry.mjs',import.meta.url).href)};
   import {openProjectContinuity} from ${JSON.stringify(new URL('./project-continuity.mjs',import.meta.url).href)};
   import {createAgentCatalog,defaultAgentProfiles} from ${JSON.stringify(new URL('./agent-registry.mjs',import.meta.url).href)};
   import {join} from 'node:path';
   const root=process.argv[1];
   const r=await openProjectRegistry(${kind==='project'?'root':"join(root,'source')"});
   await r.ingest('## Notebook\\nDevelop a desktop notebook.\\n');
   if (${kind==='continuity'}) {
    const c=await openProjectContinuity(root);
    await c.register(r.list()[0],createAgentCatalog(defaultAgentProfiles()));
    await r.close();
   }
   process.stdout.write('COMMITTED\\n');
   setInterval(()=>{},1000);
  `;
  const child=spawn(process.execPath,['--input-type=module','-e',source,root],{stdio:['ignore','pipe','pipe']});
  const closed=once(child,'close');
  t.after(async()=>{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await closed;await rm(root,{recursive:true,force:true});});
  await new Promise((resolve,reject)=>{
   let output=''; const timer=setTimeout(()=>reject(new Error('Fixture readiness timeout')),5000);
   child.stdout.on('data',chunk=>{output+=chunk;if(output.includes('COMMITTED\n')){clearTimeout(timer);resolve();}});
   child.once('error',error=>{clearTimeout(timer);reject(error);});
   child.once('close',()=>{clearTimeout(timer);reject(new Error('Fixture exited before readiness'));});
  });
  const path=join(root,file),lock=path+'.lock';
  const before=await readFile(path),lockBefore=await readFile(lock);
  assert.equal(child.kill('SIGKILL'),true);
  const [,signal]=await closed;assert.equal(signal,'SIGKILL');
  await assert.rejects(open(root),{code:'EEXIST'});
  assert.deepEqual(await readFile(lock),lockBefore);
  assert.deepEqual(await readFile(path),before);
  // Only remove the lock of this confirmed-dead, isolated fixture child.
  await rm(lock);
  const reopened=await open(root);
  try {assert.equal(reopened.list().length,1);assert.deepEqual(await readFile(path),before);}
  finally {await reopened.close();}
 });
}
