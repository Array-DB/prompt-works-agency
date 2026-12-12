import test from 'node:test';
import assert from 'node:assert/strict';
import {TaskGraph} from '../src/agency/task-graph.js';
const stage=(id,dependsOn=[])=>({id,agent:'assistant',objective:id,maxSteps:1,dependsOn});
const gateway=run=>({agency:{agents:{get:id=>{if(id!=='assistant')throw Error('unknown');}}},run});
test('graph rejects cycles and excessive budgets',()=>{const g=new TaskGraph(gateway());assert.throws(()=>g.validate([stage('a',['b']),stage('b',['a'])]));assert.throws(()=>g.validate([stage('a'),stage('b')],1));});
test('graph runs independent stages concurrently and waits for dependencies',async()=>{let active=0,peak=0;const done=[];const g=new TaskGraph(gateway(async(_,input)=>{const s=JSON.parse(input);active++;peak=Math.max(peak,active);if(s.objective==='c')assert.equal(done.length,2);await new Promise(r=>setTimeout(r,10));active--;done.push(s.objective);return {status:'completed',answer:'ok'};}));const r=await g.run([stage('a'),stage('b'),stage('c',['a','b'])],{confirm:true});assert.equal(r.status,'completed');assert.equal(peak,2);});
test('failed dependencies block downstream stages',async()=>{const g=new TaskGraph(gateway(async()=>({status:'failed'})));const r=await g.run([stage('c',['b']),stage('b',['a']),stage('a')],{confirm:true});assert.deepEqual(r.stages.map(s=>s.status),['blocked','blocked','failed']);});
test('graph requires approval and respects cancellation',async()=>{const g=new TaskGraph(gateway(()=>assert.fail()));await assert.rejects(g.run([stage('a')]));const c=new AbortController();c.abort();assert.equal((await g.run([stage('a')],{confirm:true,signal:c.signal})).status,'cancelled');});
test('graph checkpoints capture uncertain work without replay',async()=>{const records=[];const store={save:async r=>{records.push(r);return String(records.length-1);},load:async id=>records[Number(id)]};const g=new TaskGraph(gateway(async()=>({status:'completed',answer:'ok'})),{store});const r=await g.run([stage('a')],{confirm:true});assert.equal(r.status,'completed');const i=await g.inspect('1');assert.deepEqual(i.uncertain,['a']);assert.equal(i.automaticReplay,false);});

test('planning benchmark rejects serial branches and never dispatches proposed work',async()=>{
 const {evaluatePlanning}=await import('../scripts/verify-planning.mjs');
 const plan=[stage('schema'),{...stage('parse',['schema']),agent:'developer'},
   {...stage('tests',['schema']),agent:'reviewer'},stage('release',['parse','tests'])];
 let calls=0;
 const run=async(agent,request,options)=>{
   calls++;
   assert.equal(agent,'assistant');
   assert.deepEqual(options.tools,[]);
   assert.equal(JSON.parse(request).deliverables,undefined);
   return {status:'completed',answer:JSON.stringify(plan)};
 };
 assert.equal((await evaluatePlanning(run)).semanticReviewRequired,true);
 plan[2].dependsOn=['parse'];
 await assert.rejects(evaluatePlanning(run),/independent branches/);
 assert.equal(calls,2);
});
