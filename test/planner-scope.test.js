// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {createFoundation} from '../src/agency/index.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const stages=[{agent:'developer',objective:'inspect',maxSteps:1},{agent:'reviewer',objective:'review',maxSteps:1}];
const scope={agents:['developer','reviewer'],confirm:true,maxSteps:3};
function fixture(t,answer=stages){
  const root=mkdtempSync(join(tmpdir(),'plans-'));
  const calls=[];
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async request=>{
    calls.push(request);
    return {text:JSON.stringify({type:'finish',answer:calls.length===1?JSON.stringify(answer):'evidence'})};
  }};
  const f=createFoundation({schemaVersion:1},{manager,lifecycleFile:join(root,'agents.db')});
  t.after(async()=>{await f.close();rmSync(root,{recursive:true,force:true});});
  return {f,manager,calls,planner:f.services.planner};
}
test('preauthorized planning includes inference in budget and forwards evidence',async t=>{
  const {planner,calls}=fixture(t);
  await assert.rejects(planner.run('assistant','check',{...scope,confirm:false}),/approval/);
  await assert.rejects(planner.run('assistant','check',{...scope,maxSteps:1}),/budget/);
  assert.equal(calls.length,0);
  const {plan,report}=await planner.run('assistant','check',scope);
  assert.equal(report.status,'completed');
  assert.equal(calls.length,3);
  assert.match(calls[2].messages[0].content,/evidence/);
  for(const request of calls)assert.match(request.messages[0].content,/"availableTools":\[\]/);
  assert.throws(()=>planner.execute(plan,scope),/consumed/);
  assert.throws(()=>planner.execute(structuredClone(plan),scope),/Unknown/);
});
for(const [reason,proposal] of [['budget',[...stages,stages[0]]],['unexpected tools',[{...stages[0],tools:['shell']}]],['outside scope',[{...stages[0],agent:'assistant'}]]]){
  test('planner rejects '+reason+' before execution',async t=>{
    const {planner,calls}=fixture(t,proposal);
    await assert.rejects(planner.run('assistant','check',scope),/Invalid proposed plan/);
    assert.equal(calls.length,1);
  });
}
test('closing one foundation cancels its stage without interrupting another',async t=>{
  const a=fixture(t),b=fixture(t);
  let ready;
  const started=new Promise(resolve=>{ready=resolve;});
  a.manager.complete=async({signal})=>new Promise((resolve,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
    ready();
  });
  const running=a.f.services.orchestrator.run('check',{stages});
  await started;
  await a.f.close();
  const report=await running;
  assert.equal(report.status,'cancelled');
  assert.equal(report.results.length,1);
  assert.equal((await b.planner.run('assistant','check',scope)).report.status,'completed');
  assert.equal(a.f.state,'closed');
});

test('scope changes during inference cannot grant another graph agent',async t=>{
  const {f}=fixture(t,[{...stages[1],id:'review'}]);
  const agents=['developer'];
  const pending=f.services.graph.propose('assistant','check',{agents});
  agents.push('reviewer');
  await assert.rejects(pending,/outside planning scope/);
});

test('branched proposal respects prerequisites and joins only declared evidence',async t=>{
  const node=(id,dependsOn=[])=>({...stages[id==='report'?1:0],objective:id,id,dependsOn});
  const nodes=[node('report',['qa','audit']),node('audit',['source']),node('qa',['source']),node('source')];
  const {f,calls,manager}=fixture(t,nodes);
  const graph=f.services.graph;
  await assert.rejects(graph.propose('assistant','check',{agents:scope.agents,maxSteps:0}),/planning budget/);
  assert.equal(calls.length,0);
  const proposal=await graph.propose('assistant','check',{agents:scope.agents,maxSteps:4});
  const seen=[];
  manager.complete=async request=>{
    const {objective,dependencies}=JSON.parse(JSON.parse(request.messages[0].content).objective);
    seen.push([objective,dependencies.map(d=>d.answer)]);
    return {text:JSON.stringify({type:'finish',answer:objective})};
  };
  const report=await graph.run(proposal,{confirm:true,maxSteps:4});
  assert.equal(report.status,'completed');
  assert.deepEqual(seen[0],['source',[]]);
  assert.deepEqual(seen.at(-1),['report',['qa','audit']]);
  assert.deepEqual(seen.slice(1,3).map(row=>row[1]),[['source'],['source']]);
});

test('supervisor isolates overlapping teams and rejects suspended senders',async t=>{
  const {f,manager,calls}=fixture(t);
  const {teams,supervisor,lifecycle}=f.services;
  for(const [id,agent] of [['one','developer'],['two','reviewer']])
    teams.register({id,members:[{agent:'assistant',role:'lead'},{agent,role:'worker'}]});
  const run=(team,to,objective)=>supervisor.run(team,objective,{stages:[{from:'assistant',to,objective,maxSteps:1}]});
  await assert.rejects(run('one','reviewer','forbidden'),/Invalid team stage/);
  assert.equal(calls.length,0);
  manager.complete=async req=>{
    calls.push(req);
    const text=JSON.stringify(req.messages);
    const answer=text.includes('alpha-only')?'alpha-only':'beta-only';
    return {text:JSON.stringify({type:'finish',answer})};
  };
  const reports=await Promise.all([run('one','developer','alpha-only'),run('two','reviewer','beta-only')]);
  assert.deepEqual(reports.map(r=>r.status),['completed','completed']);
  assert.doesNotMatch(JSON.stringify(reports[0]),/beta-only/);
  assert.doesNotMatch(JSON.stringify(reports[1]),/alpha-only/);
  assert.notEqual(reports[0].id,reports[1].id);
  lifecycle.transition('assistant','suspended');
  assert.equal((await run('one','developer','blocked')).status,'failed');
  assert.equal(calls.length,2);
});

const requiredOutputs=[
  {id:'spec',agent:'developer',objective:'List interfaces'},
  {id:'audit',agent:'reviewer',objective:'Check access controls',dependsOn:['spec']},
  {id:'qa',agent:'developer',objective:'Design tests',dependsOn:['spec']},
  {id:'report',agent:'reviewer',objective:'Record findings',dependsOn:['audit','qa']}
];
for(const defect of ['omission','reassignment','rewrite','edge','cycle','valid']){
  test('deliverable validation '+defect,async t=>{
    const deliverables=structuredClone(requiredOutputs);
    const plan=structuredClone(deliverables).map(d=>({...d,maxSteps:1}));
    if(defect==='omission')plan.pop();
    if(defect==='reassignment')plan[1].agent='developer';
    if(defect==='rewrite')plan[1].objective='Skip controls';
    if(defect==='edge')plan[3].dependsOn=['qa'];
    if(defect==='cycle')deliverables[0].dependsOn=['report'];
    const {f,calls}=fixture(t,plan);
    const pending=f.services.graph.propose('assistant','Prepare review',{agents:scope.agents,maxSteps:5,deliverables});
    deliverables.length=0;
    if(defect==='valid'){
      const proposal=await pending;
      assert.equal(proposal.length,4);
      assert.match(calls[0].messages[0].content,/Check access controls/);
      assert.equal((await f.services.graph.run(proposal,{confirm:true})).status,'completed');
    }else{
      await assert.rejects(pending,/deliverable|prerequisite|cyclic/);
      assert.equal(calls.length,defect==='cycle'?0:1);
    }
  });
}
