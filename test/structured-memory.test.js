import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgency,AgentMemoryStore} from '../src/agency/index.js';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'agency-structured-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return ()=>new AgentMemoryStore(createAgency(),{file:join(dir,'memory.db')});}
test('structured fact persists with unverified provenance',t=>{const open=fixture(t);let s=open();const r=s.forAgent('developer').rememberFact({key:'sqlite',statement:'SQLite stores records',source:'developer note'});s.close();s=open();try{assert.deepEqual(s.forAgent('developer').search({kind:'semantic'}),[r]);assert.equal(JSON.parse(r.content).verified,false);assert.equal(JSON.parse(r.content).source,'developer note');}finally{s.close();}});
test('procedure versions are retained as separate records',t=>{const s=fixture(t)();try{const m=s.forAgent('developer');for(const version of [1,2])m.rememberProcedure({key:'review',steps:['Run tests'],source:'host',version});assert.deepEqual(m.search({kind:'procedural'}).map(r=>JSON.parse(r.content).version).sort(),[1,2]);}finally{s.close();}});
test('structured memory remains owner scoped',t=>{const s=fixture(t)();try{const r=s.forAgent('developer').rememberFact({key:'x',statement:'private',source:'host'});const m=s.forAgent('reviewer');assert.deepEqual(m.search({kind:'semantic'}),[]);assert.equal(m.forget(r.id),false);}finally{s.close();}});
test('invalid structured records rejected',t=>{const s=fixture(t)();try{const m=s.forAgent('developer');assert.throws(()=>m.rememberFact({key:'x',statement:'x',source:''}));assert.throws(()=>m.rememberProcedure({key:'x',steps:new Array(1),source:'host'}));assert.throws(()=>m.rememberProcedure({key:'x',steps:['x'],source:'host',version:0}));assert.deepEqual(m.search(),[]);}finally{s.close();}});
