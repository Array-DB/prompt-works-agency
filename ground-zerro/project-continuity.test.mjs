import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createAgentCatalog,defaultAgentProfiles} from './agent-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
const project=(original='Develop a Manjaro desktop application.')=>({id:'demo',authorized:false,revisions:[{number:1,title:'Project',original,digest:createHash('sha256').update(original).digest('hex'),authorized:false}]});
const c=createAgentCatalog(defaultAgentProfiles());
async function fixture(fn){const dir=await mkdtemp(join(tmpdir(),'g042-'));let s;try{s=await openProjectContinuity(dir);await fn(s,dir);}finally{await s?.close();await rm(dir,{recursive:true,force:true});}}
test('paused by default; dependency checkpoints persist across reopen',()=>fixture(async(s,dir)=>{const p=project();await s.register(p,c);assert.deepEqual(s.ready(p,c),[]);await s.resume(p,c);assert.deepEqual(s.ready(p,c).map(t=>t.id),['scope']);await s.checkpoint(p,c,'scope','Scope reviewed');await s.close();const r=await openProjectContinuity(dir);try{assert.equal(r.list()[0].checkpoints.length,1);assert.equal(r.ready(p,c).length,2);assert.equal(r.list()[0].plan.authorized,false);}finally{await r.close();}}));
test('future schedule and pause block checkpoints',()=>fixture(async s=>{const p=project();await s.register(p,c);await s.resume(p,c);await s.schedule(p,c,Date.now()+60000);assert.deepEqual(s.ready(p,c),[]);await assert.rejects(s.checkpoint(p,c,'scope','note'));await s.schedule(p,c,0);await s.pause(p,c);assert.deepEqual(s.ready(p,c),[]);}));
test('out of order and duplicate checkpoints rejected',()=>fixture(async s=>{const p=project();await s.register(p,c);await s.resume(p,c);await assert.rejects(s.checkpoint(p,c,'review','note'));await s.checkpoint(p,c,'scope','note');await assert.rejects(s.checkpoint(p,c,'scope','note'));}));
test('changed roadmap fails closed',()=>fixture(async s=>{const p=project();await s.register(p,c);const changed=project('Develop a web application.');await assert.rejects(s.register(changed,c));assert.throws(()=>s.ready(changed,c));}));
test('exclusive lock and invalid schedule',()=>fixture(async(s,dir)=>{await assert.rejects(openProjectContinuity(dir));const p=project();await s.register(p,c);await assert.rejects(s.schedule(p,c,-1));assert.equal(s.list()[0].notBefore,0);}));
