// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local, in-memory composition graph. Review is explicit, not authentication.
import {createHash} from 'node:crypto';
import {discoverTalent} from './talent-discovery.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const caseKey=r=>hash([[r.a,r.b].map(s=>s.normalize('NFC').trim().toLowerCase()).sort(),r.context]);
export function createCompositionGraph({roots,maxDepth=4,maxNodes=128}={}){
  if(!Number.isInteger(maxDepth)||maxDepth<1||maxDepth>8||!Number.isInteger(maxNodes)||maxNodes<2||maxNodes>1024||!Array.isArray(roots)||roots.length<2||roots.length>maxNodes)throw new Error('Invalid graph limits');
  const nodes=new Map(), used=new Set();
  for(const r of roots){
    if(typeof r.id!=='string'||!r.id||nodes.has(r.id)||typeof r.predict!=='function')throw new Error('Invalid root');
    nodes.set(r.id,{id:r.id,depth:0,parents:[],status:'root',predict:r.predict});
  }
  const get=id=>{const n=nodes.get(id);if(!n)throw new Error('Unknown capability');return n;};
  const describe=n=>structuredClone(Object.fromEntries(Object.entries(n).filter(([k])=>k!=='predict')));
  function experiment({parents,development,validation,minGain=.05}){
    if(!Array.isArray(parents)||parents.length!==2||parents[0]===parents[1])throw new Error('Two distinct parents required');
    const [a,b]=parents.map(get);
    if([a,b].some(n=>!['root','reviewed'].includes(n.status)))throw new Error('Parent requires review');
    const depth=1+Math.max(a.depth,b.depth);
    if(depth>maxDepth||nodes.size>=maxNodes)throw new Error('Graph limit reached');
    if(!Array.isArray(development)||!Array.isArray(validation)||development.length>10000||validation.length>10000)throw new Error('Invalid datasets');
    const keys=[...development,...validation].map(caseKey);
    if(keys.some(k=>used.has(k)))throw new Error('Previously used case');
    const report=discoverTalent({tools:[a,b],development,validation,minGain});
    for(const k of keys)used.add(k);
    if(report.status!=='candidate')return {report,status:'rejected'};
    const id='composition@'+hash([parents,report.rule,keys,development,validation]).slice(0,32);
    const predict=(x,y,c)=>{
      if(report.rule==='strict-first')return (c==='strict'?a:b).predict(x,y,c);
      if(report.rule==='loose-first')return (c==='loose'?a:b).predict(x,y,c);
      const p=a.predict(x,y,c),q=b.predict(x,y,c);
      if(typeof p!=='boolean'||typeof q!=='boolean')throw new Error('Invalid prediction');
      return report.rule==='intersection'?p&&q:p||q;
    };
    const n={id,parents:[...parents],depth,status:'candidate',report,predict};
    nodes.set(id,n);return describe(n);
  }
  function review(id,{reviewer,reason}={}){
    const n=get(id);if(n.status!=='candidate'||typeof reviewer!=='string'||!reviewer.trim()||typeof reason!=='string'||!reason.trim())throw new Error('Explicit candidate review required');
    n.status='reviewed';n.review={reviewer,reason};return describe(n);
  }
  function predict(id,a,b,context){
    const n=get(id);if(!['root','reviewed'].includes(n.status))throw new Error('Parent requires review');
    const result=n.predict(a,b,context);if(typeof result!=='boolean')throw new Error('Invalid prediction');return result;
  }
  return Object.freeze({experiment,review,predict,list:()=>[...nodes.values()].map(describe)});
}
