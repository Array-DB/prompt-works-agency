import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFoundation,MemoryEngine,ollamaEmbeddings,createStudio} from '../src/agency/index.js';
const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"42"}'})};
async function setup(t,opts={}){const directory=await mkdtemp(join(tmpdir(),'memory-engine-'));const f=createFoundation({schemaVersion:1},{manager});const m=new MemoryEngine(f.agency,f.services.teams,{directory,...opts});t.after(async()=>{await m.close();await f.close();await rm(directory,{recursive:true,force:true});});return {m,f,directory};}
test('private semantic records stay owner scoped',async t=>{const {m}=await setup(t);m.forAgent('assistant').rememberFact({key:'x',statement:'hello',source:'host'});assert.equal((await m.search('assistant',{query:'hello'})).length,1);assert.equal((await m.search('developer',{query:'hello'})).length,0);});
test('shared grants rechecked on existing handles',async t=>{const {m,f}=await setup(t);f.services.teams.register({id:'team',members:[{agent:'assistant',role:'worker'}]});const h=m.forMember('team','assistant');assert.throws(()=>h.search());m.shared.grant('team','assistant',{read:true,write:true});h.remember({content:'hello',source:'host'});assert.equal((await m.search('assistant',{team:'team',query:'hello'})).length,1);m.shared.revoke('team','assistant');assert.throws(()=>h.search());});
test('local Ollama embedding request is fixed and validated',async()=>{const p=ollamaEmbeddings({model:'test',dimensions:2,fetcher:async(url,o)=>{assert.equal(url,'http://127.0.0.1:11434/api/embed');assert.equal(o.redirect,'error');assert.equal(JSON.parse(o.body).truncate,false);return {ok:true,json:async()=>({embeddings:[[1,2]]})};}});assert.deepEqual(await p.embed('x'),[1,2]);});
test('hybrid search uses scoped records',async t=>{const {m}=await setup(t,{provider:{id:'mock',dimensions:2,embed:async()=>[1,0]}});m.forAgent('assistant').remember({kind:'episodic',content:'hello'});assert.equal((await m.search('assistant',{query:'hello',hybrid:true}))[0].score,1);});
test('retention previews before explicit deletion',async t=>{const {m}=await setup(t,{retention:[{scope:'private',owner:'assistant',deduplicate:true}]});const h=m.forAgent('assistant');for(let i=0;i<2;i++)h.remember({kind:'episodic',content:'same'});assert.equal(m.maintain()[0].records.length,1);assert.equal(h.search().length,2);assert.equal(m.maintain({confirm:true})[0].deleted,1);});
test('duplicate anchor deletion invalidates maintenance preview',async t=>{const {m}=await setup(t);const h=m.forAgent('assistant');for(let i=0;i<2;i++)h.remember({kind:'episodic',content:'same'});const p=m.governance.preview({scope:'private',owner:'assistant',deduplicate:true});h.forget(h.search().find(r=>r.id!==p.records[0].id).id);assert.throws(()=>m.governance.apply(p,{confirm:true}),/anchor/);assert.equal(h.search().length,1);});
test('lifecycle guard rechecked on memory handles',async t=>{let allowed=true;const {m}=await setup(t,{guard:()=>{if(!allowed)throw Error('denied');}});const h=m.forAgent('assistant');allowed=false;assert.throws(()=>h.search(),/denied/);});
test('Studio exposes counts not memory content',async t=>{const directory=await mkdtemp(join(tmpdir(),'memory-studio-'));const token='a'.repeat(32);const s=createStudio({schemaVersion:1},{manager,token,lifecycleFile:join(directory,'agents.db'),memoryDirectory:directory});t.after(async()=>{await s.server.close();await s.close();await rm(directory,{recursive:true,force:true});});s.memoryEngine.forAgent('assistant').remember({kind:'episodic',content:'private secret'});const {port}=await s.server.listen(0);const r=await fetch(`http://127.0.0.1:${port}/overview`,{headers:{authorization:'Bearer '+token}});const data=await r.json();assert.equal(data.memory.find(x=>x.agent==='assistant').recent.episodic,1);assert.ok(!JSON.stringify(data).includes('private secret'));});

test('long sessions retain old literal matches across restart and never embed another owner',async t=>{
  const seen=[];
  const provider={id:'corpus',dimensions:2,embed:async text=>{seen.push(text);return [1,0];}};
  const {m,f,directory}=await setup(t,{provider});
  const old=m.forAgent('assistant');
  for(const agent of ['assistant','reviewer']){
    const h=m.forAgent(agent);
    for(let i=0;i<160;i++)h.remember({kind:'episodic',content:agent+' ticket-'+String(i).padStart(3,'0')});
  }
  await m.close();
  assert.throws(()=>old.search(),/closed/);
  const reopened=new MemoryEngine(f.agency,f.services.teams,{directory,provider});
  t.after(()=>reopened.close());
  for(const i of [0,5,39,99,159]){
    const query='ticket-'+String(i).padStart(3,'0');
    for(const hybrid of [false,true]){
      const [hit]=await reopened.search('assistant',{query,hybrid,limit:1});
      assert.equal(hit.content,'assistant '+query);
    }
  }
  assert.ok(!seen.some(text=>text.includes('reviewer')));
  const h=reopened.forAgent('assistant');
  h.forget(h.search({query:'ticket-000'})[0].id);
  assert.equal((await reopened.search('assistant',{query:'ticket-000',hybrid:true})).some(r=>r.content.endsWith('000')),false);
  assert.equal(reopened.forAgent('reviewer').search({query:'ticket-000'}).length,1);
});
