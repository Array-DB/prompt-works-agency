import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providerDiagnostics, RecoveryManager, CognitiveEngine } from '../src/agency/index.js';
test('diagnostics isolate errors and never expose credentials', () => {
 const manager = {providers:new Map([['ok',{isConfigured:()=>true,apiKey:'secret'}],['bad',{isConfigured:()=>{throw Error('secret')}}]])};
 const result=providerDiagnostics(manager);
 assert.equal(result[0].configured,true); assert.equal(result[1].configured,false);
 assert.equal(JSON.stringify(result).includes('secret'),false);
 assert.equal(result[0].availability,'not-tested');
});
test('recovery rejects malformed checkpoint state', async()=>{
 const recovery=new RecoveryManager({load:async id=>({id,status:'running',steps:[null]})});
 await assert.rejects(recovery.inspect('id'),/Invalid checkpoint/);
});
test('cognition validates runtime options before inference',async()=>{
 const engine=new CognitiveEngine({run:()=>assert.fail('provider called')},{});
 const criteria=[{id:'a',description:'a',check:()=>true}];
 await assert.rejects(engine.run('assistant','test',{criteria,maxSteps:0}),/step budget/);
 await assert.rejects(engine.run('assistant','test',{criteria,tools:'echo'}),/Invalid tools/);
});
