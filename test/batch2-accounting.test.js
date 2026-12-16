import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeUsage,estimateUsageUSD} from '../src/agency/provider-tools.js';
import {ProviderIntelligence} from '../src/agency/provider-intelligence.js';
import {InferenceBudget} from '../src/agency/enforcement.js';
import {UsageBudget} from '../src/agency/security-observability.js';
test('missing or malformed usage remains unknown',()=>{
 for(const value of [null, [], 42, {input_tokens:-1,output_tokens:1.5}]) assert.deepEqual(normalizeUsage(value),{input:null,output:null});
 assert.equal(estimateUsageUSD({input:null,output:0},1,1),null);
 assert.equal(estimateUsageUSD({input:0,output:0},1,1),0);
});
test('overflow is unknown in persistent accounting',async()=>{
 const p=new ProviderIntelligence({agents:{get:()=>({})},assertExecutable(){},run:async()=>({provider:'mock',model:'m',usage:{input_tokens:Number.MAX_SAFE_INTEGER,output_tokens:1}})});
 try {p.register({id:'one',provider:'mock',model:'m',inputRate:Number.MAX_VALUE,outputRate:1});await p.run('assistant','hi');assert.equal(p.metrics()[0].estimatedUSD,null);assert.equal(p.metrics()[0].pricedAttempts,0);}finally{p.close();}
});
test('reservation rejects totals beyond safe integer range',()=>{
 const b=new InferenceBudget({budget:new UsageBudget({maxTokens:Number.MAX_SAFE_INTEGER,maxMicroUSD:1}),estimate:()=>({tokens:Number.MAX_SAFE_INTEGER,microUSD:1})});
 const r=b.reserve({});assert.throws(()=>b.settle(r,{input_tokens:Number.MAX_SAFE_INTEGER,output_tokens:1}),/exceeded/);assert.equal(b.snapshot().locked,true);
});
