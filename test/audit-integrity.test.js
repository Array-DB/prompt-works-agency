// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,rmSync,symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFoundation,AuditLog,TraceCollector} from '../src/agency/index.js';

function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'audit-check-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'events.jsonl');
  const key=randomBytes(32);
  const config={schemaVersion:1,audit:{enabled:true,path:file}};
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"private answer"}'})};
  return {file,key,config,manager};
}
test('signed Foundation metadata survives restart, rejects truncation, edits, reordering and wrong key',async t=>{
  const {file,key,config,manager}=setup(t);
  const f=createFoundation(config,{manager,auditKey:key});
  await Promise.all(['assistant','reviewer'].map(id=>f.gateway.run(id,'private input')));
  const checkpoint=f.services.verifyAudit();
  assert.equal(checkpoint.count,4);
  await f.close();
  const raw=readFileSync(file,'utf8');
  assert.doesNotMatch(raw,/private input|private answer/);
  const lines=raw.trimEnd().split('\n');
  const verify=()=>new AuditLog(file,{key,checkpoint}).verify();
  assert.deepEqual(verify(),checkpoint);
  assert.throws(()=>new AuditLog(file,{key:randomBytes(32)}).verify(),/integrity/);
  await assert.rejects(new AuditLog(file).record('started',{id:'x',steps:[]}),/requires a key/);
  for(const changed of [raw.replace('started','finished'),lines.slice(0,3).join('\n')+'\n',
    lines.toReversed().join('\n')+'\n',raw.slice(0,-2),'']){
    writeFileSync(file,changed);
    assert.throws(verify,/integrity|chain|truncated|Incomplete/);
  }
  writeFileSync(file,raw);
  const next=createFoundation(config,{manager,auditKey:key,auditCheckpoint:checkpoint});
  await next.gateway.run('assistant','new');
  assert.equal(next.services.verifyAudit().count,6);
  await next.close();
});

test('reject unsafe audit paths, disabled authentication and unsigned history before inference',async t=>{
  const {file,key,config,manager}=setup(t);
  assert.throws(()=>createFoundation({schemaVersion:1},{manager,auditKey:key}),/Enable audit/);
  assert.throws(()=>new AuditLog(file,{key:Buffer.alloc(1)}));
  const other=file+'.other';
  writeFileSync(other,'{}\n');
  symlinkSync(other,file);
  assert.throws(()=>new AuditLog(file,{key}).verify());
  let called=false;
  manager.complete=async()=>{called=true;};
  const f=createFoundation({...config,audit:{enabled:true,path:other}},{manager,auditKey:key});
  await assert.rejects(f.gateway.run('assistant','test'),/chain/);
  assert.equal(called,false);
  await f.close();
});

test('bounded trace metrics report missing starts and nearest-rank percentiles',()=>{
  const collector=new TraceCollector({limit:3});
  const task={id:'a',steps:[],status:'running'};
  collector.record({type:'started',task});
  for(const status of ['completed','cancelled','failed'])collector.record({type:'finished',task:{...task,id:status,status}});
  const m=collector.metrics();
  assert.equal(m.missingDurations,3);
  assert.equal(m.p95Ms,null);
  assert.deepEqual([m.completed,m.cancelled,m.failed],[1,1,1]);
  collector.close();
});

test('1,000 managed tasks in batches of 25 retain correct latency and outcome counts',async t=>{
  const {manager}=setup(t);
  const f=createFoundation({schemaVersion:1},{manager,traceLimit:2000});
  t.after(()=>f.close());
  const start=performance.now();
  for(let i=0;i<40;i++)await Promise.all(Array.from({length:25},()=>f.gateway.run('assistant','benchmark')));
  const elapsedMs=performance.now()-start;
  const {traces}=f.services;
  const metrics=traces.metrics();
  const sample=traces.list().filter(e=>e.type==='finished').map(e=>e.durationMs).sort((a,b)=>a-b);
  assert.equal(metrics.events,2000);
  assert.equal(metrics.completed,1000);
  assert.equal(metrics.missingDurations,0);
  assert.deepEqual([metrics.p50Ms,metrics.p95Ms,metrics.p99Ms],[sample[499],sample[949],sample[989]]);
  t.diagnostic(JSON.stringify({fixture:'in-process',elapsedMs,...metrics}));
});
