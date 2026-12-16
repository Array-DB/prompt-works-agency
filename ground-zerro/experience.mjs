// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Single-writer local journal. Replay recomputes experiments; no automatic promotion.
import {writeFile,rename,mkdir,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {createCompositionGraph} from './recursive-composition.mjs';
import {adaptiveMatrix} from './adaptive-matrix.mjs';
import {boundedRead,checkDirectories} from './bounded-storage.mjs';
import {evaluateHistory} from './evaluation.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export async function openExperience({directory,roots,maxDepth=4,maxNodes=128}={}){
  if(!directory||!Array.isArray(roots)||roots.some(r=>typeof r.version!=='string'||!r.version))throw new Error('Versioned roots and directory required');
  await mkdir(directory,{recursive:true});
  await checkDirectories(directory);
  const path=join(directory,'experience.json'), lock=path+'.lock';
  const config={roots:roots.map(r=>[r.id,r.version,hash(String(r.predict))]),maxDepth,maxNodes};
  const graph=()=>createCompositionGraph({roots,maxDepth,maxNodes});
  let busy=false,closed=false;
  let events=[], current=graph();
  const handle=await open(lock,'wx');
  function replay(list){const g=graph();for(const e of list){if(e.kind==='experiment'){if(hash(g.experiment(e.args))!==e.resultHash)throw new Error('Experiment replay mismatch');}else if(e.kind==='review'){if(hash(g.review(e.id,e.args))!==e.resultHash)throw new Error('Review replay mismatch');}else if(!['execution','outcome'].includes(e.kind))throw new Error('Unknown event');}return g;}
  try{let raw;try{raw=await boundedRead(path,16*1024*1024);}catch(e){if(e.code!=='ENOENT')throw e;}if(raw!==undefined){const doc=JSON.parse(raw);if(doc.schema!==1||hash(doc.config)!==hash(config)||!Array.isArray(doc.events)||doc.events.length>1000||hash(doc.events)!==doc.digest)throw new Error('Journal integrity or configuration mismatch');evaluateHistory(doc.events);events=doc.events;current=replay(events);}}
  catch(e){await handle.close();await unlink(lock);throw e;}
  async function commit(make){if(closed||busy)throw new Error('Journal closed or busy');busy=true;let tmp;try{if(events.length>=1000)throw new Error('Journal capacity');const g=replay(events);const {event,result}=await make(g);const next=[...events,event];const data=JSON.stringify({schema:1,config,events:next,digest:hash(next)});if(Buffer.byteLength(data)>16*1024*1024)throw new Error('Journal size limit');tmp=path+'.'+randomUUID();await writeFile(tmp,data,{flag:'wx',mode:0o600});await rename(tmp,path);events=next;current=g;return structuredClone(result);}finally{if(tmp)await unlink(tmp).catch(()=>{});busy=false;}}
  return Object.freeze({
    experiment:args=>commit(g=>{args=structuredClone(args);const result=g.experiment(args);return {event:{kind:'experiment',args,resultHash:hash(result)},result};}),
    review:(id,args)=>commit(g=>{args=structuredClone(args);const result=g.review(id,args);return {event:{kind:'review',id,args,resultHash:hash(result)},result};}),
    execute:args=>commit(async g=>{const report=await adaptiveMatrix({...args,graph:g});if(report.status!=='completed')throw new Error('Execution incomplete');const value=report.turns[0].nodes[1].value;const result={id:randomUUID(),capability:value.capability,prediction:value.prediction,at:new Date().toISOString()};return {event:{kind:'execution',...result},result};}),
    outcome:(id,expected,reviewer)=>commit(()=>{if(typeof expected!=='boolean'||typeof reviewer!=='string'||!reviewer.trim())throw new Error('Explicit outcome required');const run=events.find(e=>e.kind==='execution'&&e.id===id);if(!run||events.some(e=>e.kind==='outcome'&&e.id===id))throw new Error('Unknown or already labeled execution');const result={kind:'outcome',id,capability:run.capability,correct:run.prediction===expected,expected,reviewer};return {event:result,result};}),
    list:()=>current.list(),history:()=>structuredClone(events),
    summarize:()=>{const stats=new Map();for(const e of events.filter(e=>e.kind==='outcome')){const s=stats.get(e.capability)||{capability:e.capability,total:0,correct:0};s.total++;s.correct+=Number(e.correct);stats.set(e.capability,s);}return [...stats.values()].map(s=>({...s,accuracy:s.correct/s.total,approved:false}));},
    close:async()=>{if(busy)throw new Error('Journal busy');if(!closed){closed=true;await handle.close();await unlink(lock);}}
  });
}
