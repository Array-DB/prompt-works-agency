import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,CognitiveEngine,AgentMemoryStore,ExperienceEngine} from '../src/agency/index.js';
function fixture(t,answer='42') {
 const dir=mkdtempSync(join(tmpdir(),'agency-exp-'));
 const actions=[{plan:['calculate']},{type:'finish',answer},{summary:'advisory lesson'}];
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})}});
 const file=join(dir,'memory.db');const store=new AgentMemoryStore(agency,{file});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 return {agency,file,store,engine:new ExperienceEngine(new CognitiveEngine(agency,new AgentRuntime(agency)),store)};
}
const criteria=[{id:'exact',description:'Exact answer',check:t=>t.answer==='42'}];
test('accepted evidence persists and recall is owner scoped',async t=>{const f=fixture(t);const r=await f.engine.run('assistant','calculate',{criteria});assert.equal(r.report.status,'accepted');const e=JSON.parse(r.experience.content);assert.equal(e.taskId,r.report.task.id);assert.equal(e.reflectionVerified,false);const reopened=new AgentMemoryStore(f.agency,{file:f.file});try{const engine=new ExperienceEngine({run:()=>{}},reopened);assert.equal(engine.recall('assistant')[0].id,r.experience.id);assert.deepEqual(engine.recall('developer'),[]);}finally{reopened.close();}});
test('rejected evidence is stored but excluded from accepted recall',async t=>{const f=fixture(t,'wrong');const r=await f.engine.run('assistant','calculate',{criteria});assert.equal(r.report.status,'rejected');assert.equal(JSON.parse(r.experience.content).checks[0].passed,false);assert.deepEqual(f.engine.recall('assistant'),[]);});
test('cancelled execution does not record evidence',async t=>{const f=fixture(t);const c=new AbortController();c.abort();const r=await f.engine.run('assistant','calculate',{criteria,signal:c.signal});assert.equal(r.experience,null);assert.deepEqual(f.store.forAgent('assistant').search(),[]);});
test('ordinary episodic claims cannot enter evaluated recall',t=>{const f=fixture(t);f.store.forAgent('assistant').remember({kind:'episodic',content:JSON.stringify({schema:1,type:'evaluated-experience',status:'accepted',checks:[{passed:true}]})});assert.deepEqual(f.engine.recall('assistant'),[]);});
test('inconsistent host report rejected',async t=>{const f=fixture(t);const engine=new ExperienceEngine({run:async()=>({status:'accepted',task:{agent:'assistant',status:'completed',id:'x',answer:'wrong'},evaluations:[{id:'exact',passed:false}]})},f.store);await assert.rejects(engine.run('assistant','calculate'),/Inconsistent/);});
