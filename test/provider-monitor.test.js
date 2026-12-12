// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFoundation} from '../src/agency/index.js';
import {ProviderManager} from '../src/providers/manager.js';
import {loadConfig} from '../src/config.js';

async function fixture(t){
  const calls=[];
  const state={down:false,fail:false};
  const server=createServer(async(req,res)=>{
    for await(const chunk of req)void chunk;
    calls.push({url:req.url,header:req.headers['x-goog-api-key']});
    const reply=(value,status=200)=>{res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify(value));};
    if(req.url==='/api/tags')return reply({models:[{name:'fixture:latest'}]});
    if(req.url==='/models'&&req.headers['x-goog-api-key'])return reply({models:[{name:'models/g'}]});
    if(req.url==='/models')return state.down?reply({message:'private error'},503):reply({data:[{id:'m'}]});
    if(req.url==='/chat/completions'){
      if(state.fail)return reply({message:'test outage'},503);
      return reply({model:'m',choices:[{message:{content:'{"type":"finish","answer":"primary"}'}}]});
    }
    if(req.url==='/api/chat')return reply({model:'fixture:latest',message:{content:'{"type":"finish","answer":"secondary"}'}});
    if(req.url==='/models/g:generateContent')return reply({candidates:[{content:{parts:[{text:'fixture'}]}}]});
    if(req.url==='/models/g:streamGenerateContent?alt=sse'){
      res.writeHead(200,{'content-type':'text/event-stream'});
      res.end('data: '+JSON.stringify({candidates:[{content:{parts:[{text:'chunk'}]},finishReason:'STOP'}]})+'\n\n');
      return;
    }
    reply({},404);
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const baseUrl='http://127.0.0.1:'+server.address().port;
  const cfg=loadConfig();
  for(const id of ['openai','gemini','ollama'])Object.assign(cfg.providers[id],{baseUrl,apiKey:'fixture-only'});
  const manager=new ProviderManager(cfg);
  const routes=[
    {id:'backup',provider:'ollama',model:'fixture:latest',capabilities:['text'],inputRate:8,outputRate:8},
    {id:'main',provider:'openai',model:'m',capabilities:['text'],inputRate:1,outputRate:3},
    {id:'image',provider:'gemini',model:'g',capabilities:['image'],inputRate:0,outputRate:0}
  ];
  const f=createFoundation({schemaVersion:1},{manager,routing:{routes,priority:'cost',fallback:true,pins:{reviewer:'backup'}}});
  t.after(()=>f.close());
  return {state,manager,f,calls,baseUrl,p:f.services.providers};
}

test('loopback monitoring detects outages and recovery without relaxing cost, capability or pin rules',async t=>{
  const {f,p,state,manager}=await fixture(t);
  const monitor=p.monitor(manager.checkRoute.bind(manager),{intervalMs:100});
  t.after(monitor.stop);
  await monitor.ready;
  assert.ok(p.diagnostics().every(r=>r.health.available));
  const run=async(agent='assistant')=>(await f.gateway.run(agent,'check')).answer;
  assert.equal(await run(),'primary');
  assert.equal(await run('reviewer'),'secondary');
  const waitFor=async expected=>{
    for(let i=0;i<100;i++){
      if(p.diagnostics().find(r=>r.id==='main').health.available===expected)return;
      await delay(20);
    }
    assert.fail('monitor did not update');
  };
  state.down=true;
  await waitFor(false);
  assert.equal(await run(),'secondary');
  assert.doesNotMatch(JSON.stringify(p.diagnostics()),/private error|fixture-only/);
  state.down=false;
  await waitFor(true);
  monitor.stop();
  assert.equal(await run(),'primary');
  state.fail=true;
  assert.equal(await run(),'secondary');
  assert.equal(p.metrics().find(r=>r.route==='main').attempts,3);
  assert.equal(p.metrics().some(r=>r.route==='image'),false);
});

test('Gemini sends key in header for discovery, completion and streaming',async t=>{
  const {manager,calls}=await fixture(t);
  const adapter=manager.get('gemini');
  assert.equal((await adapter.status()).connected,true);
  assert.ok((await adapter.listModels()).includes('g'));
  const request={model:'g',messages:[{role:'user',content:'test'}]};
  assert.equal((await adapter.complete(request)).text,'fixture');
  const events=[];
  for await(const event of adapter.stream(request))events.push(event);
  assert.equal(events[0].text,'chunk');
  assert.ok(calls.every(c=>c.header==='fixture-only'&&!c.url.includes('fixture-only')));
});

test('doctor verifies exact installed models and never substitutes configured defaults',async t=>{
  const {baseUrl}=await fixture(t);
  const home=mkdtempSync(join(tmpdir(),'doctor-'));
  t.after(()=>rmSync(home,{recursive:true,force:true}));
  const env={...process.env,HOME:home,USERPROFILE:home,OLLAMA_BASE_URL:baseUrl,OLLAMA_MODEL:'missing'};
  const run=name=>promisify(execFile)(process.execPath,['bin/prompt-works.js','doctor','--check','ollama:'+name],{env});
  assert.equal(JSON.parse((await run('fixture:latest')).stdout).available,true);
  await assert.rejects(run('missing'),e=>e.code===1&&JSON.parse(e.stdout).available===false);
});

test('probe deadline, stale responses, duplicate monitor and shutdown',async t=>{
  const {p,f}=await fixture(t);
  const stalled=()=>new Promise(()=>{});
  assert.equal((await p.probe('main',stalled,{timeoutMs:20})).available,false);
  const stale=p.probe('main',stalled);
  await p.probe('main',()=>true);
  await stale;
  assert.equal(p.diagnostics().find(r=>r.id==='main').health.available,true);
  const monitor=p.monitor(stalled);
  assert.throws(()=>p.monitor(stalled),/active/);
  await f.close();
  assert.ok((await monitor.ready).every(item=>item.status==='rejected'));
});
