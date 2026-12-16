// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAgencyServer} from '../src/agency/integration.js';
import {createApplicationRuntimeManager} from '../ground-zerro/application-runtime.mjs';
test('authenticated loopback runtime API uses exact validated mission and explicit action confirmation',async t=>{
 const base=await mkdtemp(join(tmpdir(),'runtime-api-')),root=join(base,'workspaces'),vault=join(base,'vault'),workspace=join(root,'mission-api');
 await mkdir(workspace,{recursive:true});await mkdir(vault);await writeFile(join(workspace,'index.html'),'<h1>API fixture</h1>');
 const job={id:'c'.repeat(32),digest:'d'.repeat(64),title:'API fixture',status:'report-ready',workspaceAuthorized:true,report:{workspace,engineering:{validation:'passed'}}};
 const runtime=createApplicationRuntimeManager({vault,root,directory:join(base,'state'),intervalMs:100});
 const token='x'.repeat(32);
 const studio={applicationRuntime:runtime,missionControl:{status:async()=>({jobs:[job]})}};
 const server=createAgencyServer({},{token,studio});const {port}=await server.listen();
 t.after(async()=>{await server.close();await runtime.close();await rm(base,{recursive:true,force:true});});
 const baseUrl='http://127.0.0.1:'+port,route='/application-runtime',headers={authorization:'Bearer '+token,'content-type':'application/json'};
 const get=(url,h=headers)=>fetch(baseUrl+url,{headers:h});
 const post=(body,h=headers)=>fetch(baseUrl+route,{method:'POST',headers:h,body:JSON.stringify(body)});
 assert.equal((await get(route,{})).status,401);
 assert.equal((await get(route,{...headers,origin:'https://elsewhere.invalid'})).status,403);
 assert.equal((await post({action:'launch'},{})).status,401);
 assert.equal((await get(route+'?id='+job.id+'&digest='+'e'.repeat(64))).status,409);
 const {candidates:[plan]}=await (await get(route+'?'+new URLSearchParams({id:job.id,digest:job.digest}))).json();
 assert.equal(plan.kind,'static');
 const action={id:job.id,digest:job.digest,candidate:plan.id,action:'launch'};
 assert.equal((await post(action)).status,409);
 assert.equal((await post({...action,confirm:true,argv:['unexpected']})).status,409);
 assert.equal((await post({...action,confirm:true,candidate:'forged'})).status,409);
 const response=await post({...action,confirm:true});assert.equal(response.status,200,await response.clone().text());
 let record;for(let i=0;i<60;i++){record=(await (await get(route)).json()).applications[0];if(record.state==='running')break;await new Promise(r=>setTimeout(r,100));}
 assert.equal(record.state,'running');assert.equal(await (await fetch(record.url)).text(),'<h1>API fixture</h1>');
 assert.equal((await post({...action,action:'stop',confirm:true})).status,200);
 assert.equal((await (await get(route)).json()).applications[0].state,'stopped');
});
