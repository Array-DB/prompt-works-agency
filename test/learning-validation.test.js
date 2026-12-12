import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentMemoryStore,ExperienceEngine,LearningEngine,LessonEngine,LearningValidationEngine} from '../src/agency/index.js';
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
test('accepted validation persists and is scoped to owner',async t=>{const f=await fixture(t);const l=f.registry.register('assistant',f.proposal);const v=new LearningValidationEngine(f.registry);const r=await v.validate('assistant',l.id,{criteria:[{id:'check',check:()=>true}]});assert.equal(r.status,'accepted');assert.equal(f.registry.get('assistant',l.id).status,'validated');const reopened=new LessonEngine(f.experience,{file:f.file});try{assert.deepEqual(reopened.validationReports('assistant',l.id),[r]);assert.deepEqual(reopened.validationReports('developer',l.id),[]);}finally{reopened.close();}});
test('rejected lesson remains recorded',async t=>{const f=await fixture(t);const l=f.registry.register('assistant',f.proposal);const r=await new LearningValidationEngine(f.registry).validate('assistant',l.id,{criteria:[{id:'check',check:()=>false}]});assert.equal(r.status,'rejected');assert.equal(f.registry.get('assistant',l.id).status,'rejected');});
test('deleted evidence during validation prevents acceptance',async t=>{const f=await fixture(t);const l=f.registry.register('assistant',f.proposal);const r=await new LearningValidationEngine(f.registry).validate('assistant',l.id,{criteria:[{id:'check',check:()=>{f.memory.forget(f.record.id);return true;}}]});assert.equal(r.status,'stale');assert.equal(f.registry.get('assistant',l.id).status,'proposed');});
test('cancellation and foreign ownership prevent validation',async t=>{const f=await fixture(t);const l=f.registry.register('assistant',f.proposal);const v=new LearningValidationEngine(f.registry);const c=new AbortController();const criteria=[{id:'check',check:()=>{c.abort();return true;}}];await assert.rejects(v.validate('developer',l.id,{criteria}),/Unavailable/);assert.equal((await v.validate('assistant',l.id,{criteria,signal:c.signal})).status,'cancelled');assert.equal(f.registry.get('assistant',l.id).status,'proposed');});
test('new revision during validation prevents stale acceptance',async t=>{const f=await fixture(t);const l=f.registry.register('assistant',f.proposal);const r=await new LearningValidationEngine(f.registry).validate('assistant',l.id,{criteria:[{id:'check',check:()=>{f.registry.register('assistant',{...f.proposal,lesson:'new version'},{previousId:l.id});return true;}}]});assert.equal(r.status,'stale');});
