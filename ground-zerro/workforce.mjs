// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {scoreOrientation} from './capability-inheritance.mjs';
import {randomUUID} from 'node:crypto';
// Trusted local experience sessions only. No arbitrary tools or delegated permissions.
export async function runWorkforce({agents,tasks,maxExecutions=32,signal}={}) {
  if(!Array.isArray(agents)||!agents.length||agents.length>16||!Array.isArray(tasks)||tasks.length>64||!Number.isInteger(maxExecutions)||maxExecutions<1||maxExecutions>64) throw new Error('Invalid workforce limits');
  const ids=new Set(), sessions=new Set();
  const roster=agents.map(a=>{
    if(typeof a.id!=='string'||!a.id||ids.has(a.id)||!a.session||sessions.has(a.session)||typeof a.session.execute!=='function'||!Array.isArray(a.contexts)||!a.contexts.length||a.contexts.some(c=>!['strict','loose'].includes(c))||!Number.isInteger(a.capacity)||a.capacity<1||a.capacity>64) throw new Error('Invalid agent');
    scoreOrientation(a.metrics,{precision:.5,recall:.5}); ids.add(a.id);sessions.add(a.session);
    return {id:a.id,session:a.session,contexts:[...a.contexts],metrics:{...a.metrics},capacity:a.capacity,used:0};
  });
  const taskIds=new Set();
  const queue=structuredClone(tasks);
  for(const t of queue){
    if(typeof t.id!=='string'||!t.id||taskIds.has(t.id)||!t.input||!['strict','loose'].includes(t.input.context)||typeof t.input.a!=='string'||typeof t.input.b!=='string'||t.input.a.length>4096||t.input.b.length>4096)throw new Error('Invalid task');
    scoreOrientation({precision:0,recall:0},t.weights);taskIds.add(t.id);
  }
  const report={id:randomUUID(),automaticPromotion:false,sourceModification:false,attempted:0,completed:0,tasks:[]};
  for(const t of queue){
    if(signal?.aborted||report.attempted>=maxExecutions){report.tasks.push({id:t.id,status:signal?.aborted?'stopped':'budget-exhausted'});continue;}
    const eligible=roster.filter(a=>a.used<a.capacity&&a.contexts.includes(t.input.context)).map(a=>({agent:a,score:scoreOrientation(a.metrics,t.weights)})).sort((a,b)=>b.score-a.score||a.agent.id.localeCompare(b.agent.id));
    if(!eligible.length){report.tasks.push({id:t.id,status:'no-eligible-agent'});continue;}
    const {agent,score}=eligible[0];agent.used++;report.attempted++;
    try{
      const result=await agent.session.execute({input:t.input,weights:t.weights,signal});
      if(!result||typeof result.id!=='string'||typeof result.capability!=='string'||typeof result.prediction!=='boolean')throw new Error('Invalid execution result');
      report.completed++;report.tasks.push({id:t.id,agent:agent.id,score,status:'completed',execution:structuredClone(result)});
    }catch{report.tasks.push({id:t.id,agent:agent.id,score,status:signal?.aborted?'stopped':'failed'});}
  }
  report.agents=roster.map(({id,used,capacity})=>({id,used,capacity}));return report;
}
