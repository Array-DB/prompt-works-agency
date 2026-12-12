import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGroundZerro} from '../src/agency/index.js';
const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async({}={})=>({text:'{"type":"finish","answer":"42"}'})};
async function setup(t, responses=[]){const directory=await mkdtemp(join(tmpdir(),'g0-'));const m={...manager,complete:async()=>({text:responses.shift()??'{"type":"finish","answer":"42"}'})};const g=await createGroundZerro({schemaVersion:1},{directory,manager:m});t.after(async()=>{await g.close();await rm(directory,{recursive:true,force:true});});return {g,directory,m};}
test('research composition integrates runtime memory',async t=>{const {g}=await setup(t);const result=await g.foundation.gateway.run('assistant','test',{memory:true});assert.equal(result.status,'completed');assert.equal(g.memory.forAgent('assistant').search({kind:'episodic'}).length,1);});
test('cognitive experience is evaluated and persisted',async t=>{const {g}=await setup(t,['{"plan":["calculate"]}','{"type":"finish","answer":"42"}','{"summary":"checked"}']);const r=await g.cognitive('assistant','calculate',{criteria:[{id:'answer',description:'correct',check:t=>t.answer==='42'}],memory:true});assert.equal(r.report.status,'accepted');assert.ok(r.experience.id);});
test('generated identity requires approval and survives restart',async t=>{const {g,directory,m}=await setup(t,['{"id":"researcher","instructions":"Research","tools":[]}']);const p=await g.proposeAgent('assistant','research');assert.throws(()=>g.approveAgent(p));assert.throws(()=>g.approveAgent({...p},{confirm:true}));g.approveAgent(p,{confirm:true});await g.close();const restored=await createGroundZerro({schemaVersion:1},{directory,manager:m});try{assert.equal(restored.foundation.services.lifecycle.get('researcher').state,'active');}finally{await restored.close();}});
test('research benchmarks persist reports',async t=>{const {g}=await setup(t);g.benchmarks.register({id:'arithmetic',cases:[{id:'one',objective:'6 times 7',check:t=>t.answer==='42'}]});const r=await g.experiment('assistant','arithmetic@1');assert.equal(r.report.status,'completed');assert.equal((await g.research.load(r.snapshotId)).id,r.report.id);});
test('closed research interface rejects new work',async t=>{const {g}=await setup(t);await g.close();await assert.rejects(g.cognitive('assistant','test'),/closed/);});

test('loopback memory and document tenants survive restart with scoped reads and deletion',async t=>{
 const {g,directory,m}=await setup(t);
 const connect=async(host,agent,key,writable=false)=>{
   const token=key.repeat(40);
   const server=host.createDataServer({agent,token,writable});
   const {port}=await server.listen();
   return async(path,body,expected=200,bearer=token)=>{
     const response=await fetch('http://127.0.0.1:'+port+'/'+path,{method:body?'POST':'DELETE',headers:{authorization:'Bearer '+bearer,'content-type':'application/json'},body:JSON.stringify(body)});
     assert.equal(response.status,expected,path);
     return response.json();
   };
 };
 const a=await connect(g,'assistant','a',true),b=await connect(g,'developer','b',true),reader=await connect(g,'assistant','r');
 assert.throws(()=>g.createDataServer({agent:'developer',token:'a'.repeat(40)}),/binding/);
 g.memory.forAgent('assistant').remember({kind:'episodic',content:'cobalt private'});
 const ids={};
 for(const kind of ['memory','documents']){
   const payload={content:'cobalt research',...(kind==='documents'?{source:'report'}:{})};
   ids[kind]=(await a(kind,payload,201)).id;
   await a(kind,{...payload,agent:'developer'},400);
   await reader(kind,payload,403);
   await b(kind+'/search',{query:'cobalt'},401,'a'.repeat(40));
   assert.deepEqual(await b(kind+'/search',{query:'cobalt'}),[]);
   assert.equal((await reader(kind+'/search',{query:'cobalt'})).length,1);
   await b(kind+'/'+ids[kind],null,404);
 }
 await a('tasks',{agent:'assistant',objective:'run'},404);
 assert.equal(g.knowledge.inventory().documents,0);
 await g.close();
 await assert.rejects(a('memory/search',{query:'cobalt'}));
 const next=await createGroundZerro({schemaVersion:1},{directory,manager:m});
 t.after(()=>next.close());
 const again=await connect(next,'assistant','c',true);
 for(const kind of ['memory','documents']){
   assert.equal((await again(kind+'/search',{query:'cobalt'})).length,1);
   await again(kind+'/'+ids[kind],null);
   assert.deepEqual(await again(kind+'/search',{query:'cobalt'}),[]);
 }
 next.foundation.services.lifecycle.transition('assistant','suspended');
 await again('memory/search',{query:'cobalt'},400);
 await again('documents',{source:'a',content:'b'},400);
});

