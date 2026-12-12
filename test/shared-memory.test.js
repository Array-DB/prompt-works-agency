import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAgency, AgentTeams, SharedMemoryStore, AgentMemoryStore } from '../src/agency/index.js';
function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'agency-shared-'));
  const agency=createAgency(), teams=new AgentTeams(agency);
  teams.register({id:'ground',members:[{agent:'developer',role:'writer'},{agent:'reviewer',role:'reader'}]});
  teams.register({id:'other',members:[{agent:'reviewer',role:'reader'},{agent:'assistant',role:'writer'}]});
  const file=join(dir,'memory.db');
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return {agency,teams,file};
}
test('shared memory denies by default and enforces separate read/write grants',t=>{
  const {teams,file}=setup(t), store=new SharedMemoryStore(teams,{file});
  try {
    const writer=store.forMember('ground','developer'), reader=store.forMember('ground','reviewer');
    assert.throws(()=>writer.remember({content:'test',source:'host'}),/denied/);
    store.grant('ground','developer',{write:true}); store.grant('ground','reviewer',{read:true});
    const record=writer.remember({content:'test',source:'host'});
    assert.equal(reader.search()[0].id,record.id); assert.equal(reader.search()[0].author,'developer');
    assert.throws(()=>writer.search(),/denied/); assert.throws(()=>reader.remember({content:'test',source:'host'}),/denied/);
  } finally {store.close();}
});
test('revocation affects existing handles and outsiders are denied',t=>{
  const {teams,file}=setup(t), store=new SharedMemoryStore(teams,{file});
  try {assert.throws(()=>store.forMember('ground','assistant'),/denied/); store.grant('ground','reviewer',{read:true}); const reader=store.forMember('ground','reviewer'); assert.deepEqual(reader.search(),[]); store.revoke('ground','reviewer'); assert.throws(()=>reader.search(),/denied/);} finally {store.close();}
});
test('records persist but grants reset; team and private memory remain isolated',t=>{
  const {agency,teams,file}=setup(t); let store=new SharedMemoryStore(teams,{file});
  store.grant('ground','developer',{write:true}); store.forMember('ground','developer').remember({content:'shared',source:'host'}); store.close();
  store=new SharedMemoryStore(teams,{file}); const privateStore=new AgentMemoryStore(agency,{file});
  try {privateStore.forAgent('developer').remember({kind:'episodic',content:'private'}); const reader=store.forMember('ground','reviewer'); assert.throws(()=>reader.search(),/denied/); store.grant('ground','reviewer',{read:true}); store.grant('other','reviewer',{read:true}); assert.equal(reader.search().length,1); assert.deepEqual(store.forMember('other','reviewer').search(),[]); assert.deepEqual(reader.search({query:'private'}),[]); assert.equal(privateStore.forAgent('developer').search().length,1);} finally {privateStore.close();store.close();}
});
test('shared memory validates records and bounded literal search',t=>{
  const {teams,file}=setup(t), store=new SharedMemoryStore(teams,{file});
  try {store.grant('ground','developer',{read:true,write:true}); const m=store.forMember('ground','developer'); assert.throws(()=>m.remember({content:'x',source:''}),/Invalid/); assert.throws(()=>m.search({limit:101}),/Invalid/); m.remember({content:'100% done',source:'host'}); m.remember({content:'other',source:'host'}); assert.equal(m.search({query:'%'}).length,1); assert.equal(m.search({limit:1}).length,1);} finally {store.close();}
});
