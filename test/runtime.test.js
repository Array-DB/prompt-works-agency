import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Agency, AgentRuntime, TaskStore } from '../src/agency/index.js';
function fixture(actions, allowedTools = ['echo']) {
 const manager = {selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})};
 const agency = new Agency({manager,allowedTools});
 agency.tools.register({id:'echo',validate:x=>typeof x==='string',execute:x=>x});
 return agency;
}
const tool = {type:'tool',id:'echo',input:'hello'};
test('runtime executes approved tool, finishes and persists',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-')); try {
 const store=new TaskStore(dir); const events=[];
 const result=await new AgentRuntime(fixture([tool,{type:'finish',answer:'done'}]),{store,onEvent:e=>events.push(e.type)}).run('assistant','test',{tools:['echo']});
 assert.equal(result.status,'completed'); assert.equal(result.steps[0].output,'hello'); assert.deepEqual(await store.load(result.id),result); assert.deepEqual(events,['started','tool.pending','tool.completed','finished']);
 } finally {await rm(dir,{recursive:true,force:true});}
});
test('task and host permissions both required',async()=>{
 assert.equal((await new AgentRuntime(fixture([tool])).run('assistant','test')).status,'failed');
 assert.equal((await new AgentRuntime(fixture([tool],[])).run('assistant','test',{tools:['echo']})).status,'failed');
});
test('step budget enforced',async()=>{assert.equal((await new AgentRuntime(fixture([tool,tool])).run('assistant','test',{tools:['echo'],maxSteps:1})).status,'exhausted');});
test('pre-cancelled task does not call provider',async()=>{const c=new AbortController();c.abort();assert.equal((await new AgentRuntime(fixture([])).run('assistant','test',{signal:c.signal})).status,'cancelled');});
test('malformed action fails closed',async()=>{assert.equal((await new AgentRuntime(fixture([{type:'unknown'}])).run('assistant','test')).status,'failed');});
