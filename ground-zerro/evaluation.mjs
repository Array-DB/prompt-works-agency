// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Descriptive outcome statistics; no automatic promotion or independent validation claim.
export function evaluateHistory(events,{minCases=4}={}) {
  if(!Array.isArray(events)||events.length>1000||!Number.isInteger(minCases)||minCases<4||minCases>1000)throw new Error('Invalid evaluation limits');
  const runs=new Map(), labeled=new Set(), groups=new Map();
  const blank=()=>({tp:0,tn:0,fp:0,fn:0});
  const overall=blank();
  for(const e of events){
    if(e.kind==='execution'){
      if(typeof e.id!=='string'||!e.id||runs.has(e.id)||typeof e.capability!=='string'||!e.capability||typeof e.prediction!=='boolean')throw new Error('Invalid execution evidence');
      runs.set(e.id,e);
    }else if(e.kind==='outcome'){
      const r=runs.get(e.id);
      if(!r||labeled.has(e.id)||e.capability!==r.capability||typeof e.expected!=='boolean'||e.correct!==(r.prediction===e.expected)||typeof e.reviewer!=='string'||!e.reviewer.trim())throw new Error('Invalid outcome evidence');
      labeled.add(e.id);
      const key=e.expected?(r.prediction?'tp':'fn'):(r.prediction?'fp':'tn');
      if(!groups.has(r.capability))groups.set(r.capability,blank());
      groups.get(r.capability)[key]++;overall[key]++;
    }else if(!['experiment','review'].includes(e.kind))throw new Error('Unknown evidence event');
  }
  const summarize=s=>{const {tp,tn,fp,fn}=s,total=tp+tn+fp+fn;const precision=tp+fp?tp/(tp+fp):null,recall=tp+fn?tp/(tp+fn):null;return {...s,total,accuracy:total?(tp+tn)/total:null,precision,recall,eligible:total>=minCases&&tp+fn>0&&tn+fp>0&&precision!==null&&recall!==null};};
  return {overall:summarize(overall),capabilities:[...groups].map(([capability,s])=>({capability,...summarize(s)})),unlabeled:runs.size-labeled.size,minCases,independent:false,approved:false};
}
