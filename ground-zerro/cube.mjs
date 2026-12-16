// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Executable nine-cell contract. Only host-registered handlers may run.
import {randomUUID} from 'node:crypto';
import {mkdir,writeFile,rename,readFile} from 'node:fs/promises';
import {join} from 'node:path';
export const lanes=Object.freeze(['tools','agents','pipelines']);
export const cells=Object.freeze(['input','process','output'].flatMap(stage=>lanes.map(lane=>`${stage}/${lane}`)));
function snapshot(value){const text=JSON.stringify(value);if(text===undefined||text.length>1000000)throw new TypeError('Expected bounded JSON value');return JSON.parse(text);}
export async function executeCube({objective,inputs,handlers,signal}){
 if(typeof objective!=='string'||!objective.trim()||objective.length>16000)throw new TypeError('Invalid objective');
 const plan=lanes.map(lane=>{const h=handlers?.[lane];if(!h||typeof h.process!=='function'||typeof h.validate!=='function'||!Object.hasOwn(inputs??{},lane))throw new TypeError(`Missing contract: ${lane}`);return {lane,process:h.process,validate:h.validate,input:snapshot(inputs[lane])};});
 const report={schema:1,id:randomUUID(),objective,at:new Date().toISOString(),status:'running',cells:{},automaticPromotion:false};
 const check=()=>signal?.throwIfAborted();
 try{
 for(const p of plan){check();report.cells[`input/${p.lane}`]={status:'accepted',value:p.input};}
 for(const p of plan){check();const started=performance.now();const value=snapshot(await p.process(snapshot(p.input),{objective,signal}));check();report.cells[`process/${p.lane}`]={status:'completed',value,elapsedMs:performance.now()-started};}
 for(const p of plan){check();const value=report.cells[`process/${p.lane}`].value;const accepted=await p.validate(snapshot(value));check();report.cells[`output/${p.lane}`]={status:accepted===true?'accepted':'rejected',value};}
 report.status=lanes.every(l=>report.cells[`output/${l}`].status==='accepted')?'completed':'rejected';
 }catch(e){report.status=signal?.aborted?'stopped':'failed';report.error=String(e?.message??e);}
 return report;
}
export async function saveCube(directory,report){await mkdir(directory,{recursive:true,mode:0o700});const tmp=join(directory,`cube-${randomUUID()}.tmp`);await writeFile(tmp,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});await rename(tmp,join(directory,'cube.json'));}
export async function readCube(directory='./ground-zerro-data'){try{return JSON.parse(await readFile(join(directory,'cube.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
// Adapter for the existing deterministic Rotor experiment, not an LLM agent call.
export async function rotorCube(report,{signal}={}){return executeCube({objective:report.objective,signal,inputs:{tools:{lineage:report.lineage,evidence:report.evidence},agents:report.candidate,pipelines:report.turns},handlers:{tools:{process:v=>({...v,gain:v.evidence.combined.passed-Math.max(v.evidence.exact.passed,v.evidence.folded.passed)}),validate:v=>Number.isFinite(v.gain)},agents:{process:v=>({...v,approved:false}),validate:v=>v.approved===false},pipelines:{process:v=>({turns:v,count:v.length}),validate:v=>v.count>0}}});}
