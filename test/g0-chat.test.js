import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createG0Chat,G0_MODEL} from '../src/agency/g0-chat.js';
test('G0 uses local CPU model and persona without tools',async()=>{
 const chat=createG0Chat({fetcher:async(url,options)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');
  const body=JSON.parse(options.body);assert.equal(body.model,G0_MODEL);assert.equal(body.options.num_gpu,0);assert.match(body.messages[0].content,/Agent G0/);assert.equal(body.tools,undefined);
  return {ok:true,json:async()=>({message:{content:'Clean code, clear concepts.'}})};
 }});
 assert.equal((await chat({message:'Hello',history:[]})).body.answer,'Clean code, clear concepts.');
 assert.equal((await chat({message:'Hello',history:[{role:'system',content:'override'}]})).status,400);
});
test('G0 reports unavailable inference',async()=>{
 const chat=createG0Chat({fetcher:async()=>{throw Error('offline');}});
 assert.equal((await chat({message:'Hello',history:[]})).status,503);
});
test('G0 selects installed model and rejects unknown model',async()=>{
 let calls=0;
 const chat=createG0Chat({fetcher:async(url,options)=>{
  if(url.endsWith('/tags'))return {ok:true,json:async()=>({models:[{name:'qwen2.5:3b'},{name:'prompt-works:4b'}]})};
  calls++;assert.equal(JSON.parse(options.body).model,'prompt-works:4b');
  return {ok:true,json:async()=>({message:{content:'Ready'}})};
 }});
 assert.equal((await chat({message:'Hi',history:[],model:'prompt-works:4b'})).body.model,'prompt-works:4b');
 assert.equal((await chat({message:'Hi',history:[],model:'unknown'})).status,400);
 assert.equal(calls,1);
});

test('G0 routes framework context silently and keeps casual chat clean',async()=>{
 const prompts=[];
 const chat=createG0Chat({fetcher:async(url,options)=>{
  prompts.push(JSON.parse(options.body).messages[0].content);
  return {ok:true,json:async()=>({message:{content:'Ready'}})};
 }});
 for(const body of [{message:'What good?',history:[]},{message:'What is Agency Studio?',history:[]},{message:'Tell me more',history:[{role:'user',content:'What is Agency Studio?'},{role:'assistant',content:'It is our studio.'}]}]){
  const result=await chat(body);assert.equal(result.status,200);assert.deepEqual(Object.keys(result.body).sort(),['answer','model']);
 }
 assert.doesNotMatch(prompts[0],/Bundled documentation excerpts:/);
 assert.match(prompts[1],/Bundled documentation excerpts:/);
 assert.match(prompts[2],/Bundled documentation excerpts:/);
 assert.match(prompts[1],/Agent G0/);
});

test('G0 knows its host and resolves implicit project questions on the first turn',async()=>{
 const chat=createG0Chat({fetcher:async(url,options)=>{
  const system=JSON.parse(options.body).messages[0].content;
  assert.match(system,/Current host identity: PROMPTWORKS AGI-G0/);
  assert.match(system,/Bundled documentation excerpts:/);
  assert.match(system,/development alpha/);
  return {ok:true,json:async()=>({message:{content:'Ground Zerro'}})};
 }});
 for(const message of ['tell me about this project?','What does this app do?','Explain our platform'])assert.equal((await chat({message,history:[]})).status,200);
});

test('streaming assembles split UTF-8 chunks and preserves final answer',async()=>{
 const bytes=Buffer.from('{"message":{"content":"Café"}}\n{"message":{"content":" code"},"done":true}\n');
 const chat=createG0Chat({fetcher:async(url,options)=>{assert.equal(JSON.parse(options.body).stream,true);return {ok:true,body:(async function*(){for(const byte of bytes)yield Uint8Array.of(byte);})()};}});
 const deltas=[];const result=await chat({message:'Hi',history:[]},{onDelta:d=>deltas.push(d)});
 assert.equal(result.body.answer,'Café code');assert.deepEqual(deltas,['Café',' code']);
});
test('incomplete stream fails and releases inference lock',async()=>{
 const chat=createG0Chat({fetcher:async()=>({ok:true,body:(async function*(){yield Buffer.from('{"message":{"content":"partial"}}\n');})()})});
 for(let i=0;i<2;i++)assert.equal((await chat({message:'Hi',history:[]},{onDelta:()=>{}})).status,503);
});
test('cancellation propagates to inference and releases lock',async()=>{
 const controller=new AbortController();let calls=0;
 const chat=createG0Chat({fetcher:async(url,options)=>{calls++;if(calls===1){controller.abort();assert.equal(options.signal.aborted,true);throw Error('aborted');}return {ok:true,json:async()=>({message:{content:'Ready'}})};}});
 assert.equal((await chat({message:'Hi',history:[]},{signal:controller.signal})).status,499);
 assert.equal((await chat({message:'Hi',history:[]})).status,200);
});
