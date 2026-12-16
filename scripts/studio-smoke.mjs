// Batch 107: non-mutating HTTP smoke checks against an explicitly supplied Studio.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
export async function smoke({url,token,fetcher=fetch}) {
 const base=new URL(url);
 assert(base.protocol==='http:'&&base.hostname==='127.0.0.1'&&base.port&&base.pathname==='/'&&!base.username&&!base.password&&!base.search&&!base.hash,'Expected canonical loopback root URL');
 assert(typeof token==='string'&&/^[A-Za-z0-9._~-]{32,256}$/.test(token),'Expected private Studio token');
 const results=[];
 async function check(name,path,status,verify,credential,extra={}) {
  try {
   const response=await fetcher(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(10000),headers:{...(credential?{authorization:'Bearer '+credential}:{}),...extra}});
   assert.equal(response.status,status); await verify(response); results.push({name,ok:true});
  } catch {results.push({name,ok:false});}
 }
 const noStore=r=>assert.equal(r.headers.get('cache-control'),'no-store');
 const denied=async r=>{noStore(r);await r.arrayBuffer();};
 await check('Studio HTML','/',200,async r=>{noStore(r);assert.match(await r.text(),/PROMPTWORKS AGI-G0/);assert.match(r.headers.get('content-security-policy')??'',/frame-ancestors 'none'/);});
 await check('Studio JavaScript','/studio.js',200,async r=>{assert.match(r.headers.get('content-type')??'',/javascript/);assert((await r.text()).length>0);});
 await check('Studio stylesheet','/studio.css',200,async r=>{assert.match(r.headers.get('content-type')??'',/text\/css/);assert((await r.text()).length>0);});
 await check('Anonymous rejected','/overview',401,denied);
 await check('Invalid token rejected','/overview',401,denied,randomBytes(32).toString('hex'));
 await check('Cross-origin rejected','/overview',403,denied,token,{origin:'https://example.invalid'});
 await check('Authenticated journal overview','/overview',200,async r=>{noStore(r);const data=await r.json();assert.equal(data.journals?.authorized,false);assert(Array.isArray(data.journals.projects));for(const p of data.journals.projects)assert.equal(p.authorized,false);},token);
 await check('Local model discovery','/g0/models',200,async r=>{noStore(r);const data=await r.json();assert(Array.isArray(data.models));assert(data.models.includes('qwen2.5:3b'));},token);
 return results;
}
