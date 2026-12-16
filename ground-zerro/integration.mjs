// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local orchestration; Rotor evidence never authorizes workforce capabilities.
import {evaluateHistory} from './evaluation.mjs';
import {runEffectoMotor} from './effecto-motor.mjs';
import {runWorkforce} from './workforce.mjs';
import {openExperience} from './experience.mjs';
import {scoreOrientation} from './capability-inheritance.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
export async function integrate({directory,agents,tasks,rotors=2,maxExecutions=32,metricSource='caller',signal}={}) {
  if(typeof directory!=='string'||!directory.trim()||!Array.isArray(agents)||!agents.length||agents.length>16||!Array.isArray(tasks)||tasks.length>64||!Number.isInteger(rotors)||rotors<1||rotors>8||!Number.isInteger(maxExecutions)||maxExecutions<1||maxExecutions>64)throw new Error('Invalid integration limits');
  if(!['caller','history'].includes(metricSource))throw new Error('Invalid metric source');
  const ids=new Set(), taskIds=new Set();
  const queue=structuredClone(tasks);
  for(const t of queue){if(typeof t.id!=='string'||!t.id||taskIds.has(t.id)||!t.input||!['strict','loose'].includes(t.input.context)||typeof t.input.a!=='string'||typeof t.input.b!=='string'||t.input.a.length>4096||t.input.b.length>4096)throw new Error('Invalid task');scoreOrientation({precision:0,recall:0},t.weights);taskIds.add(t.id);}
  for(const a of agents){if(typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(a.id)||ids.has(a.id)||!Array.isArray(a.contexts)||!a.contexts.length||a.contexts.some(c=>!['strict','loose'].includes(c))||!Number.isInteger(a.capacity)||a.capacity<1||a.capacity>64)throw new Error('Invalid agent');if(metricSource==='caller')scoreOrientation(a.metrics,{precision:.5,recall:.5});ids.add(a.id);}
  const report={schema:1,id:randomUUID(),status:'running',motor:null,workforce:null,metricSource,evaluation:[],automaticPromotion:false,sourceModification:false};
  const roster=[];
  try{
    if(!signal?.aborted){
      for(const a of agents){const session=await openExperience({directory:join(directory,'agents',a.id),roots:a.roots});roster.push({...a,session});if(!session.list().some(n=>n.status==='reviewed'))throw new Error('Agent lacks reviewed evidence: '+a.id);}
      if(metricSource==='history'){for(const a of roster){const evidence=evaluateHistory(a.session.history());report.evaluation.push({agent:a.id,...evidence});if(!evidence.overall.eligible)throw new Error('Insufficient labeled evidence: '+a.id);a.metrics={precision:evidence.overall.precision,recall:evidence.overall.recall};}}
      report.motor=await runEffectoMotor({directory,rotors,signal});
      report.workforce=await runWorkforce({agents:roster,tasks:queue,maxExecutions,signal});
    }
    report.status=signal?.aborted?'stopped':report.workforce.completed===queue.length?'completed':'partial';
  }catch(e){report.status='failed';report.error=String(e.message).slice(0,512);}
  finally{for(const a of roster.reverse()){try{await a.session.close();}catch{report.status='failed';report.cleanupFailed=true;}}}
  const store=join(directory,'integration');await mkdir(store,{recursive:true,mode:0o700});await writeFile(join(store,report.id+'.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});return report;
}
