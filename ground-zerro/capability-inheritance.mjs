// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Evidence registry and objective-dependent selection; never grants execution authority.
import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {measureLineage} from './effecto-motor.mjs';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function scoreOrientation(metrics,weights){
  const keys=['precision','recall'];
  for(const k of keys)for(const v of [metrics[k],weights[k]])if(!Number.isFinite(v)||v<0||v>1)throw new RangeError('Expected normalized metrics and weights');
  if(Math.abs(weights.precision+weights.recall-1)>1e-9)throw new RangeError('Weights must sum to one');
  return keys.reduce((s,k)=>s+metrics[k]*weights[k],0);
}
export function selectCapability(candidates,weights){
  return candidates.map(c=>({id:c.id,score:scoreOrientation(c.metrics,weights),approved:false})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
}
export async function readRegistry(directory){
  try{return JSON.parse(await readFile(join(directory,'inheritance.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return {schema:1,capabilities:[],evidence:[]};throw e;}
}
export async function recordInheritance(directory,report){
  const measured=measureLineage(report);
  await mkdir(directory,{recursive:true,mode:0o700});
  const lock=join(directory,'inheritance.lock');
  await writeFile(lock,'locked',{flag:'wx',mode:0o600});
  const temp=join(directory,randomUUID()+'.tmp');
  try{
    const registry=await readRegistry(directory);
    // Fixed fixture family: repeat runs do not increase evidence count.
    const fingerprint=hash(['normalization-fixtures-v1',report.objective,report.lineage.map(p=>p.id),report.evidence.exact,report.evidence.folded,report.evidence.combined]);
    if(registry.evidence.some(e=>e.fingerprint===fingerprint))return {duplicate:true,registry};
    for(const p of measured.predecessors){
      if(!registry.capabilities.some(c=>c.id===p.id))registry.capabilities.push({id:p.id,parents:[],talent:p.talent,skills:[p.skill],orientation:p.orientation,approved:false});
    }
    const parents=measured.predecessors.map(p=>p.id);
    const family='context-normalization';
    const version=registry.capabilities.filter(c=>c.family===family).length+1;
    const id=`${family}@${version}`;
    registry.capabilities.push({id,family,version,parents,talent:measured.talent,skills:[...new Set([...measured.predecessors.map(p=>p.skill),measured.skill])],orientation:measured.orientation,formFactor:measured.formFactor,status:measured.status,approved:false});
    registry.evidence.push({fingerprint,experiment:report.id,capability:id,gain:measured.gain,independent:false});
    await writeFile(temp,JSON.stringify(registry,null,2),{flag:'wx',mode:0o600});
    await rename(temp,join(directory,'inheritance.json'));
    return {duplicate:false,registry};
  }finally{await unlink(temp).catch(()=>{});await unlink(lock);}
}
