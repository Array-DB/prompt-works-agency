import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentRuntime,AgentMemoryStore,ExperienceEngine,LearningEngine,LessonEngine,LearningValidationEngine,AdaptiveProfiles} from '../src/agency/index.js';
async function fixture(t, options){
 const dir=mkdtempSync(join(tmpdir(),'agency-lessons-')),file=join(dir,'memory.db');
 const agency=createAgency(options);
 const store=new AgentMemoryStore(agency,{file});
 const memory=store.forAgent('assistant');
 const record=memory.rememberExperience(JSON.stringify({schema:1,type:'evaluated-experience',taskId:'task-1',objective:'calculate',answer:'42',status:'accepted',checks:[{id:'exact',passed:true}],reflection:null,reflectionVerified:false}));
 const experience=new ExperienceEngine({run:()=>{}},store);
 const [proposal]=await new LearningEngine(experience).propose('assistant',{analyze:e=>[{lesson:'Check arithmetic',evidenceIds:[e[0].id]}]});
 const registry=new LessonEngine(experience,{file});
 t.after(()=>{registry.close();store.close();rmSync(dir,{recursive:true,force:true});});
 return {registry,experience,file,memory,record,proposal,agency,store};
}
async function setup(t,options){const f=await fixture(t,options);const l=f.registry.register('assistant',f.proposal);const profiles=new AdaptiveProfiles(f.agency,f.registry,{file:f.file});t.after(()=>profiles.close());return {...f,l,profiles,validate:()=>new LearningValidationEngine(f.registry).validate('assistant',l.id,{criteria:[{id:'check',check:()=>true}]})};}
test('approved guidance persists without modifying base agent',async t=>{const f=await setup(t);await f.validate();const original=f.agency.agents.get('assistant');const p=f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});assert.equal(p.guidance[0].lesson,'Check arithmetic');assert.equal(f.agency.agents.get('assistant'),original);assert.throws(()=>p.base.tools.push('shell'));const reopened=new AdaptiveProfiles(f.agency,f.registry,{file:f.file});try{assert.deepEqual(reopened.get('assistant'),p);}finally{reopened.close();}});
test('approval requires confirmation, validation and ownership',async t=>{const f=await setup(t);assert.throws(()=>f.profiles.approve('assistant',{lessonIds:[f.l.id]}),/confirmation/);assert.throws(()=>f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true}),/validated/);await f.validate();assert.throws(()=>f.profiles.approve('developer',{lessonIds:[f.l.id],confirm:true}),/validated/);assert.equal(f.profiles.get('developer'),null);});
test('deleted evidence invalidates approved guidance',async t=>{const f=await setup(t);await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.memory.forget(f.record.id);assert.throws(()=>f.profiles.get('assistant'),/evidence/);});
test('new lesson revision invalidates guidance and explicit empty approval clears it',async t=>{const f=await setup(t);await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.registry.register('assistant',{...f.proposal,lesson:'new version'},{previousId:f.l.id});assert.throws(()=>f.profiles.get('assistant'),/Stale/);assert.deepEqual(f.profiles.approve('assistant',{lessonIds:[],confirm:true}).guidance,[]);});
test('rollback appends a version and preserves history',async t=>{const f=await setup(t);await f.validate();const a=f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});const b=f.profiles.approve('assistant',{lessonIds:[],confirm:true,expectedVersion:a.version});const c=f.profiles.rollback('assistant',a.version,{confirm:true,expectedVersion:b.version});assert.equal(c.version,3);assert.equal(c.restoredFrom,1);assert.deepEqual(c.guidance,a.guidance);assert.deepEqual(f.profiles.history('assistant').map(p=>p.version),[3,2,1]);assert.throws(()=>c.guidance[0].evidenceIds.push('fake'));});
test('stale updates and unconfirmed rollback leave history unchanged',async t=>{const f=await setup(t);f.profiles.approve('assistant',{lessonIds:[],confirm:true});assert.throws(()=>f.profiles.approve('assistant',{lessonIds:[],confirm:true,expectedVersion:0}),/Stale/);assert.throws(()=>f.profiles.rollback('assistant',1,{expectedVersion:1}),/confirmation/);assert.equal(f.profiles.history('assistant').length,1);assert.deepEqual(f.profiles.history('developer'),[]);});
test('rollback rejects deleted evidence without changing current profile',async t=>{const f=await setup(t);await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.profiles.approve('assistant',{lessonIds:[],confirm:true});f.memory.forget(f.record.id);assert.throws(()=>f.profiles.rollback('assistant',1,{confirm:true,expectedVersion:2}),/evidence/);assert.equal(f.profiles.get('assistant').version,2);});
function mock(complete){return {selectStartup:()=> 'mock',parseTarget:()=>({}),complete};}
test('adaptive opt-in sends separate guidance and pins metadata; baseline unchanged',async t=>{
 const calls=[];const f=await setup(t,{manager:mock(async req=>{calls.push(req);return {text:JSON.stringify({type:'finish',answer:'42'})};})});await f.validate();const p=f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});
 const runtime=new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles});
 const baseline=await runtime.run('assistant','calculate');const task=await runtime.run('assistant','calculate',{adaptive:true});
 assert.equal(baseline.adaptive,undefined);assert.equal(JSON.parse(calls[0].messages[0].content).approvedGuidance,undefined);assert.equal(task.status,'completed');assert.deepEqual(task.adaptive,{version:p.version,lessonIds:[f.l.id]});assert.equal(calls[1].system,calls[0].system);assert.equal(JSON.parse(calls[1].messages[0].content).approvedGuidance[0].lesson,'Check arithmetic');assert.equal(JSON.stringify(task).includes('Check arithmetic'),false);
});
test('adaptive execution rejects missing or invalid evidence before inference',async t=>{
 let calls=0;const f=await setup(t,{manager:mock(async()=>{calls++;return {text:'{}'};})});const runtime=new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles});await assert.rejects(runtime.run('assistant','calculate',{adaptive:true}),/No approved/);await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.memory.forget(f.record.id);await assert.rejects(runtime.run('assistant','calculate',{adaptive:true}),/evidence/);assert.equal(calls,0);
});
test('profile change during inference fails closed before tool invocation',async t=>{
 let f,executed=0;f=await setup(t,{allowedTools:['probe'],manager:mock(async()=>{f.profiles.approve('assistant',{lessonIds:[],confirm:true});return {text:JSON.stringify({type:'tool',id:'probe',input:{}})};})});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.agency.tools.register({id:'probe',validate:()=>true,execute:()=>{executed++;}});const task=await new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles}).run('assistant','calculate',{adaptive:true,tools:['probe']});assert.equal(task.status,'failed');assert.match(task.error,/profile changed/);assert.equal(executed,0);assert.equal(task.adaptive.version,1);
});
test('adaptive guidance cannot expand task tool permissions',async t=>{
 let executed=0;const f=await setup(t,{allowedTools:['probe'],manager:mock(async()=>({text:JSON.stringify({type:'tool',id:'probe',input:{}})}))});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.agency.tools.register({id:'probe',validate:()=>true,execute:()=>{executed++;}});const task=await new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles}).run('assistant','calculate',{adaptive:true});assert.equal(task.status,'failed');assert.match(task.error,/Task tool permission denied/);assert.equal(executed,0);
});

