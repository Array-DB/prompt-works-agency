// Opt-in local planning inspection. Never dispatches or synchronizes.
import {openProjectRegistry} from './project-registry.mjs';
import {openProjectContinuity} from './project-continuity.mjs';
import {defaultAgentProfiles,createAgentCatalog} from './agent-registry.mjs';
import {planAssemblyLine} from './assembly-line.mjs';
import {assessCapabilityGaps} from './capability-assessment.mjs';
export async function journalsReport(config){
 if(!config?.registry)return {status:'not-configured',projects:[],authorized:false};
 let registry,continuity;
 try{
  registry=await openProjectRegistry(config.registry);
  if(config.continuity)continuity=await openProjectContinuity(config.continuity);
  const rows=continuity?.list()??[],profiles=defaultAgentProfiles(),catalog=createAgentCatalog(profiles);
  const projects=registry.list().map(p=>{
   const plan=planAssemblyLine(p,catalog),row=rows.find(r=>r.plan.projectId===p.id),current=row?.plan.planDigest===plan.planDigest;
   return {id:p.id,title:p.revisions.at(-1).title.slice(0,256),revision:plan.revision,category:plan.category,history:p.revisions.map(r=>({number:r.number,digest:r.digest})),workforce:plan.workforce,tasks:plan.tasks,blockers:plan.blockers,gaps:assessCapabilityGaps(p,profiles).gaps,continuityStatus:current?'current':row?'stale':'missing',progress:current?{state:row.state,notBefore:row.notBefore,checkpoints:row.checkpoints.map(({taskId,at})=>({taskId,at}))}:null,authorized:false};
  });
  return {status:'loaded',projects,authorized:false};
 }catch{return {status:'unavailable',projects:[],authorized:false};}
 finally{try{await continuity?.close();}finally{await registry?.close();}}
}
