// Batch 43: review-only assessment; no executable hooks or promotion.
import {createHash} from 'node:crypto';
import {proposeWorkforce} from './workforce-proposal.mjs';
import {createAgentCatalog} from './agent-registry.mjs';
export function assessCapabilityGaps(project, profiles, options={}) {
 const catalog=createAgentCatalog(profiles);
 const workforce=proposeWorkforce(project,catalog,options);
 const gaps=workforce.requiredCapabilities.map(capability=>({
  capability,
  status:workforce.missingCapabilities.includes(capability)?'missing':'declared-unverified',
  assigned:workforce.team.filter(p=>p.responsibilities.includes(capability)).map(p=>p.id),
  reviewRequired:true,
  evidenceRequired:['reviewed scope','representative work sample','independent assessment'],
  verified:false
 }));
 const report={schema:1,projectId:workforce.projectId,revision:workforce.revision,revisionDigest:workforce.digest,category:workforce.category,gaps,scopeNeedsReview:true,authorized:false,executionReady:false,automaticPromotion:false};
 return {...report,digest:createHash('sha256').update(JSON.stringify(report)).digest('hex')};
}
