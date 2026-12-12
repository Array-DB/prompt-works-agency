import test from 'node:test';
import assert from 'node:assert/strict';
import {CollaborativeEvaluator} from '../src/agency/index.js';
const report=()=>({schema:1,id:'demo',status:'completed',delegations:[{status:'completed',task:{answer:'42'}}],messages:[],resources:{allocatedSteps:2}});
const evaluator=new CollaborativeEvaluator();
test('accepts host criteria and isolates mutations',async()=>{const r=report();const e=await evaluator.evaluate(r,{criteria:[{id:'mutate',check:x=>{x.delegations[0].task.answer='bad';return true;}},{id:'answer',check:x=>x.delegations[0].task.answer==='42'}]});assert.equal(e.status,'accepted');assert.equal(r.delegations[0].task.answer,'42');assert.equal(e.metrics.reservedSteps,2);});
test('distinguishes rejection and evaluator errors',async()=>{assert.equal((await evaluator.evaluate(report(),{criteria:[{id:'a',check:()=>false}]})).status,'rejected');const e=await evaluator.evaluate(report(),{criteria:[{id:'a',check:()=>{throw Error('private');}}]});assert.equal(e.status,'failed');assert.equal(e.checks[0].status,'error');assert.ok(!JSON.stringify(e).includes('private'));});
test('does not evaluate failed execution or duplicate criteria',async()=>{let calls=0;const c={id:'a',check:()=>{calls++;return true;}};assert.equal((await evaluator.evaluate({...report(),status:'failed'},{criteria:[c]})).status,'not-evaluated');await assert.rejects(evaluator.evaluate(report(),{criteria:[c,c]}));assert.equal(calls,0);});
test('cooperative cancellation stops subsequent checks',async()=>{const controller=new AbortController();let calls=0;const e=await evaluator.evaluate(report(),{signal:controller.signal,criteria:[{id:'a',check:()=>{controller.abort();return true;}},{id:'b',check:()=>{calls++;return true;}}]});assert.equal(e.status,'cancelled');assert.equal(calls,0);});
test('deadline prevents acceptance after slow check',async()=>{const e=await evaluator.evaluate(report(),{maxDurationMs:1,criteria:[{id:'a',check:async()=>{await new Promise(r=>setTimeout(r,15));return true;}}]});assert.equal(e.status,'exhausted');});

test('a never-settling evaluator cannot hold the report past its deadline',{timeout:2000},async()=>{
  let stopped=false;
  const result=await evaluator.evaluate(report(),{maxDurationMs:40,criteria:[{
    id:'stalled',check:(_, {signal})=>new Promise(()=>signal.addEventListener('abort',()=>{stopped=true;}))
  }]});
  assert.equal(result.status,'exhausted');
  assert.equal(stopped,true);
  assert.deepEqual(result.checks,[]);
});

test('host cancellation releases an unresponsive evaluation without publishing a later decision',{timeout:2000},async()=>{
  const controller=new AbortController();
  let resolve;
  const pending=evaluator.evaluate(report(),{signal:controller.signal,criteria:[{
    id:'delayed',check:()=>new Promise(done=>{resolve=done;controller.abort();})
  }]});
  const result=await pending;
  resolve(true);
  await Promise.resolve();
  assert.equal(result.status,'cancelled');
  assert.deepEqual(result.checks,[]);
});

test('independent worker checks score answers and terminate blocking CPU work',async t=>{
 const {workerCriterion}=await import('../src/agency/index.js');
 const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs');
 const {pathToFileURL}=await import('node:url');
 const dir=mkdtempSync((await import('node:os')).tmpdir()+'/criteria-');
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file=pathToFileURL(dir+'/judge.mjs');
 writeFileSync(file,"export function check(r){const value=r.delegations[0].task.answer;if(value==='blocked'){while(true){}}return Number(value)===6*7;}");
 const criteria=[workerCriterion('arithmetic',file)];
 assert.throws(()=>workerCriterion('bad',new URL('https://example.com')),/local/);
 const sample=report();
 assert.equal((await evaluator.evaluate(sample,{criteria})).status,'accepted');
 sample.delegations[0].task.answer='43';
 assert.equal((await evaluator.evaluate(sample,{criteria})).status,'rejected');
 sample.delegations[0].task.answer='blocked';
 assert.equal((await evaluator.evaluate(sample,{criteria,maxDurationMs:250})).status,'exhausted');
 assert.equal((await evaluator.evaluate(report(),{criteria})).status,'accepted');
});
