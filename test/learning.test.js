import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentMemoryStore,ExperienceEngine,LearningEngine} from '../src/agency/index.js';
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'agency-learning-'));
 const store=new AgentMemoryStore(createAgency(),{file:join(dir,'memory.db')});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 const memory=store.forAgent('assistant');
 const record=memory.rememberExperience(JSON.stringify({schema:1,type:'evaluated-experience',taskId:'task-1',objective:'calculate',answer:'42',status:'accepted',checks:[{id:'exact',passed:true}],reflection:null,reflectionVerified:false}));
 return {memory,record,engine:new LearningEngine(new ExperienceEngine({run:()=>{}},store))};
}
test('learning proposals are unverified immutable and evidence linked',async t=>{const f=fixture(t);const [p]=await f.engine.propose('assistant',{analyze:async e=>[{lesson:'Check arithmetic',evidenceIds:[e[0].id],verified:true}]});assert.equal(p.verified,false);assert.equal(p.status,'proposed');assert.deepEqual(p.evidenceIds,[f.record.id]);assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.evidenceIds));assert.equal(f.memory.search().length,1);});
test('no evidence for another agent means no analyzer call',async t=>{const f=fixture(t);assert.deepEqual(await f.engine.propose('developer',{analyze:()=>assert.fail()}),[]);});
test('fabricated and duplicate evidence references rejected',async t=>{const f=fixture(t);for(const evidenceIds of [['fake'],[f.record.id,f.record.id]])await assert.rejects(f.engine.propose('assistant',{analyze:()=>[{lesson:'x',evidenceIds}]}),/Invalid/);});
test('deleted evidence cannot support a proposal',async t=>{const f=fixture(t);await assert.rejects(f.engine.propose('assistant',{analyze:e=>{f.memory.forget(f.record.id);return [{lesson:'x',evidenceIds:[e[0].id]}];}}),/stale/);});
test('cancellation after analyzer prevents proposals',async t=>{const f=fixture(t);const c=new AbortController();await assert.rejects(f.engine.propose('assistant',{signal:c.signal,analyze:e=>{c.abort();return [{lesson:'x',evidenceIds:[e[0].id]}];}}),{name:'AbortError'});});
