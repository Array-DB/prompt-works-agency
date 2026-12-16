// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Bounded offline evaluation of caller-supplied boolean classifiers.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function validate(rows){
  if(!Array.isArray(rows)||rows.length<4||rows.length>10000)throw new RangeError('Expected 4–10000 cases per split');
  const keys=new Set();
  for(const r of rows){
    if(!r||typeof r.a!=='string'||typeof r.b!=='string'||r.a.length>4096||r.b.length>4096||!['strict','loose'].includes(r.context)||typeof r.expected!=='boolean')throw new TypeError('Invalid case');
    const key=hash([...[r.a,r.b].map(s=>s.normalize('NFC').trim().toLowerCase()).sort(),r.context]);
    if(keys.has(key))throw new Error('Duplicate case'); keys.add(key);
  }
  if(!rows.some(r=>r.expected)||!rows.some(r=>!r.expected))throw new Error('Both labels required');
  return keys;
}
function metrics(rows,predict){
  const counts={tp:0,tn:0,fp:0,fn:0};
  for(const {a,b,context,expected} of rows){const p=predict(a,b,context);if(typeof p!=='boolean')throw new TypeError('Classifier must return boolean');counts[p?(expected?'tp':'fp'):(expected?'fn':'tn')]++;}
  const {tp,tn,fp,fn}=counts;
  return {...counts,total:rows.length,accuracy:(tp+tn)/rows.length,precision:tp+fp?tp/(tp+fp):0,recall:tp/(tp+fn)};
}
export function discoverTalent({tools,development,validation,minGain=0.05}){
  if(!Array.isArray(tools)||tools.length!==2||tools.some(t=>!t||typeof t.id!=='string'||!t.id||typeof t.predict!=='function')||tools[0].id===tools[1].id)throw new TypeError('Two distinct classifiers required');
  if(!Number.isFinite(minGain)||minGain<=0||minGain>1)throw new RangeError('Invalid minimum gain');
  const d=validate(development),v=validate(validation);if([...v].some(k=>d.has(k)))throw new Error('Split overlap');
  const [a,b]=tools;
  const rules=[{id:'strict-first',predict:(x,y,c)=>(c==='strict'?a:b).predict(x,y,c)},{id:'loose-first',predict:(x,y,c)=>(c==='loose'?a:b).predict(x,y,c)},{id:'intersection',predict:(x,y,c)=>{const p=a.predict(x,y,c),q=b.predict(x,y,c);if(typeof p!=='boolean'||typeof q!=='boolean')throw new TypeError('Classifier must return boolean');return p&&q;}},{id:'union',predict:(x,y,c)=>{const p=a.predict(x,y,c),q=b.predict(x,y,c);if(typeof p!=='boolean'||typeof q!=='boolean')throw new TypeError('Classifier must return boolean');return p||q;}}];
  // Select using development only; never choose a rule using validation scores.
  const ranked=rules.map(r=>({rule:r,metrics:metrics(development,r.predict)})).sort((x,y)=>y.metrics.accuracy-x.metrics.accuracy||x.rule.id.localeCompare(y.rule.id));
  const selected=ranked[0];
  const baselines=tools.map(t=>({id:t.id,development:metrics(development,t.predict),validation:metrics(validation,t.predict)}));
  const heldOut=metrics(validation,selected.rule.predict);
  const gain=heldOut.accuracy-Math.max(...baselines.map(t=>t.validation.accuracy));
  return {schema:1,parents:tools.map(t=>t.id),rule:selected.rule.id,development:selected.metrics,validation:heldOut,baselines,gain,minGain,status:gain>=minGain?'candidate':'rejected',approved:false,independent:false,validationFingerprint:hash([...v].sort()),limitations:'Disjoint caller-supplied cases; provenance, semantic overlap and classifier purity are not independently verified.'};
}
