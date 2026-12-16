import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
test('execution profile isolates home and strips API keys',()=>{
 const home=mkdtempSync(path.join(tmpdir(),'pw-profile-'));
 try {
 const r=spawnSync(process.execPath,['--input-type=module','-e',`import {executionCodexEnv} from './src/local/codex.js'; const e=executionCodexEnv(); console.log(JSON.stringify({home:e.CODEX_HOME,key:e.OPENAI_API_KEY??null}));`],{encoding:'utf8',env:{...process.env,HOME:home,CODEX_HOME:'/personal',OPENAI_API_KEY:'fake'}});
 assert.equal(r.status,0,r.stderr); assert.deepEqual(JSON.parse(r.stdout),{home:path.join(home,'.promptworksdk-codex'),key:null});
 } finally {rmSync(home,{recursive:true,force:true});}
});
