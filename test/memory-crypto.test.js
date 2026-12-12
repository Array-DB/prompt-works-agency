import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createGroundZerro} from '../src/agency/index.js';

function setup(t){
  const directory=mkdtempSync(join(tmpdir(),'memory-crypt-'));
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"ok"}'})};
  let host;
  t.after(async()=>{await host?.close();rmSync(directory,{recursive:true,force:true});});
  return {
    db:()=>new DatabaseSync(join(directory,'memory.db')),
    async open(options={}){
      await host?.close();
      host=await createGroundZerro({schemaVersion:1},{directory,manager,...options});
      host.foundation.services.teams.register({id:'group',members:[{agent:'assistant',role:'owner'}]});
      host.memoryEngine.shared.grant('group','assistant',{read:true,write:true});
      return host.memoryEngine;
    }
  };
}
test('legacy migration is explicit, encrypted private and team search and retention survive restart',async t=>{
  const f=setup(t), memoryKey=randomBytes(32);
  let m=await f.open();
  const privateView=m.forAgent('assistant');
  for(let n=0;n<2;n++)privateView.remember({kind:'episodic',content:'private quartz'});
  m.forMember('group','assistant').remember({content:'shared quartz',source:'private origin'});
  await assert.rejects(f.open({memoryKey}),/migration/);
  m=await f.open();
  assert.equal(m.forAgent('assistant').search().length,2);
  m=await f.open({memoryKey,migrateMemory:true});
  m.forAgent('assistant').rememberFact({key:'stone',statement:'opal',source:'atlas'});
  m.forMember('group','assistant').remember({content:'earth',source:'atlas'});
  const db=f.db();
  try{
    const rows=db.prepare('SELECT content FROM agency_memory_v1').all();
    assert.equal(new Set(rows.map(r=>r.content)).size,3);
    const team=db.prepare('SELECT content,source FROM agency_shared_memory_v1').all();
    assert.doesNotMatch(JSON.stringify({rows,team}),/quartz|atlas|earth|private origin/);
    assert.throws(()=>db.exec("UPDATE agency_memory_v1 SET content='plain'"));
  }finally{db.close();}
  await assert.rejects(f.open(),/requires key/);
  await assert.rejects(f.open({memoryKey:randomBytes(32)}));
  m=await f.open({memoryKey});
  assert.equal((await m.search('assistant',{query:'quartz'})).length,2);
  assert.equal((await m.search('developer',{query:'quartz'})).length,0);
  assert.equal((await m.search('assistant',{team:'group',query:'quartz'}))[0].source,'private origin');
  const plan=m.governance.preview({scope:'private',owner:'assistant',deduplicate:true});
  assert.equal(m.governance.apply(plan,{confirm:true}).deleted,1);
  const [fact]=await m.search('assistant',{query:'opal'});
  assert.equal(m.forAgent('assistant').forget(fact.id),true);
  assert.equal((await (await f.open({memoryKey})).search('assistant',{query:'opal'})).length,0);
});

test('ciphertext is bound to the owner, record ID and type',async t=>{
  const f=setup(t),memoryKey=randomBytes(32);
  await assert.rejects(f.open({memoryKey:randomBytes(16)}),/32-byte/);
  const m=await f.open({memoryKey});
  m.forAgent('assistant').remember({kind:'working',content:'private'});
  const db=f.db();
  try{
    db.exec("DROP TRIGGER guard_agency_memory_v1_UPDATE; UPDATE agency_memory_v1 SET owner='developer'");
    await assert.rejects(m.search('developer',{}));
  }finally{db.close();}
});

test('encrypted retention invalidates cached vectors and expires only the selected team',async t=>{
  const f=setup(t),memoryKey=randomBytes(32);
  const m=await f.open({memoryKey,embeddingProvider:{id:'local',dimensions:2,embed:async()=>[1,0]}});
  const h=m.forAgent('assistant');
  h.remember({kind:'episodic',content:'quartz'});
  const team=m.forMember('group','assistant');
  team.remember({content:'quartz',source:'archive'});
  await m.search('assistant',{team:'group',query:'quartz',hybrid:true});
  const plan=m.governance.preview({scope:'shared',owner:'group',retentionDays:{shared:1},now:Date.now()+172800000});
  assert.throws(()=>m.governance.apply(plan),/confirmation/);
  assert.deepEqual(m.governance.apply(plan,{confirm:true}),{deleted:1,vectorsDeleted:1});
  assert.equal(team.search().length,0);
  assert.equal(h.search().length,1);
});
