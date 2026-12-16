// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Bounded, deterministic comparative experiment; no generated code execution.
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performance} from 'node:perf_hooks';
export const lineage = Object.freeze([
  {id:'exact@1',talent:'precision',skill:'literal normalization',orientation:'precision'},
  {id:'folded@1',talent:'generalization',skill:'accent normalization',orientation:'recall'}
]);
const exact=(a,b)=>a.trim().toLowerCase()===b.trim().toLowerCase();
const folded=(a,b)=>exact(a.normalize('NFD').replace(/\p{M}/gu,''),b.normalize('NFD').replace(/\p{M}/gu,''));
// Explicit context controls synthesis; neither predecessor is universally superior.
const combined=(a,b,mode)=>mode==='strict'?exact(a,b):folded(a,b);
const development=[['café','cafe','strict',false],['résumé','resume','loose',true],[' A ','a','strict',true],['cat','dog','loose',false]];
const validation=[['Åse','Ase','strict',false],['naïve','naive','loose',true],['É','e','strict',false],['Zürich','Zurich','loose',true],['X','x','strict',true],['red','blue','loose',false]];
export async function runRotor(directory){
  await mkdir(directory,{recursive:true,mode:0o700});
  const started=performance.now();
  const measure=cases=>Object.fromEntries([['exact',exact],['folded',folded],['combined',combined]].map(([id,fn])=>[id,{passed:cases.filter(([a,b,m,y])=>fn(a,b,m)===y).length,total:cases.length}]));
  const discovery=measure(development), evidence=measure(validation);
  const gain=evidence.combined.passed-Math.max(evidence.exact.passed,evidence.folded.passed);
  const report={schema:1,id:randomUUID(),at:new Date().toISOString(),objective:'Context-sensitive text equivalence',lineage,turns:['discover','contrast','measure','evaluate'],discovery,evidence,gain,candidate:{talent:'context-sensitive normalization',skill:'select normalization by explicit context',formFactor:'pure function',orientation:{strict:'precision',loose:'recall'},status:gain>0?'candidate':'rejected',approved:false},usage:{inputTokens:0,outputTokens:0,providerCostUSD:0,elapsedMs:performance.now()-started},limitations:'Fixed illustrative fixtures; not independent real-world validation.'};
  await writeFile(join(directory,report.id+'.json'),JSON.stringify(report,null,2),{flag:'wx',mode:0o600});return report;
}
export async function rotorReports(directory){try{const names=(await readdir(directory)).filter(n=>/^[a-f0-9-]{36}\.json$/.test(n));const reports=await Promise.all(names.map(n=>readFile(join(directory,n),'utf8').then(JSON.parse)));return reports.sort((a,b)=>b.at.localeCompare(a.at)).slice(0,20);}catch(e){if(e.code==='ENOENT')return [];throw e;}}
