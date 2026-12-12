// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {rmSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {localInference} from './local-inference.mjs';
const root=resolve(process.argv[2]);
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {createFoundation} from '../src/agency/index.js';
const {temp,apiKey,manager,processes,routes,start,stop}=localInference(root);
let host,monitor;
try{
 for(const r of routes){
   console.log(r.id,createHash('sha256').update(readFileSync(join(root,r.id+'.gguf'))).digest('hex'));
   await start(r);
   const models=await manager.get(r.id).listModels();
   assert.ok(models.includes(r.model));
   assert.equal(await manager.checkRoute({...r,model:'not-installed'}),false);
   console.log('inventory',r.id,models);
 }
 const request={provider:'qwen',model:'qwen-local',messages:[{role:'user',content:'What is 2 + 2? Answer with the number only.'}],maxTokens:20,temperature:0,signal:AbortSignal.timeout(30000)};
 const answer=await manager.completeExact(request);
 assert.match(answer.text,/4/);
 assert.ok(answer.usage.total_tokens>0);
 let text='',done=false;
 for await(const e of manager.stream(request)){if(e.type==='text')text+=e.text;if(e.type==='done')done=true;}
 assert.ok(done);assert.match(text,/4/);
 console.log('completion and stream',answer.text.trim(),text.trim(),answer.usage.total_tokens);
 const unauthorized=await fetch(manager.get('qwen').baseUrl+'/chat/completions',{method:'POST',body:'{}'});
 assert.equal(unauthorized.status,401);
 console.log('unauthenticated POST',unauthorized.status);
 host=createFoundation({schemaVersion:1},{manager,routing:{routes,pins:{reviewer:'smol',developer:'qwen'},fallback:true}});
 const service=host.services.providers;
 const ask=(agent,opts={})=>service.run(agent,'Say hello in one word.',{required:['text'],signal:AbortSignal.timeout(30000),...opts});
 for(const [agent,expected] of [['developer','qwen'],['reviewer','smol']]){
   const r=await ask(agent);assert.equal(r.provider,expected);assert.ok(r.text.trim());
   console.log('pin',agent,r.model,r.usage.total_tokens);
 }
 await assert.rejects(ask('reviewer',{model:'qwen-local'}),/eligible/);
 service.prefer('assistant','qwen');
 const probe=manager.checkRoute.bind(manager);
 monitor=service.monitor(probe,{intervalMs:250});
 await monitor.ready;
 assert.ok(service.diagnostics().every(r=>r.health.available));
 monitor.stop();
 await stop('qwen');
 const alternate=await ask('assistant',{fallback:true});
 assert.equal(alternate.provider,'smol');
 assert.ok(service.metrics().some(m=>m.route==='qwen'&&m.attempts>m.completed));
 console.log('refused connection rerouted to',alternate.model);
 monitor=service.monitor(probe,{intervalMs:250});
 await monitor.ready;
 assert.equal(service.diagnostics().find(r=>r.id==='qwen').health.available,false);
 await assert.rejects(ask('developer',{fallback:true}),/eligible/);
 await start(routes[0]);
 for(let i=0;i<40&&!service.diagnostics().find(r=>r.id==='qwen').health.available;i++)await wait(150);
 assert.ok(service.diagnostics().every(r=>r.health.available));
 assert.equal((await ask('developer')).provider,'qwen');
 console.log('outage, pin refusal and recovery passed');
 const {stdout}=await promisify(execFile)(process.execPath,[resolve('bin/prompt-works.js'),'--provider','openai','--model','qwen-local','agents','task','assistant',
   'Answer with the single word ready in lowercase, without punctuation.','--local-json','--max-steps','1','--store','tasks'],{
   cwd:temp,timeout:40000,env:{HOME:temp,PATH:process.env.PATH,OPENAI_API_KEY:apiKey,OPENAI_BASE_URL:manager.get('qwen').baseUrl,PROVIDER_FALLBACK_ENABLED:'false'}});
 const task=JSON.parse(stdout);
 assert.equal(task.status,'completed');assert.equal(task.answer,'ready');
 assert.deepEqual(JSON.parse(readFileSync(join(temp,'tasks',task.id+'.json'))),task);
 console.log('headless CLI and persisted checkpoint passed');
}finally{
 monitor?.stop();
 await host?.close();
 for(const id of processes.keys())await stop(id);
 rmSync(temp,{recursive:true,force:true});
}
