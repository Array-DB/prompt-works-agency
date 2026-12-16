// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {executeMatrix} from './neural-capability-matrix.mjs';
import {scoreOrientation} from './capability-inheritance.mjs';
// Trusted local graph; scores are historical evidence, not execution authorization.
export async function adaptiveMatrix({graph,weights,input,minCases=4,signal}={}){
  scoreOrientation({precision:0,recall:0},weights);
  if(!Number.isInteger(minCases)||minCases<4||minCases>10000||!input||typeof input.a!=='string'||typeof input.b!=='string'||input.a.length>4096||input.b.length>4096||!['strict','loose'].includes(input.context))throw new TypeError('Invalid routing input');
  const nodes=graph.list(), evidence=new Map();
  // Use one common validation cohort, identified by a single reviewed experiment.
  const reviewed=nodes.filter(n=>n.status==='reviewed'&&n.report?.validation?.total>=minCases).sort((a,b)=>a.id.localeCompare(b.id));
  if(!reviewed.length)throw new Error('No reviewed evidence cohort');
  const cohort=reviewed[0];
  evidence.set(cohort.id,cohort.report.validation);
  for(const b of cohort.report.baselines)evidence.set(b.id,b.validation);
  const ranking=nodes.filter(n=>['root','reviewed'].includes(n.status)&&evidence.has(n.id)).map(n=>({id:n.id,metrics:evidence.get(n.id),score:scoreOrientation(evidence.get(n.id),weights)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  const selected=ranking[0].id;
  const report=await executeMatrix({input,signal,nodes:[
    {id:'orientation',run:()=>({selected,ranking,cohort:cohort.id,weights,approved:false}),validate:v=>v.selected===selected&&v.approved===false},
    {id:'prediction',lineage:[selected],run:({input,incoming})=>({capability:incoming[0].value.selected,prediction:graph.predict(selected,input.a,input.b,input.context)}),validate:v=>typeof v.prediction==='boolean'&&v.capability===selected}
  ],edges:[{from:'orientation',to:'prediction',kind:'execution'}]});
  return report;
}
