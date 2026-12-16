// Batch 81: exercise the exact shipped HTTP handler without importing missing
// framework dependencies. A separate framework test imports it normally.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createServer} from 'node:http';
import {timingSafeEqual,randomBytes} from 'node:crypto';
import {createDesktopHandoff,desktopSessionResponse} from './desktop-handoff.mjs';

import {createG0Chat} from '../src/agency/g0-chat.js';
import {localHttpAllowed} from '../src/agency/local-http-policy.js';

const file=readFileSync(new URL('../src/agency/integration.js',import.meta.url),'utf8');
const start=file.indexOf('export function createAgencyServer(');
const end=file.indexOf('export function createIntegratedAgency(',start);
assert(start>=0&&end>start);
const createAgencyServer=runInNewContext(file.slice(start,end).replace(/^export /,'')+'\ncreateAgencyServer;',
 {createServer,timingSafeEqual,desktopSessionResponse,createG0Chat,localHttpAllowed,Buffer,dataRequest(){throw Error('Not part of this fixture');}});
test('actual Studio HTTP handler isolates optional desktop exchange from existing bearer authentication',async t=>{
 const token=randomBytes(32).toString('hex'),handoff=createDesktopHandoff();
 const queue={list:()=>[]};
 const standard=createAgencyServer(queue,{token,studio:{overview:async()=>({ok:true})}});
 t.after(()=>standard.close());
 const one=await standard.listen(0),origin1='http://127.0.0.1:'+one.port;
 assert.equal((await fetch(origin1+'/desktop-session',{method:'POST',headers:{origin:origin1,authorization:'Desktop '+handoff.issue()}})).status,401);
 assert.equal((await fetch(origin1+'/overview')).status,401);
 assert.equal((await fetch(origin1+'/overview',{headers:{authorization:'Bearer '+token}})).status,200);

 const studio=createAgencyServer(queue,{token,studio:{desktopHandoff:handoff,overview:async()=>({ok:true})}});
 t.after(()=>studio.close());
 const two=await studio.listen(0),origin2='http://127.0.0.1:'+two.port,code=handoff.issue();
 assert.notEqual(one.port,two.port);
 const exchange=()=>fetch(origin2+'/desktop-session',{method:'POST',headers:{origin:origin2,authorization:'Desktop '+code}});
 assert.equal((await fetch(origin2+'/overview',{headers:{authorization:'Desktop '+code}})).status,401);
 const valid=await exchange();assert.equal(valid.status,200);assert.deepEqual(await valid.json(),{token});
 assert.equal((await exchange()).status,401);
 const authorized=await fetch(origin2+'/overview',{headers:{authorization:'Bearer '+token}});
 assert.equal(authorized.status,200);assert.deepEqual(await authorized.json(),{ok:true});
 assert.equal((await fetch(origin2+'/overview')).status,401);
});
