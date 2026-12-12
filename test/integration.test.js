import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentFactory,AgentRuntime,CognitiveEngine,SnapshotStore,TaskStore} from '../src/agency/index.js';
async function fixture(t) {const dir=await mkdtemp(join(tmpdir(),'agency-'));t.after(()=>rm(dir,{recursive:true,force:true}));return new SnapshotStore(dir);}
test('blueprints survive restart',async t=>{const store=await fixture(t);const a=new AgentFactory(new Agency());a.register({id:'researcher',instructions:'Research'});const id=await a.saveBlueprints(store);const b=new AgentFactory(new Agency());await b.restoreBlueprints(store,id);assert.equal(b.create('researcher').instructions,'Research');});
test('restore validates current permissions atomically',async t=>{const store=await fixture(t);const id=await store.save({schema:1,blueprints:[{id:'safe',instructions:'Research'},{id:'blocked',instructions:'Research',tools:['blocked']}]});const f=new AgentFactory(new Agency());await assert.rejects(f.restoreBlueprints(store,id),/permission/);assert.deepEqual(f.list(),[]);});
test('cognitive report persists',async t=>{const store=await fixture(t);const actions=[{plan:['answer']},{type:'finish',answer:'42'},{summary:'done'}];const a=new Agency({manager:{selectStartup:()=>'',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify(actions.shift())})}});const c=new CognitiveEngine(a,new AgentRuntime(a),{store});const r=await c.run('assistant','answer',{criteria:[{id:'correct',description:'correct',check:t=>t.answer==='42'}]});assert.equal(r.status,'accepted');assert.equal((await store.load(r.snapshotId)).status,'accepted');});
test('stores reject path traversal',async t=>{const store=await fixture(t);await assert.rejects(store.load('../secret'));await assert.rejects(new TaskStore(store.directory).save({id:'../secret'}));});
