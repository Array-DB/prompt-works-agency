import test from 'node:test';
import assert from 'node:assert/strict';
import {exchangeCode,refreshTokens} from '../src/auth/oauth.js';
import {runInSession,closeAll} from '../src/exec/pwsh.js';
test('OAuth rejects mismatched state before network access and invalid token payloads', async () => {
  const original=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({access_token:'test',expires_in:-1}));};
  try {
    await assert.rejects(exchangeCode('code#wrong','expected'),/state mismatch/);
    assert.equal(calls,0);
    await assert.rejects(refreshTokens('test'),/Invalid OAuth token response/);
    assert.equal(calls,1);
  } finally {globalThis.fetch=original;}
});
test('persistent shell handles invalid working directory without uncaught spawn error',async()=>{
  try {const result=await runInSession('missing','true',{cwd:'/nonexistent-promptworks-test-directory',timeoutMs:1000});assert.equal(result.exit_code,null);assert.equal(result.shell_died,true);}finally{closeAll();}
});
