import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,symlink,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,SecurityPolicy,ProjectReader,UsageBudget,TraceCollector,securityDiagnostics} from '../src/agency/index.js';
test('agent policy denies unlisted agents before inference',async()=>{
 const agency=new Agency({manager:{selectStartup:()=>{throw Error('unexpected inference');}}});
 const runtime=new AgentRuntime(agency,{policy:new SecurityPolicy({agents:['assistant']})});
 await assert.rejects(runtime.run('developer','test'),/Agent denied/);
 assert.throws(()=>runtime.policy.authorizeAgent('assistant',['unknown'],1,100),/permission denied/);
});
test('project reader rejects traversal, external symlink and oversized file',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-reader-'));try{const root=join(dir,'root');await mkdir(root);await writeFile(join(root,'ok'),'abc');await writeFile(join(dir,'outside'),'secret');await symlink(join(dir,'outside'),join(root,'link'));const reader=new ProjectReader(root,{maxBytes:3});assert.equal(await reader.read('ok'),'abc');await assert.rejects(reader.read('../outside'));await assert.rejects(reader.read('link'));await writeFile(join(root,'big'),'abcd');await assert.rejects(reader.read('big'));}finally{await rm(dir,{recursive:true,force:true});}
});
test('usage reservations reject overrun without changing counters',()=>{const b=new UsageBudget({maxTokens:10,maxMicroUSD:20});b.reserve({tokens:5,microUSD:10});assert.throws(()=>b.reserve({tokens:6,microUSD:1}));assert.throws(()=>b.reserve({tokens:1,microUSD:11}));assert.equal(b.snapshot().remainingTokens,5);assert.equal(b.snapshot().remainingMicroUSD,10);});
test('trace buffer excludes task contents and is bounded',()=>{const t=new TraceCollector({limit:1});const task={id:'a',status:'completed',steps:[],objective:'SECRET',answer:'SECRET'};t.record({type:'started',task});t.record({type:'finished',task});assert.equal(t.metrics().completed,1);assert.equal(t.list().length,1);assert.ok(!JSON.stringify(t.list()).includes('SECRET'));});
test('diagnostics do not claim isolation or hard provider limits',()=>{const d=securityDiagnostics({policy:new SecurityPolicy()});assert.equal(d.agentPolicy,true);assert.equal(d.osSandbox,false);assert.equal(d.providerHardLimits,false);});
test('persistent trace retention, duration and content exclusion survive restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'agency-traces-'));let t;
 try {
  const file=join(dir,'traces.db');t=new TraceCollector({file,limit:2});
  const task={id:'a',status:'running',steps:[],objective:'SECRET'};
  t.record({type:'started',task});t.record({type:'finished',task:{...task,status:'completed'}});
  assert.equal(t.metrics().durationSamples,1);assert.ok(t.metrics().meanDurationMs>=0);
  t.close();t.close();assert.throws(()=>t.record({type:'started',task}),/closed/);
  t=new TraceCollector({file,limit:2});assert.equal(t.metrics().completed,1);
  t.record({type:'started',task:{...task,id:'b'}});assert.equal(t.list().length,2);
  assert.ok(!JSON.stringify(t.list()).includes('SECRET'));
  t.close();t=new TraceCollector({file,limit:1});assert.equal(t.list()[0].taskId,'b');assert.equal(t.list().length,1);
 }finally{t?.close();await rm(dir,{recursive:true,force:true});}
});
