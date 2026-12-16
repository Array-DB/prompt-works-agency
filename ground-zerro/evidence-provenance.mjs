// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Offline evidence commitments; attribution is not proof of independence.
import {createHash} from 'node:crypto';
import {discoverTalent} from './talent-discovery.mjs';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function evidenceCommitment({source,author,rows}) {
  if (![source,author].every(x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=128)) throw new TypeError('Invalid attribution');
  if (!Array.isArray(rows)||rows.length<4||rows.length>10000) throw new RangeError('Invalid evidence size');
  const cases=rows.map(r=>{
    if (!r||typeof r.a!=='string'||typeof r.b!=='string'||r.a.length>4096||r.b.length>4096||!['strict','loose'].includes(r.context)||typeof r.expected!=='boolean') throw new TypeError('Invalid case');
    return {a:r.a,b:r.b,context:r.context,expected:r.expected};
  });
  return {source,author,digest:hash([source,author,cases]),rows:cases};
}
export function evaluateEvidence({tools,development,validation,minGain=.05}) {
  const d=evidenceCommitment(development),v=evidenceCommitment(validation);
  if(d.digest!==development.digest||v.digest!==validation.digest) throw new Error('Evidence commitment mismatch');
  if(d.source===v.source||d.author===v.author) throw new Error('Separate declared sources and authors required');
  const report=discoverTalent({tools,development:d.rows,validation:v.rows,minGain});
  const metadata=({rows,...rest})=>({...rest,count:rows.length});
  return {...report,provenance:{development:metadata(d),validation:metadata(v),verifiedCommitments:true,independenceVerified:false},approved:false,independent:false,reviewRequired:true};
}