test('paired evaluation detects improvement and persists report',async t=>{
 const {AdaptiveEvaluator,SnapshotStore}=await import('../src/agency/index.js');
 const f=await setup(t,{manager:mock(async req=>({text:JSON.stringify({type:'finish',answer:JSON.parse(req.messages[0].content).approvedGuidance?'42':'41'})}))});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});
 const store=new SnapshotStore(join(f.file,'..','reports'));const evaluator=new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles}),{store});
 const {report,snapshotId}=await evaluator.compare('assistant','calculate',{maxSteps:2,criteria:[{id:'exact',check:t=>t.answer==='42'}]});assert.equal(report.status,'improved');assert.equal(report.resources.allocatedSteps,4);assert.deepEqual(await store.load(snapshotId),report);
});
test('paired evaluation recommends rollback without modifying profile',async t=>{
 const {AdaptiveEvaluator}=await import('../src/agency/index.js');const f=await setup(t,{manager:mock(async req=>({text:JSON.stringify({type:'finish',answer:JSON.parse(req.messages[0].content).approvedGuidance?'41':'42'})}))});await f.validate();const p=f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});const {report}=await new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles})).compare('assistant','calculate',{criteria:[{id:'exact',check:t=>t.answer==='42'}]});assert.equal(report.status,'regressed');assert.equal(report.recommendation,'consider-rollback');assert.deepEqual(f.profiles.get('assistant'),p);
});
test('paired evaluation fails inconclusive on changed profile',async t=>{
 const {AdaptiveEvaluator}=await import('../src/agency/index.js');let f;f=await setup(t,{manager:mock(async()=>{f.profiles.approve('assistant',{lessonIds:[],confirm:true});return {text:JSON.stringify({type:'finish',answer:'42'})};})});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});const {report}=await new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles})).compare('assistant','calculate',{criteria:[{id:'exact',check:()=>true}]});assert.equal(report.status,'inconclusive');assert.equal(report.arms.adaptive,undefined);
});
test('paired evaluation rejects sparse criteria and respects cancellation',async t=>{
 const {AdaptiveEvaluator}=await import('../src/agency/index.js');let calls=0;const f=await setup(t,{manager:mock(async()=>{calls++;return {text:'{}'};})});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});const evaluator=new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles}));await assert.rejects(evaluator.compare('assistant','calculate',{criteria:Array(1)}),/Invalid criteria/);const controller=new AbortController();controller.abort();const {report}=await evaluator.compare('assistant','calculate',{signal:controller.signal,criteria:[{id:'exact',check:()=>true}]});assert.equal(report.status,'cancelled');assert.equal(calls,0);
});

