// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Deterministic failure cases complement the opt-in live checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgency,ToolEngine,DeveloperToolkit,miniLMEmbeddings} from '../src/agency/index.js';
import {runSearchAgents} from '../src/search/agents.js';
import {ProviderManager} from '../src/providers/manager.js';
import {loadConfig} from '../src/config.js';
import {OpenAICompatibleProvider} from '../src/providers/openai-compatible.js';

const item={full_name:'owner/name',html_url:'https://github.com/owner/name',description:'research'};
const github=()=>Response.json({items:[item]});
test('mixed search preserves provider rank and rejects challenges and secret error bodies',async()=>{
 const fetchImpl=async(url,init)=>{
   assert.equal(init.redirect,'error');
   if(url.hostname==='api.github.com')return github();
   if(url.hostname==='huggingface.co')return Response.json([{id:'team/model',downloads:5}]);
   if(url.hostname==='duckduckgo.com')return new Response('<form id="challenge-form">',{status:202});
   return new Response('private response body',{status:403});
 };
 const r=await runSearchAgents({query:'research',agents:['github','reddit','huggingface','duckduckgo','github'],fetchImpl});
 assert.deepEqual(r.digest.ok_agents,['github','huggingface']);
 assert.deepEqual(r.digest.failed_agents.map(x=>x.agent),['reddit','duckduckgo']);
 assert.doesNotMatch(JSON.stringify(r),/private response/);
 assert.equal(r.agents[2].results[0].metrics.downloads,5);
 assert.equal(r.digest.data_points.length,2);
});
test('malformed provider data and oversized responses fail closed',async()=>{
 for(const [agent,data] of [['github',{items:[{...item,html_url:'https://example.org'}]}],['huggingface',[{id:'../secret'}]],['github',{}],['huggingface',{}]]){
   const r=await runSearchAgents({query:'x',agents:[agent],fetchImpl:async()=>Response.json(data)});
   assert.equal(r.agents[0].ok,false);
 }
 const r=await runSearchAgents({query:'x',agents:['github'],fetchImpl:async()=>new Response('x'.repeat(2097153))});
 assert.match(r.agents[0].error,/large/);
 await assert.rejects(runSearchAgents({query:'x',agents:[],limit:-1}),/options/);
});
test('governed search fixes provider scope and denies unauthorized agents before the network',async()=>{
 const agency=createAgency({allowedTools:['lookup']});
 agency.agents.register({id:'reader',instructions:'Find',tools:['lookup']});
 agency.requireToolProfiles();
 const tools=new ToolEngine(agency);
 let calls=0;
 const agents=['github'];
 tools.registerSearch('lookup',{agents,limit:2,fetchImpl:async url=>{
   calls++;assert.equal(url.hostname,'api.github.com');assert.equal(url.searchParams.get('per_page'),'2');return github();
 }});
 agents[0]='reddit';
 await assert.rejects(tools.invoke('assistant','lookup',{query:'x'}),/denied/);
 await assert.rejects(tools.invoke('reader','lookup',{query:'x',agents:['reddit']}),/Invalid/);
 assert.equal(calls,0);
 const result=await tools.invoke('reader','lookup',{query:'test'});
 assert.equal(result.untrusted,true);
 assert.equal(result.hits[0].url,item.html_url);
 assert.equal(calls,1);
});
test('repository snapshot verifies owner, privacy, commit integrity and cancellation',async()=>{
 const kit=new DeveloperToolkit();
 const repo={...item,private:false,default_branch:'main'};
 for(const name of ['../foo','a/b/c','user/..','owner/repo?x'])await assert.rejects(kit.githubSnapshot(name),/Invalid/);
 for(const bad of [{...repo,private:true},{...repo,full_name:'different/name'}])
   await assert.rejects(kit.githubSnapshot('owner/name',{fetcher:async()=>Response.json(bad)}),/Unexpected/);
 const fetcher=async url=>Response.json(url.pathname.endsWith('commits')?[]:repo);
 await assert.rejects(kit.githubSnapshot('owner/name',{fetcher}),/HEAD/);
 await assert.rejects(kit.githubSnapshot('owner/name',{fetcher,signal:AbortSignal.abort()}),{name:'AbortError'});
});
test('local manager rejects remote origins, provider replacement and untrusted model weights',async()=>{
 const manager=new ProviderManager(loadConfig());
 const local={id:'local',model:'test',apiKey:'test',baseUrl:'http://127.0.0.1:23456/v1'};
 for(const baseUrl of ['https://example.org/v1','http://user@127.0.0.1:8000/v1','http://127.0.0.1:8080/v1?x'])
   assert.throws(()=>manager.registerLocal({...local,baseUrl}),/Invalid/);
 manager.registerLocal(local);
 manager.cfg.fallbackEnabled=true;
 manager.cfg.fallbackOrder=['local','openai'];
 assert.deepEqual(manager.order('local'),['local']);
 assert.equal(manager.order('openai').includes('local'),false);
 assert.throws(()=>manager.registerLocal(local),/Invalid/);
 const remote=new OpenAICompatibleProvider({...local,baseUrl:'https://example.org/v1'});
 await assert.rejects(remote.complete({messages:[],responseSchema:{type:'array'}}),/schema/);
 await assert.rejects(miniLMEmbeddings({modelFile:import.meta.filename,tokenizerFile:import.meta.filename}),/digest/);
});

