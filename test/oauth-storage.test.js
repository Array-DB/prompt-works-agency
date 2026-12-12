// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

function setup(t){
  const home=fs.mkdtempSync(join(tmpdir(),'oauth-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  const env={...process.env,HOME:home,USERPROFILE:home};
  delete env.PROMPT_WORKS_OAUTH_KEY_FILE;
  const dir=join(home,'.prompt-works'),file=join(dir,'credentials.json');
  fs.mkdirSync(dir,{mode:0o700});
  const first=join(home,'key1'),second=join(home,'key2');
  for(const key of [first,second])fs.writeFileSync(key,randomBytes(32),{mode:0o600});
  const run=(...args)=>execFileSync(process.execPath,args,{env,encoding:'utf8',stdio:'pipe'}).trim();
  const cli=(...args)=>run('bin/prompt-works.js',...args);
  const sdk=script=>run('--input-type=module','-e',"import * as store from './src/auth/store.js';"+script);
  const read=()=>fs.readFileSync(file,'utf8');
  return {env,first,second,file,cli,sdk,read,home};
}

test('migrate an existing profile, rotate, reload and clear without plaintext or stale key fallback',t=>{
  const {env,first,second,file,cli,sdk,read}=setup(t);
  sdk("store.saveOAuth({access_token:'test-access',refresh_token:'test-refresh'})");
  const old=read();
  env.PROMPT_WORKS_OAUTH_KEY_FILE=first;
  assert.throws(()=>cli('credentials','encrypt'),/confirmation/);
  assert.throws(()=>sdk("store.clearOAuth()"),/migrate/);
  assert.equal(read(),old);
  cli('credentials','encrypt','--confirm');
  assert.equal(fs.statSync(file).mode&0o777,0o600);
  assert.doesNotMatch(read(),/test-access|test-refresh/);
  const encrypted=read();
  assert.throws(()=>cli('credentials','rotate','--new-key-file',first,'--confirm'),/different key/);
  assert.equal(read(),encrypted);
  cli('credentials','rotate','--new-key-file',second,'--confirm');
  assert.notEqual(read(),encrypted);
  assert.throws(()=>sdk('store.loadOAuth()'),/authentication failed/);
  delete env.PROMPT_WORKS_OAUTH_KEY_FILE;
  assert.throws(()=>sdk('store.clearOAuth()'),/KEY_FILE/);
  env.PROMPT_WORKS_OAUTH_KEY_FILE=second;
  sdk("if(store.loadOAuth().access_token!=='test-access')throw Error('wrong token')");
  cli('logout');
  sdk("if(store.loadOAuth()!==null)throw Error('still present')");
  assert.equal(JSON.parse(read()).format,'promptworks-oauth-v1');
});

test('reject unsafe keys, linked credentials, damaged envelopes and secret-bearing JSON errors',t=>{
  const {env,first,file,sdk,read,home}=setup(t);
  env.PROMPT_WORKS_OAUTH_KEY_FILE=first;
  const save=()=>sdk("store.saveOAuth({access_token:'dummy'})");
  fs.chmodSync(first,0o644);
  assert.throws(save,/permissions/);
  fs.chmodSync(first,0o600);
  save();
  const envelope=JSON.parse(read());
  envelope.tag=randomBytes(16).toString('base64');
  fs.writeFileSync(file,JSON.stringify(envelope));
  const corrupted=read();
  assert.throws(save,/authentication failed/);
  assert.equal(read(),corrupted);
  fs.writeFileSync(file,'broken secret-sample');
  assert.throws(save,e=>!String(e.stderr).includes('secret-sample')&&/Invalid OAuth/.test(e.stderr));
  fs.unlinkSync(file);
  const other=join(home,'other');
  fs.writeFileSync(other,'{}');
  fs.symlinkSync(other,file);
  assert.throws(save);
  assert.equal(fs.readFileSync(other,'utf8'),'{}');
});

test('logout wins against an in-flight refresh and invalidates a cached client',t=>{
  const {env,first,sdk}=setup(t);
  env.PROMPT_WORKS_OAUTH_KEY_FILE=first;
  sdk(`
    import assert from 'node:assert/strict';
    import {AnthropicClient} from './src/client.js';
    store.saveOAuth({access_token:'before',refresh_token:'refresh',expires_at:0});
    const client=new AnthropicClient({});
    let release;
    globalThis.fetch=async (url,options)=>{
      assert.equal(options.redirect,'error');
      return new Promise(resolve=>{release=resolve;});
    };
    const pending=client._ensureFreshOAuth();
    store.clearOAuth();
    release(Response.json({access_token:'after',expires_in:3600}));
    await assert.rejects(pending,/session changed/);
    assert.equal(store.loadOAuth(),null);
    await assert.rejects(client._headers(),/session changed/);
  `);
});

test('refresh is shared and persists encrypted tokens, remote error content is discarded',t=>{
  const {env,first,sdk,read}=setup(t);
  env.PROMPT_WORKS_OAUTH_KEY_FILE=first;
  sdk(`
    import assert from 'node:assert/strict';
    import {AnthropicClient} from './src/client.js';
    import {refreshTokens} from './src/auth/oauth.js';
    store.saveOAuth({access_token:'before',refresh_token:'refresh',expires_at:0});
    const client=new AnthropicClient({});
    let calls=0;
    globalThis.fetch=async()=>{calls++;return Response.json({access_token:'renewed-token',expires_in:3600});};
    await Promise.all([client._ensureFreshOAuth(),client._ensureFreshOAuth()]);
    assert.equal(calls,1);
    assert.equal(store.loadOAuth().access_token,'renewed-token');
    globalThis.fetch=async()=>new Response('sensitive-echo',{status:400});
    await assert.rejects(refreshTokens('dummy'),e=>e.message==='token refresh failed (HTTP 400)');
  `);
  assert.doesNotMatch(read(),/renewed-token/);
});

test('project settings cannot select an OAuth key, executable, or credential destination by default',t=>{
  const {home,env,sdk}=setup(t);
  for(const key of ['OPENAI_BASE_URL','CODEX_PATH','PROMPT_WORKS_TRUST_PROJECT_ENDPOINTS'])delete env[key];
  fs.writeFileSync(join(home,'.env'),[
    'PROMPT_WORKS_OAUTH_KEY_FILE=/project-key','OPENAI_BASE_URL=https://example.invalid',
    'PROMPT_WORKS_TRUST_PROJECT_ENDPOINTS=1','CODEX_PATH=/project-tool'
  ].join('\n'));
  sdk(`
    import assert from 'node:assert/strict';
    import {loadConfig} from './src/config.js';
    process.chdir(process.env.HOME);
    assert.equal(loadConfig().providers.openai.baseUrl,'https://api.openai.com/v1');
    assert.equal(process.env.PROMPT_WORKS_OAUTH_KEY_FILE,undefined);
    assert.equal(process.env.CODEX_PATH,undefined);
    process.env.PROMPT_WORKS_TRUST_PROJECT_ENDPOINTS='1';
    assert.equal(loadConfig().providers.openai.baseUrl,'https://example.invalid');
  `);
});

test('queued OAuth request rechecks logout and rejects foreign origins',t=>{
  const {env,first,sdk}=setup(t);
  env.PROMPT_WORKS_OAUTH_KEY_FILE=first;
  sdk(`
    import assert from 'node:assert/strict';
    import {AnthropicClient} from './src/client.js';
    store.saveOAuth({access_token:'dummy',expires_at:Date.now()+360000});
    const client=new AnthropicClient({baseUrl:'https://example.invalid'});
    let called=false;
    globalThis.fetch=()=>{called=true;throw Error('unexpected network request');};
    await assert.rejects(client.request('GET','https://other.invalid'),/origin/);
    client._waitForOAuthSlot=async()=>store.clearOAuth();
    await assert.rejects(client.request('GET','/v1/models'),/session changed/);
    assert.equal(called,false);
  `);
});
