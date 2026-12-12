import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentMemoryStore,ExperienceEngine,LearningEngine,LessonEngine} from '../src/agency/index.js';
async function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'agency-lessons-')),file=join(dir,'memory.db');
 const store=new AgentMemoryStore(createAgency(),{file});
 const memory=store.forAgent('assistant');
 const record=memory.rememberExperience(JSON.stringify({schema:1,type:'evaluated-experience',taskId:'task-1',objective:'calculate',answer:'42',status:'accepted',checks:[{id:'exact',passed:true}],reflection:null,reflectionVerified:false}));
 const experience=new ExperienceEngine({run:()=>{}},store);
 const [proposal]=await new LearningEngine(experience).propose('assistant',{analyze:e=>[{lesson:'Check arithmetic',evidenceIds:[e[0].id]}]});
 const registry=new LessonEngine(experience,{file});
 t.after(()=>{registry.close();store.close();rmSync(dir,{recursive:true,force:true});});
 return {registry,experience,file,memory,record,proposal};
}
test('lesson persists across reopening and is immutable',async t=>{const f=await fixture(t);const r=f.registry.register('assistant',f.proposal);const other=new LessonEngine(f.experience,{file:f.file});try{assert.deepEqual(other.get('assistant',r.id),r);assert.ok(Object.isFrozen(r.evidenceIds));assert.equal(r.verified,false);}finally{other.close();}});
test('lesson ownership and explicit retirement',async t=>{const f=await fixture(t);const r=f.registry.register('assistant',f.proposal);assert.equal(f.registry.get('developer',r.id),null);assert.deepEqual(f.registry.list('developer'),[]);assert.equal(f.registry.retire('developer',r.id,{confirm:true}),false);assert.throws(()=>f.registry.retire('assistant',r.id),/confirmation/);assert.equal(f.registry.retire('assistant',r.id,{confirm:true}),true);assert.equal(f.registry.list('assistant',{status:'retired'}).length,1);});
test('duplicate and stale revisions rejected; versions preserved',async t=>{const f=await fixture(t);const r=f.registry.register('assistant',f.proposal);assert.throws(()=>f.registry.register('assistant',f.proposal),/Duplicate/);const next=f.registry.register('assistant',{...f.proposal,lesson:'Check twice'},{previousId:r.id});assert.equal(next.version,2);assert.equal(next.family,r.family);assert.equal(f.registry.get('assistant',r.id).lesson,'Check arithmetic');assert.throws(()=>f.registry.register('assistant',{...f.proposal,lesson:'Third'},{previousId:r.id}),/Stale/);});
test('missing or foreign evidence and privileged statuses rejected',async t=>{const f=await fixture(t);assert.throws(()=>f.registry.register('developer',{...f.proposal,agent:'developer'}),/Unavailable/);assert.throws(()=>f.registry.register('assistant',{...f.proposal,status:'approved'}),/Invalid/);f.memory.forget(f.record.id);assert.throws(()=>f.registry.register('assistant',f.proposal),/Unavailable/);});
