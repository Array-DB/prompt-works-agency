import {test} from 'node:test';
import assert from 'node:assert/strict';
import {benchmark} from '../scripts/benchmark-g0.mjs';
const mock=(lines)=>async(url,opts)=>{if(url.endsWith('/tags'))return Response.json({models:[{name:'qwen2.5:3b'}]});assert.equal(JSON.parse(opts.body).options.num_gpu,0);return new Response(lines);};
test('benchmark calculates throughput and latency',async()=>{let t=0;const r=await benchmark('qwen2.5:3b',{fetcher:mock('{"message":{"content":"Hi"}}\n{"done":true,"eval_count":20,"eval_duration":2000000000}'),clock:()=>++t});assert.equal(r.tokensPerSecond,10);assert.equal(r.firstTokenMs,1);});
test('benchmark rejects incomplete stream',async()=>{await assert.rejects(benchmark('qwen2.5:3b',{fetcher:mock('{"message":{"content":"Hi"}}')}),/Incomplete/);});
test('benchmark rejects unknown model',async()=>{await assert.rejects(benchmark('unknown',{fetcher:mock('')}),/not installed/);});
