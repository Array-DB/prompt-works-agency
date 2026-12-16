import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {createGovernance} from './governance.mjs';
const fixture=async t=>{const directory=await mkdtemp(join(tmpdir(),'g0-auth-'));t.after(()=>rm(directory,{recursive:true,force:true}));const token=randomBytes(32).toString('hex');const principal={id:'reviewer',role:'reviewer',tokenHash:createHash('sha256').update(token).digest('hex')};return {directory,token,principal,g:createGovernance({directory,principals:[principal]})};};
test('authenticated reviewer identity is bound and secrets omitted from audit',async t=>{const {directory,token,g}=await fixture(t);const result=await g.review({id:'reviewer',token},{review:(id,args)=>({id,...args})},'candidate','checked');assert.equal(result.reviewer,'reviewer');const log=await readFile(join(directory,'governance.jsonl'),'utf8');assert.ok(!log.includes(token));assert.deepEqual(log.trim().split('\n').map(x=>JSON.parse(x).decision),['allowed','completed']);});
test('wrong role and invalid token denied before dispatch',async t=>{const {directory,token,g}=await fixture(t);await assert.rejects(g.run({id:'reviewer',token},{}),/Authorization denied/);await assert.rejects(g.review({id:'reviewer',token:'x'.repeat(64)},null,'x','x'),/Authorization denied/);const log=await readFile(join(directory,'governance.jsonl'),'utf8');assert.equal(log.trim().split('\n').length,2);});
test('duplicate credential hashes rejected and audit failure prevents dispatch',async t=>{const {directory,principal,token}=await fixture(t);assert.throws(()=>createGovernance({directory,principals:[principal,{...principal,id:'other'}]}));const g=createGovernance({directory:join(directory,'missing'),principals:[principal]});await import('node:fs/promises').then(fs=>fs.writeFile(join(directory,'missing'),'file'));let called=false;await assert.rejects(g.review({id:'reviewer',token},{review(){called=true;}},'x','x'));assert.equal(called,false);});
test('expired and revoked credentials cannot dispatch',async t=>{
  const {directory,principal,token}=await fixture(t);
  const credentials={id:principal.id,token};
  let calls=0;
  const session={review(){calls++;return true;}};
  for(const policy of [{expiresAt:1},{revoked:true}]){
    const g=createGovernance({directory,principals:[{...principal,...policy}]});
    await assert.rejects(g.review(credentials,session,'x','x'),/Authorization denied/);
  }
  const g=createGovernance({directory,principals:[{...principal,expiresAt:Date.now()+60000}]});
  await g.review(credentials,session,'x','x');
  await g.revoke(principal.id);
  await assert.rejects(g.review(credentials,session,'x','x'),/Authorization denied/);
  assert.equal(calls,1);
  assert.throws(()=>createGovernance({directory,principals:[{...principal,expiresAt:'tomorrow'}]}));
  assert.throws(()=>createGovernance({directory,principals:[{...principal,revoked:'false'}]}));
});
