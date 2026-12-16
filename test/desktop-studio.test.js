// Batch 81: normal framework import + real loopback server, with no agents or vault.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createAgencyServer} from '../src/agency/integration.js';
import {createDesktopHandoff} from '../ground-zerro/desktop-handoff.mjs';

test('desktop handoff is opt-in and does not change standard bearer checks',async t=>{
 const token=randomBytes(32).toString('hex'),desktopHandoff=createDesktopHandoff();
 const standard=createAgencyServer({list:()=>[]},{token,studio:{overview:async()=>({authorized:false})}});
 t.after(()=>standard.close());
 const normal=await standard.listen(0),normalOrigin='http://127.0.0.1:'+normal.port;
 const code=desktopHandoff.issue();
 assert.equal((await fetch(normalOrigin+'/desktop-session',{method:'POST',headers:{origin:normalOrigin,authorization:'Desktop '+code}})).status,401);
 const desktop=createAgencyServer({list:()=>[]},{token,studio:{desktopHandoff,overview:async()=>({authorized:false})}});
 t.after(()=>desktop.close());
 const addr=await desktop.listen(0),origin='http://127.0.0.1:'+addr.port;
 assert.notEqual(normal.port,addr.port);
 const launch=()=>fetch(origin+'/desktop-session',{method:'POST',headers:{origin,authorization:'Desktop '+code}});
 assert.equal((await fetch(origin+'/overview')).status,401);
 const reply=await launch();assert.deepEqual(await reply.json(),{token});
 assert.equal((await launch()).status,401);
 assert.deepEqual(await (await fetch(origin+'/overview',{headers:{authorization:'Bearer '+token}})).json(),{authorized:false});
});
