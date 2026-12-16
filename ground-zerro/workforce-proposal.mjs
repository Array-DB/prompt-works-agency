// Batch 40: bounded, deterministic planning only. Never dispatches agents.
import {interpretProject} from './project-registry.mjs';
import {createHash} from 'node:crypto';
const categoryCapabilities = Object.freeze({desktop:['software-design','desktop-design'],web:['software-design','web-design'],ai:['model-evaluation','software-design'],game:['game-design','software-design'],film:['storyboarding'],music:['composition'],research:['literature-review'],unclassified:[]});
export function proposeWorkforce(project,catalog,{maxAgents=8}={}) {
 if(!Number.isInteger(maxAgents)||maxAgents<1||maxAgents>8)throw Error('Invalid team limit');
 const revision=project?.revisions?.at(-1);
 if(!revision||typeof revision.original!=='string'||typeof revision.title!=='string'||revision.original.length>1048576||project.authorized!==false||revision.authorized!==false||!Number.isInteger(revision.number)||createHash('sha256').update(revision.original).digest('hex')!==revision.digest)throw Error('Invalid project revision');
 const interpretation=interpretProject(revision);
 const required=['project-planning','test-planning',...categoryCapabilities[interpretation.category]];
 const profiles=catalog.list().filter(p=>p.status==='declared'&&p.authorized===false&&p.dependencies.length===0).sort((a,b)=>a.id.localeCompare(b.id));
 // Exact bounded set cover over the small inferred capability vocabulary.
 // Separate planning and verification roles; no executable authority.
 const full=(1<<required.length)-1;
 let states=new Map([[0,[]]]);
 for(const p of profiles){
  const mask=required.reduce((m,c,i)=>m|(p.capabilities.includes(c)&& (c!=='test-planning'||p.division==='verification')&&(c==='test-planning'||p.division!=='verification')?1<<i:0),0);
  if(!mask)continue;
  const next=new Map(states);
  for(const [covered,team] of states){if(team.length>=maxAgents)continue;const combined=covered|mask;const candidate=[...team,p];if(!next.has(combined)||next.get(combined).length>candidate.length)next.set(combined,candidate);}
  states=next;
 }
 const count=m=>required.filter((_,i)=>m&(1<<i)).length;
 const [covered,team]=[...states].sort((a,b)=>count(b[0])-count(a[0])||a[1].length-b[1].length||a[0]-b[0])[0];
 return {projectId:project.id,revision:revision.number,digest:revision.digest,category:interpretation.category,requiredCapabilities:required,team:team.map(p=>({id:p.id,version:p.version,division:p.division,status:'declared',responsibilities:required.filter(c=>p.capabilities.includes(c)&&(c==='test-planning'?p.division==='verification':p.division!=='verification')),authorized:false})),missingCapabilities:required.filter((_,i)=>!(covered&(1<<i))),unverifiedCapabilities:[...required],scopeNeedsReview:true,categoryUnclassified:interpretation.category==='unclassified',declaredCoverageComplete:covered===full,authorized:false,executionReady:false};
}
