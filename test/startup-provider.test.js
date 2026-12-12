import test from 'node:test';
import assert from 'node:assert/strict';
import { ProviderManager } from '../src/providers/manager.js';
import { codexStatus } from '../src/local/codex.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
function manager(available) {
 const m=Object.create(ProviderManager.prototype);
 m.cfg={fallbackOrder:['anthropic','chatgpt','openai','ollama'],fallbackEnabled:false};
 m.active='anthropic';
 m.providers=new Map(['anthropic','chatgpt','openai','ollama'].map(id=>[id,{model:id==='chatgpt'?'default':'test',isConfigured:()=>available.includes(id)}]));
 return m;
}
test('startup discovers Codex despite stale Claude default and disabled runtime fallback',()=>{
 const m=manager(['chatgpt','ollama']); assert.equal(m.selectStartup(),'chatgpt:default'); assert.equal(m.active,'chatgpt'); assert.equal(m.cfg.defaultProvider,'chatgpt');
});
test('startup preserves valid defaults and explicit targets; avoids offline local fallback',()=>{
 assert.equal(manager(['anthropic','chatgpt']).selectStartup(),'anthropic:test');
 assert.equal(manager(['chatgpt']).selectStartup({provider:'anthropic'}),'anthropic:test');
 assert.equal(manager(['chatgpt']).selectStartup({model:'openai:custom'}),'openai:custom');
 assert.equal(manager(['ollama']).selectStartup(),'anthropic:test');
 assert.equal(manager(['openai']).selectStartup(),'openai:test');
});
test('official Codex status distinguishes existing login from negative status',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pw-status-')); const file=path.join(dir,'codex'); const old=process.env.CODEX_PATH;
 try {process.env.CODEX_PATH=file; for(const [message,expected] of [['Logged in using ChatGPT',true],['Not logged in to ChatGPT',false],['ChatGPT login required',false]]) {fs.writeFileSync(file,`#!/bin/sh\nif [ "$1" = --version ]; then exit 0; fi\necho '${message}'\n`,{mode:0o755});assert.equal(codexStatus().loggedIn,expected);}} finally {if(old===undefined)delete process.env.CODEX_PATH;else process.env.CODEX_PATH=old;fs.rmSync(dir,{recursive:true,force:true});}
});
