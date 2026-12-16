import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {smoke} from '../scripts/studio-smoke.mjs';
const token='a'.repeat(32);
test('smoke traverses real loopback HTTP fixture and detects unavailable models',async t=>{
 let models=true;
 const server=createServer((req,res)=>{
  res.setHeader('cache-control','no-store');
  if(req.url==='/'){res.setHeader('content-security-policy',"frame-ancestors 'none'");return res.end('PROMPTWORKS AGI-G0');}
  if(req.url==='/studio.js'||req.url==='/studio.css'){res.setHeader('content-type',req.url.endsWith('.js')?'text/javascript':'text/css');return res.end('fixture');}
  if(req.headers.origin){res.statusCode=403;return res.end('{}');}
  if(req.headers.authorization!=='Bearer '+token){res.statusCode=401;return res.end('{}');}
  if(req.url==='/g0/models'){res.statusCode=models?200:503;return res.end(JSON.stringify({models:['qwen2.5:3b']}));}
  res.end(JSON.stringify({journals:{authorized:false,projects:[]}}));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 const url=`http://127.0.0.1:${server.address().port}/`;
 assert.equal((await smoke({url,token})).filter(r=>r.ok).length,8);
 models=false;assert.deepEqual((await smoke({url,token})).filter(r=>!r.ok).map(r=>r.name),['Local model discovery']);
});
test('smoke refuses remote destinations before sending credentials',async()=>{
 await assert.rejects(smoke({url:'https://example.invalid/',token,fetcher:()=>assert.fail('network called')}));
});
