import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Agency, Registry } from '../src/agency/index.js';
test('registry rejects duplicate and invalid ids', () => {
  const r = new Registry(); r.register({id:'demo'});
  assert.throws(() => r.register({id:'demo'})); assert.throws(() => r.register({id:'BAD'}));
  assert.equal(r.list().length,1); assert.throws(() => r.get('missing'));
});
test('agent runs through injected provider without tools', async () => {
  const manager = {selectStartup: () => 'mock:model', parseTarget: () => ({provider:'mock',model:'model'}), complete: async req => { assert.equal(req.tools,undefined); assert.equal(req.messages[0].content,'hello'); return {text:'ok',provider:'mock'}; }};
  const a = new Agency({manager}); assert.equal((await a.run('developer','hello')).text,'ok');
  await assert.rejects(a.run('missing','hello')); await assert.rejects(a.run('developer',''));
});
test('tool permissions default deny and validate before execution', async () => {
  const tool = {id:'echo',validate: x => typeof x === 'string',execute: x => x};
  const denied = new Agency(); denied.tools.register(tool); await assert.rejects(denied.invokeTool('echo','hi'),/denied/);
  const allowed = new Agency({allowedTools:['echo']}); allowed.tools.register(tool);
  await assert.rejects(allowed.invokeTool('echo',42)); assert.equal(await allowed.invokeTool('echo','hi'),'hi');
});
