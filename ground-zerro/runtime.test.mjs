import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {runRuntime,readRuntime} from './runtime.mjs';
import {rotorReports} from './rotor.mjs';
async function fixture(fn){const directory=await mkdtemp(join(tmpdir(),'g0-runtime-'));try{await fn(directory);}finally{await rm(directory,{recursive:true,force:true});}}
test('bounded rotations and persistent lifetime counter',()=>fixture(async directory=>{assert.equal(await readRuntime(directory),null);const a=await runRuntime({directory,cycles:2,intervalMs:100});assert.equal(a.completed,2);assert.equal(a.status,'completed');assert.equal(a.automaticPromotion,false);const b=await runRuntime({directory});assert.equal(b.lifetimeCompleted,3);assert.equal((await rotorReports(join(directory,'experiments'))).length,3);assert.deepEqual(await readRuntime(directory),b);}));
test('cancellation before work',()=>fixture(async directory=>{const c=new AbortController();c.abort();const s=await runRuntime({directory,signal:c.signal});assert.equal(s.status,'stopped');assert.equal(s.completed,0);}));
test('reject invalid limits and concurrent writer',()=>fixture(async directory=>{await assert.rejects(runRuntime({directory,cycles:101}),RangeError);await writeFile(join(directory,'runtime.lock'),'');await assert.rejects(runRuntime({directory}),{code:'EEXIST'});}));
test('cancel during interval',()=>fixture(async directory=>{const c=new AbortController();const timer=setTimeout(()=>c.abort(),200);try{const s=await runRuntime({directory,cycles:10,intervalMs:5000,signal:c.signal});assert.equal(s.status,'stopped');assert.ok(s.completed<10);}finally{clearTimeout(timer);}}));
