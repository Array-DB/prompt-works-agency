import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Agency,AgentRuntime,CognitiveEngine} from '../src/agency/index.js';
function fixture(actions) {
 let calls=0;
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{calls++;return {text:JSON.stringify(actions.shift())}}}});
 return {engine:new CognitiveEngine(agency,new AgentRuntime(agency)),calls:()=>calls};
}
const criteria=[{id:'answer',description:'Exact answer',check:t=>t.answer==='42'}];
const plan={plan:['calculate']}, finish={type:'finish',answer:'42'}, reflection={summary:'Review result'};
test('cognitive cycle accepts host-verified result',async()=>{const f=fixture([plan,finish,reflection]);const r=await f.engine.run('assistant','calculate',{criteria});assert.equal(r.status,'accepted');assert.equal(f.calls(),3);assert.deepEqual(r.plan,plan.plan);});
test('model reflection cannot override failed host evaluation',async()=>{const f=fixture([plan,{type:'finish',answer:'wrong'},{summary:'Everything passed'}]);assert.equal((await f.engine.run('assistant','calculate',{criteria})).status,'rejected');});
test('invalid plan stops before runtime',async()=>{const f=fixture([{plan:[]}]);assert.equal((await f.engine.run('assistant','calculate',{criteria})).status,'failed');assert.equal(f.calls(),1);});
test('pre-cancellation avoids provider calls',async()=>{const f=fixture([]);const c=new AbortController();c.abort();assert.equal((await f.engine.run('assistant','calculate',{criteria,signal:c.signal})).status,'cancelled');assert.equal(f.calls(),0);});
test('runtime failure is propagated without reflection',async()=>{const f=fixture([plan,{type:'tool',id:'unknown',input:null}]);assert.equal((await f.engine.run('assistant','calculate',{criteria})).status,'failed');assert.equal(f.calls(),2);});
test('missing criteria rejected',async()=>{const f=fixture([]);await assert.rejects(f.engine.run('assistant','calculate'),/criteria/);});
test('cognitive duration stops after slow planning',async()=>{
 const agency={run:async()=>{await new Promise(r=>setTimeout(r,25));return {text:JSON.stringify(plan)}}};
 const engine=new CognitiveEngine(agency,{run:()=>assert.fail('runtime must not start')});
 assert.equal((await engine.run('assistant','calculate',{criteria,maxDurationMs:5})).status,'exhausted');
});
test('invalid cognitive duration rejected before provider call',async()=>{const f=fixture([]);await assert.rejects(f.engine.run('assistant','calculate',{criteria,maxDurationMs:0}),/duration/);assert.equal(f.calls(),0);});