test('mixed criterion gains cannot conceal a lost passing criterion',async t=>{
 const {AdaptiveEvaluator}=await import('../src/agency/index.js');
 const f=await setup(t,{manager:mock(async req=>({text:JSON.stringify({type:'finish',answer:JSON.parse(req.messages[0].content).approvedGuidance?'new':'old'})}))});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});
 const {report}=await new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles})).compare('assistant','calculate',{criteria:[{id:'preserve',check:t=>t.answer==='old'},{id:'gain1',check:t=>t.answer==='new'},{id:'gain2',check:t=>t.answer==='new'}]});
 assert.equal(report.arms.baseline.score,1);assert.equal(report.arms.adaptive.score,2);assert.equal(report.status,'regressed');assert.equal(report.recommendation,'consider-rollback');
});
test('paired evaluation deadline includes criterion execution',async t=>{
 const {AdaptiveEvaluator}=await import('../src/agency/index.js');
 const f=await setup(t,{manager:mock(async()=>({text:JSON.stringify({type:'finish',answer:'42'})}))});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});
 const {report}=await new AdaptiveEvaluator(new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles})).compare('assistant','calculate',{maxDurationMs:100,criteria:[{id:'slow',check:async()=>{await new Promise(r=>setTimeout(r,150));return true;}}]});
 assert.equal(report.status,'exhausted');assert.equal(report.recommendation,'reevaluate');assert.equal(report.arms.adaptive,undefined);
});
test('legacy current profile migrates once and supports rollback',async t=>{
 const {DatabaseSync}=await import('node:sqlite');const f=await setup(t);await f.validate();const p=f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});
 const db=new DatabaseSync(f.file);try{db.exec('DROP TABLE agency_profile_history_v1');}finally{db.close();}
 const reopened=new AdaptiveProfiles(f.agency,f.registry,{file:f.file});try{assert.deepEqual(reopened.get('assistant'),p);assert.equal(reopened.history('assistant').length,1);reopened.approve('assistant',{lessonIds:[],confirm:true,expectedVersion:1});assert.equal(reopened.rollback('assistant',1,{confirm:true,expectedVersion:2}).version,3);}finally{reopened.close();}
});
test('intermediate checkpoints omit direct recalled memory and guidance text',async t=>{
 const {TaskStore}=await import('../src/agency/index.js');let calls=0;const f=await setup(t,{allowedTools:['probe'],manager:mock(async()=>({text:JSON.stringify(calls++===0?{type:'tool',id:'probe',input:{}}:{type:'finish',answer:'42'})}))});await f.validate();f.profiles.approve('assistant',{lessonIds:[f.l.id],confirm:true});f.memory.remember({kind:'episodic',content:'calculate PRIVATE_RECALL_MARKER'});f.agency.tools.register({id:'probe',validate:()=>true,execute:()=>null});
 const store=new TaskStore(join(f.file,'..','tasks'));const events=[];const runtime=new AgentRuntime(f.agency,{adaptiveProfiles:f.profiles,memoryStore:f.store,store,onEvent:e=>events.push(e)});
 const task=await runtime.run("assistant","calculate",{adaptive:true,memory:true,tools:["probe"]});assert.equal(task.status,"completed");assert.ok(events.some(e=>e.type==="tool.pending"));assert.ok(task.memory.recalledIds.length);for(const value of [...events,await store.load(task.id)]){assert.equal(JSON.stringify(value).includes("PRIVATE_RECALL_MARKER"),false);assert.equal(JSON.stringify(value).includes("Check arithmetic"),false);}
});
