import test from 'node:test';
import assert from 'node:assert/strict';
import {requestCommandConfirmation} from '../src/engine/command-confirmation.js';
import {IsolationGateway} from '../src/agency/enforcement.js';
test('confirmation fails closed for missing, failed, malformed and cancelled responses',async()=>{
  assert.equal(await requestCommandConfirmation(undefined,'echo ok'),'deny');
  assert.equal(await requestCommandConfirmation(()=>{throw Error('failed');},'echo ok'),'deny');
  assert.equal(await requestCommandConfirmation(()=>true,'echo ok'),'deny');
  assert.equal(await requestCommandConfirmation(()=> 'allow','echo ok'),'allow');
  const c=new AbortController();
  assert.equal(await requestCommandConfirmation(()=>{c.abort();return 'allow';},'echo ok',c.signal),'deny');
});
test('isolation gateway rejects malformed and cancelled requests before dispatch',async()=>{
  let calls=0;const g=new IsolationGateway({backend:{execute:()=>++calls}});
  await assert.rejects(g.execute(null),/Invalid isolation request/);
  const c=new AbortController();c.abort();
  await assert.rejects(g.execute({signal:c.signal}),{name:'AbortError'});
  assert.equal(calls,0);assert.equal(await g.execute({}),1);
  assert.equal(g.diagnostics().isolationVerified,false);
});