test('local structured responses reject abstention, wrong sources and tool-bearing requests',async()=>{
 const manager=new ProviderManager(loadConfig());
 const local=manager.registerLocal({id:'lab',model:'test',apiKey:'test',baseUrl:'http://127.0.0.1:23456/v1'});
 const citation='[doc:aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee@0]';
 const envelope={objective:JSON.stringify({sources:[{citation}]}),availableTools:[],observations:[]};
 const call=()=>manager.completeExact({provider:'lab',model:'test',outputMode:'citation',system:'trusted',
   messages:[{role:'user',content:JSON.stringify(envelope)}]});
 const reply=value=>async req=>{
   assert.deepEqual(req.responseSchema.properties.citation.enum,[citation,'none']);
   return {text:JSON.stringify({type:'finish',answer:'fact',citation:value})};
 };
 for(const value of ['none','unknown',null]){
   local.complete=reply(value);
   await assert.rejects(call(),/citation/);
 }
 local.complete=reply(citation);
 assert.equal(JSON.parse((await call()).text).answer,'fact '+citation);
 envelope.availableTools.push({id:'write'});
 await assert.rejects(call(),/tool-free/);
});

test('refused connect permits explicit fallback while ambiguous timeouts do not replay',async()=>{
 const {ProviderIntelligence}=await import('../src/agency/index.js');
 const calls=[];
 let code='ETIMEDOUT';
 const manager={selectStartup:x=>x,parseTarget:x=>x,completeExact:async({model,provider})=>{
   calls.push(model);
   if(model==='primary')throw new Error('transport',{cause:{code,syscall:'connect'}});
   return {model,provider,text:'ready'};
 }};
 const service=new ProviderIntelligence(createAgency({manager}));
 try{
   for(const id of ['primary','secondary'])service.register({id,provider:'test',model:id,capabilities:['text']});
   await assert.rejects(service.run('assistant','question',{fallback:true}),/transport/);
   assert.deepEqual(calls,['primary']);
   code='ECONNREFUSED';
   await assert.rejects(service.run('assistant','question'),/transport/);
   assert.equal((await service.run('assistant','question',{fallback:true})).model,'secondary');
   assert.deepEqual(calls,['primary','primary','primary','secondary']);
 }finally{service.close();}
});

test('headless local JSON refuses remote endpoints before sending a task',async()=>{
 const {execFile}=await import('node:child_process');
 const {promisify}=await import('node:util');
 await assert.rejects(promisify(execFile)(process.execPath,['bin/prompt-works.js','--provider','openai','--model','model','agents','task','assistant','test','--local-json'],{
   env:{...process.env,OPENAI_API_KEY:'test',OPENAI_BASE_URL:'https://example.invalid/v1'},timeout:5000
 }),e=>e.code===1&&e.stderr.includes('Invalid local provider'));
});
