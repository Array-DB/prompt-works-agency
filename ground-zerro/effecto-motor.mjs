// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Bounded coordination of trusted Rotor experiments; no capability promotion.
import {runRotor} from './rotor.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
export function measureLineage(report){
  const {exact,folded,combined}=report.evidence;
  const scores=[exact,folded,combined];
  if(!scores.every(s=>Number.isSafeInteger(s.total)&&s.total>0&&s.total===exact.total&&Number.isSafeInteger(s.passed)&&s.passed>=0&&s.passed<=s.total))throw new Error('Invalid evidence');
  const gain=(combined.passed-Math.max(exact.passed,folded.passed))/exact.total;
  return {id:randomUUID(),experiment:report.id,predecessors:report.lineage.map(p=>({...p})),talent:report.candidate.talent,skill:report.candidate.skill,formFactor:report.candidate.formFactor,orientation:report.candidate.orientation,gain,status:gain>0?'candidate':'rejected',approved:false,limitations:'Preprogrammed synthesis; fixed fixtures; repeated runs are not independent evidence.'};
}
export async function runEffectoMotor({directory='ground-zerro-data',rotors=2,signal}={}){
  if(!Number.isSafeInteger(rotors)||rotors<1||rotors>8)throw new RangeError('rotors must be 1–8');
  const id=randomUUID(), records=[];
  const store=join(directory,'motor'); await mkdir(store,{recursive:true,mode:0o700});
  for(let i=0;i<rotors&&!signal?.aborted;i++){
    const report=await runRotor(join(directory,'experiments'));
    records.push(measureLineage(report));
    const {recordInheritance}=await import('./capability-inheritance.mjs');
    await recordInheritance(directory,report);
  }
  const result={schema:1,id,at:new Date().toISOString(),status:signal?.aborted?'stopped':'completed',requested:rotors,completed:records.length,records,automaticPromotion:false,usage:{inputTokens:0,outputTokens:0,providerCostUSD:0}};
  await writeFile(join(store,id+'.json'),JSON.stringify(result,null,2),{flag:'wx',mode:0o600});return result;
}
