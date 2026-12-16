// Batch 12: reconcile historical requirements with the formal acceptance register.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditMatrix} from './developer-toolkit.mjs';
export function reconcile(baseline, register) {
  const original = auditMatrix(baseline);
  const rows = register.split(/\r?\n/).filter(l=>/^\|\s*\d+\.\d+\s*\|/.test(l)).map(l=>{
    const [id,requirement,status,source,tests,gap,decision]=l.split('|').slice(1,-1).map(s=>s.trim());
    if (!['ACCEPTED','PARTIAL','TESTED','INTEGRATION VERIFIED','EXTERNAL VERIFICATION REQUIRED'].includes(status)||decision!==(status==='ACCEPTED'?'ACCEPTED':'Open')) throw Error(`Invalid decision: ${id}`);
    return {id,requirement,status,source,tests,gap,decision};
  });
  const index=new Map(rows.map(r=>[r.id,r]));
  if(original.length!==131||rows.length!==131||index.size!==131||new Set(original.map(r=>r.id)).size!==131) throw Error('Requirement count or duplicate mismatch');
  const requirements=original.map(r=>{const current=index.get(r.id);if(!current||current.requirement!==r.requirement) throw Error(`Requirement mismatch: ${r.id}`);return {...current,baseline:r.status,freshVerification:false};});
  const counts={};for(const r of requirements) counts[r.status]=(counts[r.status]??0)+1;
  return {counts,accepted:counts.ACCEPTED??0,open:requirements.filter(r=>r.decision==='Open').length,requirements};
}
export async function acceptanceReport(root){
  const paths=['FEATURE-MATRIX.md','docs/ACCEPTANCE-5.29.md'];
  const inputs=await Promise.all(paths.map(p=>readFile(join(root,p),'utf8')));
  return {...reconcile(...inputs),inputs:paths.map((path,i)=>({path,sha256:createHash('sha256').update(inputs[i]).digest('hex')})),scope:'Historical decisions only; no automatic acceptance or fresh feature certification'};
}
