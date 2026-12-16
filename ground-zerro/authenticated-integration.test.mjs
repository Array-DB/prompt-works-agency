// Batch 30: real trusted-host authenticated lifecycle, no external services.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {createGovernance} from './governance.mjs';
import {openScheduler} from './scheduler.mjs';
import {openExperience} from './experience.mjs';
import {operationsReports} from './operations-reports.mjs';
const roots=[{id:'a',version:'1',predict:(a,b)=>a===b},{id:'b',version:'1',predict:(a,b)=>a.normalize('NFD').replace(/\p{M}/gu,'')===b.normalize('NFD').replace(/\p{M}/gu,'')}];
const cases=(x,y)=>[{a:x+'é',b:x+'e',context:'strict',expected:false},{a:y+'é',b:y+'e',context:'loose',expected:true},{a:x,b:x,context:'strict',expected:true},{a:x,b:y,context:'loose',expected:false}];
test('real authenticated review, scheduler denial and retry, execution and reporting',async()=>{
 const root=await mkdtemp(join(tmpdir(),'g0-e2e-'));let j,s;
 try {
  const directory=join(root,'governance');
  const credentials=['operator','reviewer'].map(id=>({id,token:randomBytes(32).toString('hex')}));
  const [operator,reviewer]=credentials;
  const governance=createGovernance({directory,principals:credentials.map(({id,token})=>({id,role:id,tokenHash:createHash('sha256').update(token).digest('hex')}))});
  const path=join(directory,'execution','agents','agent1');
  j=await openExperience({directory:path,roots});
  const n=await j.experiment({parents:['a','b'],development:cases('a','b'),validation:cases('c','d')});
  await assert.rejects(governance.review(operator,j,n.id,'fixture'),/Authorization denied/);
  await governance.review(reviewer,j,n.id,'fixture');
  assert.equal(j.list().find(x=>x.id===n.id).review.reviewer,'reviewer');
  await j.close();
  const weights={precision:.5,recall:.5},agents=[{id:'agent1',roots,contexts:['loose'],capacity:2,metrics:{precision:1,recall:1}}];
  s=await openScheduler({directory:join(root,'scheduler'),governance});
  await s.enqueue({id:'task1',input:{a:'x',b:'x',context:'loose'},weights});
  assert.equal((await s.step(reviewer,{agents})).status,'interrupted');
  assert.equal((await operationsReports(root)).workforce.length,0);
  await s.close();s=await openScheduler({directory:join(root,'scheduler'),governance});
  await s.retry('task1',{acknowledgeUncertain:true});
  const done=await s.step(operator,{agents});assert.equal(done.status,'completed');assert.equal(done.attempts,2);
  j=await openExperience({directory:path,roots});
  const runs=j.history().filter(e=>e.kind==='execution');assert.equal(runs.length,1);
  await j.outcome(runs[0].id,true,'fixture');await j.close();
  const report=await operationsReports(root);
  assert.deepEqual(report.errors,[]);assert.equal(report.queue[0].reportId,done.reportId);
  assert.equal(report.workforce.find(r=>r.id===done.reportId).completed,1);
  assert.equal(report.experience[0].overall.total,1);assert.equal(report.experience[0].overall.accuracy,1);
  assert.equal(report.automaticPromotion,false);
  assert.deepEqual(report.audit.map(a=>a.decision),['denied','allowed','completed','denied','allowed','completed']);
  const audit=await readFile(join(directory,'governance.jsonl'),'utf8');
  for(const c of credentials){assert.ok(!audit.includes(c.token));assert.ok(!JSON.stringify(report).includes(c.token));}
 }finally{await j?.close();await s?.close();await rm(root,{recursive:true,force:true});}
});
