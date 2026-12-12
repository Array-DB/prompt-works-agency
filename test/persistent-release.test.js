import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {Agency,AgentRuntime,CognitiveEngine,AgentMemoryStore,ExperienceEngine,MemoryRetriever} from '../src/agency/index.js';
function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'agency-rc-'));
 const file=join(dir,'memory.db');
 const actions=[{plan:['calculate']},{type:'finish',answer:'42'},{summary:'check'}];
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})}});
 const store=new AgentMemoryStore(agency,{file});
 const retriever=new MemoryRetriever({file,provider:{id:'mock',dimensions:2,embed:async()=>[1,0]}});
 const db=new DatabaseSync(file);
 t.after(()=>{db.close();retriever.close();store.close();rmSync(dir,{recursive:true,force:true});});
 return {file,agency,store,retriever,db};
}
test('evaluated experience persists, ranks and deletes its cached vector',async t=>{
 const {file,agency,store,retriever,db}=fixture(t);
 const engine=new ExperienceEngine(new CognitiveEngine(agency,new AgentRuntime(agency)),store);
 const result=await engine.run('assistant','calculate',{criteria:[{id:'exact',description:'Exact answer',check:task=>task.answer==='42'}]});
 assert.equal(result.report.status,'accepted');
 const reopened=new AgentMemoryStore(agency,{file});
 try {
 const memory=reopened.forAgent('assistant');
 assert.equal(new ExperienceEngine({run:()=>{}},reopened).recall('assistant')[0].id,result.experience.id);
 assert.equal((await retriever.search(memory,{query:'calculate'}))[0].id,result.experience.id);
 assert.equal(db.prepare('SELECT count(*) AS n FROM agency_vectors_v1').get().n,1);
 assert.equal(reopened.forAgent('developer').forget(result.experience.id),false);
 assert.equal(db.prepare('SELECT count(*) AS n FROM agency_vectors_v1').get().n,1);
 assert.equal(memory.forget(result.experience.id),true);
 assert.equal(db.prepare('SELECT count(*) AS n FROM agency_vectors_v1').get().n,0);
 assert.deepEqual(await retriever.search(memory,{query:'calculate'}),[]);
 } finally {reopened.close();}
});
test('ordinary forget rolls back if vector deletion fails',async t=>{
 const {store,retriever,db}=fixture(t);const memory=store.forAgent('developer');
 const record=memory.remember({kind:'episodic',content:'test'});
 await retriever.search(memory,{query:'test'});
 db.exec("CREATE TRIGGER reject_vector_delete BEFORE DELETE ON agency_vectors_v1 BEGIN SELECT RAISE(ABORT,'blocked'); END;");
 assert.throws(()=>memory.forget(record.id),/blocked/);
 assert.equal(memory.search()[0].id,record.id);
 assert.equal(db.prepare('SELECT count(*) AS n FROM agency_vectors_v1').get().n,1);
});
test('malformed accepted evidence is excluded from recall',t=>{
 const {store}=fixture(t);const memory=store.forAgent('assistant');
 const valid={schema:1,type:'evaluated-experience',status:'accepted',taskId:'task',objective:'objective',answer:'answer',reflectionVerified:false,checks:[{id:'check',passed:true}]};
 for(const bad of [{taskId:null},{checks:[{passed:true}]},{checks:[{id:'x',passed:true},{id:'x',passed:true}]},{reflectionVerified:true}]) memory.rememberExperience(JSON.stringify({...valid,...bad}));
 const record=memory.rememberExperience(JSON.stringify(valid));
 assert.deepEqual(new ExperienceEngine({run:()=>{}},store).recall('assistant').map(r=>r.id),[record.id]);
});