test('host reviews evidence, validates and activates guidance only for the active identity',async t=>{
 const {g}=await setup(t,['{"plan":["calculate"]}','{"type":"finish","answer":"42"}','{"summary":"checked"}']);
 await g.cognitive('assistant','calculate',{criteria:[{id:'answer',description:'correct',check:t=>t.answer==='42'}],memory:true});
 const analyze=rows=>[{lesson:'Verify arithmetic',evidenceIds:[rows[0].id]}];
 const [item]=await g.proposeLessons('assistant',{analyze});
 const yes={confirm:true};
 assert.throws(()=>g.registerLesson('assistant',item),/reviewed/i);
 assert.throws(()=>g.registerLesson('assistant',{...item},yes),/reviewed/i);
 const lesson=g.registerLesson('assistant',item,yes);
 assert.throws(()=>g.registerLesson('assistant',item,yes),/reviewed/i);
 const options={lessonIds:[lesson.id],confirm:true};
 assert.throws(()=>g.profiles.approve('assistant',options),/validated/);
 const identity=g.foundation.services.lifecycle;
 const suspend=()=>identity.transition('assistant','suspended');
 await assert.rejects(g.validateLesson('assistant',lesson.id,{criteria:[{id:'test',check:()=>{suspend();return true;}}]}),/denied/);
 assert.throws(()=>g.lessons.get('assistant',lesson.id),/denied/);
 identity.transition('assistant','active');
 assert.equal(g.lessons.get('assistant',lesson.id).status,'proposed');
 await g.validateLesson('assistant',lesson.id,{criteria:[{id:'test',check:x=>x.lesson===item.lesson}]});
 const profile=g.profiles.approve('assistant',options);
 assert.equal(profile.guidance[0].lesson,item.lesson);
 const handle=g.memoryEngine.forAgent('assistant');
 await assert.rejects(g.proposeLessons('assistant',{analyze:rows=>{suspend();return analyze(rows);}}),/denied/);
 for(const action of [()=>handle.search(),()=>g.profiles.get('assistant'),()=>g.profiles.approve('assistant',options),()=>g.foundation.queue.submit('assistant','work')])assert.throws(action,/denied/);
 await assert.rejects(g.foundation.gateway.run('assistant','work',{adaptive:true}),/denied/);
});

test('passive network context is persistent, agent-bound and revoked on suspension',async t=>{
 const {g,directory,m}=await setup(t);
 const first=g.network('assistant'),second=g.network('developer');
 first.observe({cmd:'curl https://docs.example.org/manual?private=hidden',exitCode:0});
 assert.match(first.context(),/docs.example.org/);
 assert.doesNotMatch(JSON.stringify(first.list()),/hidden/);
 assert.equal(second.context(),null);
 assert.throws(()=>first.forget('all'),/confirmation/);
 await g.close();
 assert.throws(()=>first.list(),/closed/);
 const next=await createGroundZerro({schemaVersion:1},{directory,manager:m});
 try{
   const restored=next.network('assistant');
   assert.equal(restored.list().length,1);
   assert.equal(next.network('developer').forget('all',{confirm:true}),0);
   assert.equal(restored.forget('docs.example.org',{confirm:true}),1);
   assert.equal(restored.context(),null);
   next.foundation.services.lifecycle.transition('assistant','suspended');
   assert.throws(()=>restored.list(),/denied/);
 }finally{await next.close();}
});

test('suspension invalidates existing raw private, team, lesson and mailbox access',async t=>{
 const {g}=await setup(t);
 const {teams,lifecycle}=g.foundation.services;
 const agent='assistant';
 teams.register({id:'lab',members:[{agent,role:'writer'}]});
 const shared=g.memoryEngine.shared;
 shared.grant('lab',agent,{read:true,write:true});
 const personal=g.memory.forAgent(agent),team=shared.forMember('lab',agent);
 const item=personal.remember({kind:'working',content:'persist'});
 team.remember({content:'persist',source:'review'});
 lifecycle.transition(agent,'suspended');
 for(const call of [()=>personal.forget(item.id),()=>personal.search(),()=>team.search(),
   ()=>team.remember({content:'deny',source:'review'}),()=>g.lessons.list(agent),
   ()=>g.agents.inbox(agent),()=>g.profiles.history(agent)])assert.throws(call,/denied/);
 lifecycle.transition(agent,'active');
 assert.equal(personal.search().length,1);
 assert.equal(team.search().length,1);
});
