import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentTeams,TeamMailbox,SnapshotStore} from '../src/agency/index.js';
const members=()=>[{agent:'assistant',role:'researcher'},{agent:'reviewer',role:'reviewer'}];
test('team definitions are immutable and validate registered identities',()=>{
 const teams=new AgentTeams(createAgency()); const input=members(); const team=teams.register({id:'g0',members:input}); input[0].agent='developer';
 assert.equal(team.members[0].agent,'assistant'); assert.throws(()=>team.members.push({}));
 assert.throws(()=>teams.register({id:'bad',members:[{agent:'missing',role:'worker'}]}));
 assert.throws(()=>teams.register({id:'duplicate',members:[input[0],input[0]]}));
});
test('team snapshots restore and reject invalid snapshots atomically',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-team-')); try {
 const store=new SnapshotStore(dir); const teams=new AgentTeams(createAgency()); teams.register({id:'g0',members:members()});
 const restored=new AgentTeams(createAgency()); await restored.restore(store,await teams.save(store)); assert.deepEqual(restored.list(),teams.list());
 const bad=await store.save({schema:1,teams:[{id:'new',members:members()},{id:'bad',members:[{agent:'missing',role:'worker'}]}]});
 await assert.rejects(restored.restore(store,bad)); assert.equal(restored.list().length,1);
 } finally {await rm(dir,{recursive:true,force:true});}
});
test('mailbox isolates recipients and rejects outsiders',()=>{
 const team=new AgentTeams(createAgency()).register({id:'g0',members:members()}); const box=new TeamMailbox(team);
 const msg=box.send({from:'assistant',to:'reviewer',body:'Research result'}); assert.deepEqual(box.inbox('reviewer'),[msg]); assert.deepEqual(box.inbox('assistant'),[]);
 assert.throws(()=>box.send({from:'developer',to:'reviewer',body:'bad'})); assert.throws(()=>box.inbox('developer')); assert.throws(()=>{msg.body='changed';});
});
test('mailbox enforces capacity and message size',()=>{
 const box=new TeamMailbox(new AgentTeams(createAgency()).register({id:'g0',members:members()}),{maxMessages:1});
 assert.throws(()=>box.send({from:'assistant',to:'reviewer',body:'x'.repeat(16001)}));
 box.send({from:'assistant',to:'reviewer',body:'ok'}); assert.throws(()=>box.send({from:'assistant',to:'reviewer',body:'extra'}));
});
