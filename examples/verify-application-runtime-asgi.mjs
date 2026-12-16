// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Optional live fixture: requires Python 3, FastAPI and Uvicorn available to
// python3 without a user-specific HOME or PYTHONPATH. Uses a disposable Vault.
import {createApplicationRuntimeManager} from '../ground-zerro/application-runtime.mjs';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const base=await mkdtemp(join(tmpdir(),'asgi-check-')),root=join(base,'workspaces'),vault=join(base,'vault'),workspace=join(root,'mission-fastapi');
let manager;
try{
 await mkdir(workspace,{recursive:true});await mkdir(vault);
 await writeFile(join(workspace,'app.py'),"from fastapi import FastAPI\napp = FastAPI()\n@app.get('/')\ndef hello():\n return {'runtime':'ok'}\n");
 manager=createApplicationRuntimeManager({vault,root,directory:join(base,'state'),intervalMs:100,startupMs:5000});
 const job={id:'a'.repeat(32),digest:'e'.repeat(64),title:'FastAPI fixture',status:'report-ready',workspaceAuthorized:true,report:{workspace,engineering:{validation:'passed'}}};
 const {candidates:[plan]}=await manager.discover(job);assert.equal(plan.kind,'asgi');
 await manager.action({action:'launch',id:job.id,digest:job.digest,candidate:plan.id,confirm:true},job);
 let app;for(let i=0;i<100;i++){app=(await manager.status()).applications[0];if(['running','failed','exited'].includes(app.state))break;await new Promise(r=>setTimeout(r,80));}
 assert.equal(app.state,'running',app.health);
 assert.deepEqual(await (await fetch(app.url)).json(),{runtime:'ok'});
 await manager.action({action:'stop',id:job.id,digest:job.digest,confirm:true});
 console.log('PASS FastAPI/Uvicorn live fixture');
}finally{await manager?.close();await rm(base,{recursive:true,force:true});}
