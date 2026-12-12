import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,BenchmarkRegistry,ExperimentEngine,ResearchRegistry,SnapshotStore} from '../src/agency/index.js';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'research-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const agency=new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})}});const registry=new BenchmarkRegistry();const store=new SnapshotStore(dir);return {registry,store,engine:new ExperimentEngine(new AgentRuntime(agency),registry,{store})};}
const cases=[{id:'arithmetic',objective:'6 times 7',check:t=>t.answer==='42'}];
test('benchmark versions immutable and sparse definitions rejected',()=>{const r=new BenchmarkRegistry();const s=r.register({id:'math',cases});assert.ok(Object.isFrozen(s.cases[0]));assert.throws(()=>r.register({id:'math',cases}));assert.throws(()=>r.register({id:'bad',cases:Array(1)}));});
test('experiment repeats and persistent comparison',async t=>{const {registry,store,engine}=fixture(t);registry.register({id:'math',cases});const a=await engine.run('assistant','math@1',{repeats:2});assert.equal(a.report.metrics.passed,2);assert.equal(a.report.resources.allocatedSteps,4);const b=await engine.run('assistant','math@1',{repeats:2});assert.equal(a.report.fingerprint,b.report.fingerprint);assert.equal((await new ResearchRegistry(store).compare(a.snapshotId,b.snapshotId)).successRateDelta,0);});
test('failed checks count against planned denominator',async t=>{const {registry,engine}=fixture(t);registry.register({id:'math',cases:[...cases,{id:'wrong',objective:'test',check:()=>false}]});const {report}=await engine.run('assistant','math@1');assert.equal(report.metrics.successRate,.5);});
test('cancelled experiments do not start and budgets reject',async t=>{const {registry,engine}=fixture(t);registry.register({id:'math',cases});const c=new AbortController();c.abort();const {report}=await engine.run('assistant','math@1',{signal:c.signal});assert.equal(report.status,'cancelled');assert.equal(report.metrics.attempted,0);await assert.rejects(engine.run('assistant','math@1',{repeats:5,maxSteps:100}),/budget/);});
