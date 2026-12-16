// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {rotorCube} from './cube.mjs';
const copy=v=>{const s=JSON.stringify(v);if(!s||s.length>1e6)throw new TypeError('Invalid or oversized JSON');return JSON.parse(s);};
export const edgeKinds=Object.freeze(['execution','inheritance','opposition','feedback']);
// Trusted host handlers only. Feedback is delayed by exactly one turn.
export async function executeMatrix({nodes,edges,input,turns=1,signal}){
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>64||!Array.isArray(edges)||edges.length>512||!Number.isInteger(turns)||turns<1||turns>20)throw new TypeError('Invalid matrix limits');
 const map=new Map();for(const n of nodes){if(typeof n.id!=='string'||!n.id||map.has(n.id)||typeof n.run!=='function'||typeof n.validate!=='function')throw new TypeError('Invalid node');map.set(n.id,n);}
 const seen=new Set();for(const e of edges){const key=JSON.stringify([e.from,e.to,e.kind]);if(!map.has(e.from)||!map.has(e.to)||!edgeKinds.includes(e.kind)||seen.has(key))throw new TypeError('Invalid edge');seen.add(key);}
 const order=[],pending=new Set(map.keys());while(pending.size){const ready=[...pending].filter(id=>!edges.some(e=>e.kind!=='feedback'&&e.to===id&&pending.has(e.from)));if(!ready.length)throw new Error('Immediate cycle; use feedback edge');for(const id of ready){order.push(id);pending.delete(id);}}
 const report={id:randomUUID(),schema:1,status:'running',automaticPromotion:false,nodes:nodes.map(n=>({id:n.id,formFactor:n.formFactor??'tool',lineage:copy(n.lineage??[])})),edges:copy(edges),turns:[]};let previous=new Map();
 try{for(let turn=0;turn<turns;turn++){const current=new Map();const record={turn:turn+1,nodes:[]};report.turns.push(record);for(const id of order){signal?.throwIfAborted();const n=map.get(id);const incoming=edges.filter(e=>e.to===id).flatMap(e=>{const source=e.kind==='feedback'?previous:current;return source.has(e.from)?[{from:e.from,kind:e.kind,value:copy(source.get(e.from))}]:[];});const start=performance.now();const value=copy(await n.run({input:copy(input),incoming,turn,signal}));signal?.throwIfAborted();const accepted=await n.validate(copy(value));signal?.throwIfAborted();record.nodes.push({id,value,accepted:accepted===true,elapsedMs:performance.now()-start});if(accepted!==true){report.status='rejected';return report;}current.set(id,value);}previous=current;}report.status='completed';}catch(e){report.status=signal?.aborted?'stopped':'failed';report.error=String(e.message??e);}return report;
}
export async function rotorMatrix(report,{signal,cube}={}){return executeMatrix({input:report,signal,nodes:[{id:'cube',formFactor:'construct-cube',run:({input})=>cube??rotorCube(input,{signal}),validate:v=>v.status==='completed'},{id:'evaluation',formFactor:'tool',run:({incoming})=>({cubeId:incoming[0].value.id,accepted:incoming[0].value.status==='completed',approved:false}),validate:v=>v.accepted===true&&v.approved===false}],edges:[{from:'cube',to:'evaluation',kind:'execution'}]});}
export async function saveMatrix(directory,report){await mkdir(directory,{recursive:true});const tmp=join(directory,`matrix-${randomUUID()}.tmp`);await writeFile(tmp,JSON.stringify(report,null,2),{flag:'wx',mode:0o600});await rename(tmp,join(directory,'matrix.json'));}
export async function readMatrix(directory='./ground-zerro-data'){try{return JSON.parse(await readFile(join(directory,'matrix.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
