import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {developerWorkflow} from './developer-workflow.mjs';
async function fixture(fn){const root=await mkdtemp(join(tmpdir(),'g0-dev-'));try{await writeFile(join(root,'a.js'),'export const a=1;');await fn(root);}finally{await rm(root,{recursive:true,force:true});}}
const changes=[{objective:'Update constant',path:'a.js',replacement:'export const a=2;'}];
const agents=(execute)=>[{id:'reviewer',session:{execute},metrics:{precision:1,recall:1},contexts:['strict'],capacity:2}];
const compare=async ({input})=>({id:'run',capability:'exact',prediction:input.a===input.b});
test('workflow delegates hash verification without writing source',()=>fixture(async root=>{const r=await developerWorkflow({root,changes,agents:agents(compare)});assert.equal(r.proposals[0].reviewEligible,true);assert.equal(r.proposals[0].authorized,false);assert.equal(await readFile(join(root,'a.js'),'utf8'),'export const a=1;');}));
test('workflow blocks review if source changes during delegation',()=>fixture(async root=>{const r=await developerWorkflow({root,changes,agents:agents(async t=>{await writeFile(join(root,'a.js'),'changed');return compare(t);})});assert.equal(r.sourceUnchanged,false);assert.equal(r.proposals[0].reviewEligible,false);}));
test('workflow blocks failed and cancelled verification and rejects duplicate changes',()=>fixture(async root=>{const r=await developerWorkflow({root,changes,agents:agents(async()=>{throw Error('failure');})});assert.equal(r.proposals[0].reviewEligible,false);const c=new AbortController();c.abort();assert.equal((await developerWorkflow({root,changes,agents:agents(compare),signal:c.signal})).proposals[0].reviewEligible,false);await assert.rejects(developerWorkflow({root,changes:[...changes,...changes],agents:agents(compare)}),/Invalid change queue/);}));
