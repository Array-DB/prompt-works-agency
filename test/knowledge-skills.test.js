import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,CapabilityRegistry,KnowledgeBase,augmentKnowledge,loadAgentInstructions,ProtocolRegistry,SkillRegistry} from '../src/agency/index.js';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'agency-knowledge-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
test('persistent knowledge and literal retrieval',async t=>{const file=join(fixture(t),'kb.db');let kb=new KnowledgeBase(file);const id=kb.ingest({source:'manual',content:'Architecture guide'});kb.close();kb=new KnowledgeBase(file);try{const r=await augmentKnowledge(kb,'architecture');assert.equal(r.sources[0].documentId,id);assert.match(r.prompt,/untrusted evidence/);assert.equal(kb.remove(id),true);assert.deepEqual(await kb.retrieve('architecture'),[]);}finally{kb.close();}});
test('chunk offsets and source provenance',async t=>{const kb=new KnowledgeBase(join(fixture(t),'kb.db'));try{kb.ingest({source:'manual',content:'x'.repeat(1100)+' unique'});const [r]=await kb.retrieve('unique');assert.equal(r.offset,900);assert.equal(r.source,'manual');}finally{kb.close();}});
test('embedding adapter and cancellation',async t=>{const kb=new KnowledgeBase(join(fixture(t),'kb.db'));try{kb.ingest({source:'a',content:'cat'});const r=await kb.retrieve('feline',{embedding:{dimensions:2,embed:async()=>[1,0]}});assert.equal(r.length,1);await assert.rejects(kb.retrieve('x',{embedding:{dimensions:2,embed:async()=>[0,0]}}));const c=new AbortController();c.abort();await assert.rejects(kb.retrieve('x',{signal:c.signal}));}finally{kb.close();}});
test('explicit AGENTS.md and immutable protocol versions',t=>{const dir=fixture(t);writeFileSync(join(dir,'AGENTS.md'),'Review carefully');const p=new ProtocolRegistry();const entry=p.register({id:'review',instructions:loadAgentInstructions(dir).instructions});assert.equal(entry.instructions,'Review carefully');assert.ok(Object.isFrozen(entry));assert.throws(()=>p.register(entry));});
test('skills reuse capability permission ceilings',()=>{const a=new Agency();a.tools.register({id:'read',validate:()=>true,execute:()=>null});a.agents.register({id:'reader',instructions:'Read',tools:['read']});const c=new CapabilityRegistry(a);c.register({id:'reading',tools:['read']});const p=new ProtocolRegistry();p.register({id:'review',instructions:'Review'});const s=new SkillRegistry(a,c,p);s.register({id:'review',protocol:'review@1',capabilities:['reading@1']});assert.throws(()=>s.resolve('reader','review@1'));assert.throws(()=>s.resolve('assistant','review@1',{allowedTools:['read']}));assert.deepEqual(s.resolve('reader','review@1',{allowedTools:['read']}).composition.tools,['read']);});

test('identified embeddings persist across reopen and deletion clears vectors',async t=>{
 const file=join(fixture(t),'kb.db'); let kb=new KnowledgeBase(file); let calls=0;
 const embedding={id:'test-v1',dimensions:2,embed:async()=>{calls++;return [1,0];}};
 const id=kb.ingest({source:'manual',content:'cat'});
 await kb.retrieve('feline',{embedding}); assert.equal(calls,2); kb.close();
 kb=new KnowledgeBase(file); try {await kb.retrieve('feline',{embedding});assert.equal(calls,3);assert.equal(kb.inventory().documents,1);assert.equal(kb.remove(id),true);assert.equal(kb.inventory().documents,0);assert.deepEqual(await kb.retrieve('feline',{embedding}),[]);}finally{kb.close();}
});
test('aborted embedding cannot produce retrieval results',async t=>{
 const kb=new KnowledgeBase(join(fixture(t),'kb.db'));const c=new AbortController();
 try{kb.ingest({source:'a',content:'cat'});await assert.rejects(kb.retrieve('cat',{signal:c.signal,embedding:{id:'test',dimensions:2,embed:async()=>{c.abort();return [1,0];}}}));}finally{kb.close();}
});

test('older documents are indexed on upgrade and retrieved beyond 100 with literal search and cancellation',async t=>{
  const {DatabaseSync}=await import('node:sqlite');
  const file=join(fixture(t),'legacy.db');
  const db=new DatabaseSync(file);
  db.exec("CREATE TABLE agency_documents_v1(id TEXT PRIMARY KEY,source TEXT NOT NULL,content TEXT NOT NULL); INSERT INTO agency_documents_v1 VALUES('old','archive','quartz xy')");
  db.close();
  const kb=new KnowledgeBase(file);
  t.after(()=>kb.close());
  for(let n=0;n<115;n++)kb.ingest({source:'manual',content:'other mineral'});
  for(const query of ['QUARTZ','xy','quart'])assert.equal((await kb.retrieve(query))[0].documentId,'old');
  assert.deepEqual(await kb.retrieve('"*"'),[]);
  const controller=new AbortController();
  const pending=kb.retrieve('other',{signal:controller.signal});
  controller.abort();
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(kb.remove('old'),true);
  assert.deepEqual(await kb.retrieve('quartz'),[]);
});

test('Ground Zerro strict citation mode rejects absent, invented and deleted references',async t=>{
  const {createGroundZerro}=await import('../src/agency/index.js');
  let answer='no sources';
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer})})};
  const host=await createGroundZerro({schemaVersion:1},{directory:fixture(t),manager});
  try {
    const id=host.knowledge.ingest({source:'archive',content:'quartz'});
    const ask=()=>host.runWithKnowledge('assistant','quartz',{requireCitations:true});
    await assert.rejects(ask(),/citation/);
    answer='[doc:'+id+'@900]';
    await assert.rejects(ask(),/citation/);
    answer='[doc:'+id+'@0]';
    const result=await ask();
    assert.deepEqual(result.citations,[{documentId:id,source:'archive',offset:0}]);
    host.knowledge.remove(id);
    assert.throws(()=>host.knowledge.citations(answer,result.sources),/stale/);
  }finally{await host.close();}
});

test('strict RAG refuses empty evidence, tool grants and revoked retrieval before inference',async t=>{
 const {createGroundZerro}=await import('../src/agency/index.js');
 let calls=0;
 const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>{calls++;throw Error('unexpected inference');}};
 const host=await createGroundZerro({schemaVersion:1},{directory:fixture(t),manager});
 try{
   const ask=extra=>host.runWithKnowledge('assistant','quartz',{requireCitations:true,...extra});
   await assert.rejects(ask({}),/evidence/);
   host.knowledge.ingest({source:'manual',content:'quartz'});
   await assert.rejects(ask({tools:['write']}),/tool-free/);
   const embedding={dimensions:1,embed:async()=>{host.foundation.services.lifecycle.transition('assistant','suspended');return [1];}};
   await assert.rejects(ask({retrieval:{embedding}}),/denied/);
   assert.equal(calls,0);
 }finally{await host.close();}
});
