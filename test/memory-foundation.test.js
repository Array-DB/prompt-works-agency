import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAgency, AgentMemoryStore } from '../src/agency/index.js';
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'agency-memory-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  const file = join(dir, 'memory.db');
  return () => new AgentMemoryStore(createAgency(), {file});
}
test('memory survives reopening with stable registered identity', t => {
  const open = fixture(t); let store = open();
  const record = store.forAgent('assistant').remember({kind:'episodic',content:'Validated result'});
  store.close(); store = open();
  try { assert.deepEqual(store.forAgent('assistant').search(), [record]); } finally {store.close();}
});
test('memory views isolate owners and deletion', t => {
  const store = fixture(t)();
  try {
    const a = store.forAgent('assistant'), b = store.forAgent('developer');
    const r = a.remember({kind:'working',content:'private'});
    assert.deepEqual(b.search(), []); assert.equal(b.forget(r.id), false);
    assert.equal(a.forget(r.id), true); assert.deepEqual(a.search(), []);
    assert.throws(() => store.forAgent('unknown'));
  } finally {store.close();}
});
test('literal search, kind filters and bounded results', t => {
  const store = fixture(t)();
  try {
    const a = store.forAgent('assistant');
    a.remember({kind:'working',content:'100% complete'});
    a.remember({kind:'episodic',content:'Complete review'});
    assert.equal(a.search({query:'COMPLETE'}).length,2);
    assert.equal(a.search({query:'%'}).length,1);
    assert.equal(a.search({kind:'episodic'}).length,1);
    assert.equal(a.search({limit:1}).length,1);
    assert.deepEqual(a.search({query:"' OR 1=1 --"}),[]);
  } finally {store.close();}
});
test('invalid memory input rejected', t => {
  const store = fixture(t)();
  try {
    const a = store.forAgent('assistant');
    assert.throws(()=>a.remember({kind:'semantic',content:'x'}));
    assert.throws(()=>a.remember({kind:'working',content:' '}));
    assert.throws(()=>a.remember({kind:'working',content:'x'.repeat(16001)}));
    assert.throws(()=>a.search({limit:101}));
    assert.throws(()=>a.search({kind:'unknown'}));
  } finally {store.close();}
});
