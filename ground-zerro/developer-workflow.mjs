// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {inspectSource,proposeChange,verifyProposal} from './developer-toolkit.mjs';
import {runWorkforce} from './workforce.mjs';
// Trusted local agents perform hash comparison, not semantic code review.
export async function developerWorkflow({root,changes,agents,signal}={}) {
  if(!Array.isArray(changes)||!changes.length||changes.length>32||new Set(changes.map(c=>c.path)).size!==changes.length) throw Error('Invalid change queue');
  const initial=await inspectSource(root);
  const proposals=changes.map(c=>proposeChange(initial,c));
  const before=await inspectSource(root);
  const tasks=proposals.map(p=>({id:p.id,input:{a:p.baseHash,b:before.files.find(f=>f.path===p.path)?.sha256??'missing',context:'strict'},weights:{precision:1,recall:0}}));
  const workforce=await runWorkforce({agents,tasks,maxExecutions:proposals.length,signal});
  const after=await inspectSource(root);
  const unchanged=initial.fingerprint===before.fingerprint&&before.fingerprint===after.fingerprint;
  return {initialFingerprint:initial.fingerprint,finalFingerprint:after.fingerprint,sourceUnchanged:unchanged,automaticPromotion:false,authorized:false,workforce,proposals:proposals.map(p=>{const task=workforce.tasks.find(t=>t.id===p.id);const verified=verifyProposal(p,after);return {...p,baseVerified:verified,agentAgrees:task?.status==='completed'&&task.execution.prediction===true,reviewEligible:unchanged&&verified&&task?.status==='completed'&&task.execution.prediction===true&&!signal?.aborted};})};
}
