import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runRecovery} from '../scripts/test-recovery.mjs';
test('recovery continues after failures and timeouts',()=>{
 const calls=[];
 const report=runRecovery('/fixture',(cmd,args,opts)=>{
  calls.push(args[1]); assert.equal(opts.cwd,'/fixture');
  return args[1]==='test'?{status:1,stdout:'# tests 3\n# fail 1'}:args[1]==='lint'?{status:null,error:{code:'ETIMEDOUT'}}:{status:0};
 });
 assert.equal(calls.length,7);assert.equal(report[1].status,'failed-or-blocked');assert.equal(report[3].error,'ETIMEDOUT');assert.equal(report[6].status,'pass');assert.deepEqual(report[1].summary,['# tests 3','# fail 1']);
});
