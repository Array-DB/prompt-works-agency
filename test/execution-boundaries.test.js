import test from 'node:test';
import assert from 'node:assert/strict';
import {executionBudget,StepLimitError} from '../src/agency/execution-loop.js';
import {dispatchTool} from '../src/agency/tool-dispatch.js';

test('async scope rejection prevents inference',async()=>{
 let calls=0;
 await assert.rejects(executionBudget(2)({validate:async()=>{throw Error('revoked');},infer:()=>++calls,dispatch:()=>false}),/revoked/);
 assert.equal(calls,0);
});
test('cancellation during scope validation prevents dispatch',async()=>{
 const c=new AbortController();let checks=0,calls=0;
 await assert.rejects(executionBudget(2)({signal:c.signal,validate:async()=>{if(++checks===2)c.abort();},infer:()=>({}),dispatch:()=>++calls}),{name:'AbortError'});
 assert.equal(calls,0);
});
test('authorization-triggered cancellation prevents tool execution',async()=>{
 const c=new AbortController();let checks=0,calls=0;
 await assert.rejects(dispatchTool({id:'fixture',input:{},signal:c.signal,authorize:()=>{if(++checks===2)c.abort();return true;},validate:()=>true,execute:()=>++calls}),{name:'AbortError'});
 assert.equal(calls,0);
});
test('failed inference consumes shared execution budget',async()=>{
 const run=executionBudget(1);let calls=0;
 const args={infer:()=>{calls++;throw Error('provider failed');},dispatch:()=>false};
 await assert.rejects(run(args),/provider failed/);
 await assert.rejects(run(args),StepLimitError);assert.equal(calls,1);
});
