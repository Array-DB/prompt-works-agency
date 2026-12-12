import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAgency, AgentFactory, AgentRuntime } from '../src/agency/index.js';
test('factory creates distinct immutable instances from versioned blueprints', () => {
 const agency = createAgency(); const factory = new AgentFactory(agency);
 factory.register({id:'researcher',instructions:'Research'});
 factory.register({id:'researcher',version:2,instructions:'Verify'});
 const a = factory.create('researcher'); const b = factory.create('researcher',2);
 assert.notEqual(a.id,b.id); assert.equal(b.instructions,'Verify'); assert.ok(Object.isFrozen(a.tools));
 assert.throws(()=>factory.register({id:'researcher',instructions:'Duplicate'}));
});
test('factory denies unauthorized tools and runtime rejects scope expansion', async () => {
 const agency = createAgency(); const factory = new AgentFactory(agency);
 assert.throws(()=>factory.register({id:'worker',instructions:'Work',tools:['shell']}),/permission/);
 factory.register({id:'worker',instructions:'Work'}); const a=factory.create('worker');
 await assert.rejects(new AgentRuntime(agency).run(a.id,'Work',{tools:['shell']}),/permission/);
});
test('instance restoration uses trusted blueprint rather than stored instructions', async () => {
 const dir=await mkdtemp(join(tmpdir(),'agency-'));
 try {
 const f=new AgentFactory(createAgency()); f.register({id:'worker',instructions:'Work'}); const a=f.create('worker'); await f.save(a.id,dir);
 const g=new AgentFactory(createAgency()); await assert.rejects(g.restore(a.id,dir),/Unknown blueprint/);
 g.register({id:'worker',instructions:'Work'}); assert.deepEqual(await g.restore(a.id,dir),a);
 await assert.rejects(g.restore('../bad',dir));
 } finally { await rm(dir,{recursive:true,force:true}); }
});
