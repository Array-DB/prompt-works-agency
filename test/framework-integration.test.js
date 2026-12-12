import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedAgency,TaskQueue,createAgencyClient} from '../src/agency/index.js';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const wait=async(q,id)=>{for(let i=0;i<100;i++){const j=q.get(id);if(!['queued','running'].includes(j.status))return j;await pause(5);}throw Error('timeout');};
const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})};
test('integrated config executes tool-free task',async()=>{const f=createIntegratedAgency({schemaVersion:1},{manager});const j=f.queue.submit('assistant','Calculate');assert.equal((await wait(f.queue,j.id)).result.answer,'42');f.queue.close();});
test('queue bounds concurrency and cancels queued jobs',async()=>{let release;const gate=new Promise(r=>release=r);const q=new TaskQueue({agency:{agents:{get(){}}},async run(){await gate;return {id:'x',status:'completed'};}},{concurrency:1,capacity:2});const a=q.submit('a','one'),b=q.submit('a','two');assert.equal(b.status,'queued');assert.throws(()=>q.submit('a','three'));assert.equal(q.cancel(b.id).status,'cancelled');release();await wait(q,a.id);assert.equal(q.remove(b.id),true);q.close();});
test('running cancellation does not expose completed answer',async()=>{let release;const gate=new Promise(r=>release=r);const q=new TaskQueue({agency:{agents:{get(){}}},async run(){await gate;return {id:'x',status:'completed',answer:'secret'};}});const j=q.submit('a','one');q.cancel(j.id);release();const end=await wait(q,j.id);assert.equal(end.status,'cancelled');assert.equal(end.result.answer,undefined);q.close();});
test('loopback API authenticates and validates task requests',async()=>{const f=createIntegratedAgency({schemaVersion:1},{manager});const token='a'.repeat(32);const s=f.createServer({token});const addr=await s.listen();assert.equal(addr.address,'127.0.0.1');const url=`http://127.0.0.1:${addr.port}/tasks`;const headers={authorization:`Bearer ${token}`,'content-type':'application/json'};try{assert.equal((await fetch(url,{method:'POST'})).status,401);assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({agent:'assistant',objective:'x',tools:['shell']})})).status,400);const r=await fetch(url,{method:'POST',headers,body:JSON.stringify({agent:'assistant',objective:'x'})});assert.equal(r.status,202);const j=await r.json();await wait(f.queue,j.id);assert.equal((await (await fetch(url+'/'+j.id,{headers})).json()).result.answer,'42');}finally{f.queue.close();await s.close();}});

test('local SDK lists and manages authenticated tasks',async()=>{
 const f=createIntegratedAgency({schemaVersion:1},{manager});const token='b'.repeat(32);const s=f.createServer({token});const addr=await s.listen();const baseUrl=`http://127.0.0.1:${addr.port}`;
 try {
  const client=createAgencyClient({baseUrl,token});
  assert.equal((await fetch(baseUrl+'/tasks')).status,401);
  await assert.rejects(createAgencyClient({baseUrl,token:'c'.repeat(32)}).list(),/401/);
  assert.deepEqual(await client.list(),[]);
  const job=await client.submit('assistant','Calculate');await wait(f.queue,job.id);
  assert.equal((await client.get(job.id)).result.answer,'42');
  assert.deepEqual(await client.list(),f.queue.list());
  assert.equal((await client.cancel(job.id)).id,job.id);
  assert.throws(()=>client.get('../overview'),/Invalid task ID/);
  assert.throws(()=>createAgencyClient({baseUrl:'https://example.com',token}),/loopback/);
  assert.throws(()=>createAgencyClient({baseUrl:baseUrl+'/tasks',token}),/loopback/);
 } finally {f.queue.close();await s.close();}
});

test('SDK rejects malformed UUIDs, redirects and request timeouts', async t => {
 const {createServer}=await import('node:http');
 let redirected=0;
 const server=createServer((req,res)=>{
  if(req.url==='/tasks'){res.writeHead(302,{location:'/redirected'});res.end();}
  else {redirected++;res.end('{}');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const client=createAgencyClient({baseUrl:`http://127.0.0.1:${server.address().port}`,token:'a'.repeat(32)});
 assert.throws(()=>client.get('-'.repeat(36)),/Invalid task ID/);
 await assert.rejects(client.list());assert.equal(redirected,0);
 const slow=createServer(()=>{});
 await new Promise(resolve=>slow.listen(0,'127.0.0.1',resolve));
 t.after(()=>{slow.closeAllConnections();return new Promise(resolve=>slow.close(resolve));});
 const timed=createAgencyClient({baseUrl:`http://127.0.0.1:${slow.address().port}`,token:'a'.repeat(32),timeoutMs:30});
 await assert.rejects(timed.list(),{name:'TimeoutError'});
});

test('read-only API permits inspection, refuses writes and disposes with host',async()=>{
 const {createFoundation}=await import('../src/agency/index.js');
 const host=createFoundation({schemaVersion:1},{manager});
 const token='z'.repeat(48);
 const server=host.createServer({token,readOnly:true});
 const {port}=await server.listen();
 const url='http://127.0.0.1:'+port+'/tasks';
 const headers={authorization:'Bearer '+token,'content-type':'application/json'};
 try{
   assert.equal((await fetch(url)).status,401);
   assert.deepEqual(await (await fetch(url,{headers})).json(),[]);
   for(const method of ['POST','DELETE'])assert.equal((await fetch(url,{method,headers,body:'{}'})).status,403);
   assert.deepEqual(host.queue.list(),[]);
   assert.throws(()=>host.createServer({token,readOnly:'true'}),/scope/);
 }finally{await host.close();}
 await assert.rejects(fetch(url));
 assert.throws(()=>server.listen(),/closed/);
});
