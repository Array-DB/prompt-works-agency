import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Agency, AgentRuntime, AgentMemoryStore } from '../src/agency/index.js';
function fixture(t, action = {type:'finish',answer:'result'}) {
 const dir=mkdtempSync(join(tmpdir(),'agency-life-')); const prompts=[];
 const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async(messages)=>{prompts.push(JSON.stringify(messages));return {text:JSON.stringify(action)};}}});
 const store=new AgentMemoryStore(agency,{file:join(dir,'memory.db')});
 t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true});});
 return {store,prompts,runtime:new AgentRuntime(agency,{memoryStore:store})};
}
test('opt-in lifecycle records experience and removes working record',async t=>{
 const {store,runtime}=fixture(t); const r=await runtime.run('assistant','architecture',{memory:true});
 assert.equal(r.status,'completed'); assert.equal(r.memory.workingRemoved,true);
 const records=store.forAgent('assistant').search(); assert.equal(records.length,1);
 assert.equal(records[0].id,r.memory.experienceId); assert.equal(JSON.parse(records[0].content).verified,false);
});
test('recall is owner scoped and bounded',async t=>{
 const {store,runtime}=fixture(t); const a=store.forAgent('assistant');
 for(let i=0;i<7;i++)a.remember({kind:'episodic',content:'architecture '+i});
 store.forAgent('developer').remember({kind:'episodic',content:'architecture private'});
 const r=await runtime.run('assistant','architecture',{memory:true});
 assert.equal(r.memory.recalledIds.length,5); assert.ok(r.memory.recalledIds.every(id=>a.search().some(x=>x.id===id)));
 assert.equal(Object.hasOwn(r.memory,'context'),false);
});
test('memory disabled by default',async t=>{
 const {store,runtime}=fixture(t); const r=await runtime.run('assistant','architecture');
 assert.equal(r.memory,undefined);assert.deepEqual(store.forAgent('assistant').search(),[]);
});
test('failed and cancelled tasks do not record experiences',async t=>{
 const {store,runtime}=fixture(t,{type:'invalid'}); const r=await runtime.run('assistant','architecture',{memory:true});
 assert.equal(r.status,'failed'); assert.deepEqual(store.forAgent('assistant').search(),[]);
 const c=new AbortController();c.abort(); const x=await runtime.run('assistant','architecture',{memory:true,signal:c.signal});
 assert.equal(x.status,'cancelled');assert.deepEqual(store.forAgent('assistant').search(),[]);
});
