import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {validateAgencyConfig,loadAgencyConfig,createConfiguredRuntime} from '../src/agency/index.js';
test('configuration rejects unknown keys, invalid budgets and automatic replay',()=>{
 for(const c of [{schemaVersion:2},{schemaVersion:1,runtime:{maxSteps:0}},{schemaVersion:1,recovery:{automaticReplay:true}},{schemaVersion:1,secret:'x'}]) assert.throws(()=>validateAgencyConfig(c));
});
test('configuration paths resolve relative to file and permissions are immutable',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-config-'));try{const file=join(dir,'config.json');await writeFile(file,JSON.stringify({schemaVersion:1,persistence:{enabled:true,directory:'tasks'}}));const c=await loadAgencyConfig(file);assert.equal(c.persistence.directory,join(dir,'tasks'));assert.throws(()=>c.governance.allowedTools.push('other'));}finally{await rm(dir,{recursive:true,force:true});}
});
test('configured runtime enforces host policy and completes simulated task',async()=>{
 const manager={selectStartup:()=> 'mock:demo',parseTarget:()=>({provider:'mock',model:'demo'}),complete:async()=>({text:'{"type":"finish","answer":"42"}'})};
 const {runtime}=createConfiguredRuntime({schemaVersion:1,runtime:{maxSteps:1}},{manager});
 await assert.rejects(runtime.run('assistant','test',{tools:['unapproved']}),/permission denied/);
 assert.equal((await runtime.run('assistant','test')).answer,'42');
});
test('configured SDK defaults honor budgets above legacy defaults',async()=>{
 let remaining;
 const manager={selectStartup:()=> 'mock:demo',parseTarget:()=>({provider:'mock',model:'demo'}),complete:async({messages})=>{remaining=JSON.parse(messages[0].content).remainingSteps;return {text:'{"type":"finish","answer":"ok"}'};}};
 const {runtime}=createConfiguredRuntime({schemaVersion:1,runtime:{maxSteps:12,maxDurationMs:400000}},{manager});
 assert.equal((await runtime.run('assistant','test')).status,'completed');assert.equal(remaining,12);
 await runtime.run('assistant','test',{maxSteps:20});assert.equal(remaining,12);
 await runtime.run('assistant','test',{maxSteps:2});assert.equal(remaining,2);
});
