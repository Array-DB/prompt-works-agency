import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {voiceRequest} from '../src/agency/g0-voice.js';
import {listG0Models} from '../src/agency/g0-chat.js';
async function request(url,type,body){
 const req=Readable.from([Buffer.from(body)]);req.url=url;req.headers={'content-type':type};
 return voiceRequest(req,{},(status,body)=>({status,body}));
}
test('voice rejects unsupported media before launching worker',async()=>{
 assert.equal((await request('/g0/transcribe','text/plain','bad')).status,415);
 assert.equal((await request('/g0/speak','text/plain','bad')).status,415);
});
test('voice rejects empty and malformed requests and releases busy flag',async()=>{
 for(const body of ['', '{', 'null', '{"text":" "}'])assert.equal((await request('/g0/speak','application/json',body)).status,400);
 assert.equal((await request('/g0/transcribe','audio/webm','')).status,400);
});
test('voice rejects oversized synthesis payload',async()=>{
 assert.equal((await request('/g0/speak','application/json','x'.repeat(24001))).status,413);
});
test('model discovery excludes common cloud tags',async()=>{
 const models=await listG0Models(async()=>({ok:true,json:async()=>({models:['qwen2.5:3b','remote:cloud','remote:120b-cloud','remote:cloud-preview'].map(name=>({name}))})}));
 assert.deepEqual(models,['qwen2.5:3b']);
});
