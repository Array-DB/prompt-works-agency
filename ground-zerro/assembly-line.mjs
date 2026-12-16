// Batch 41 — deterministic planning; no execution or authorization.
import {proposeWorkforce} from './workforce-proposal.mjs';
import {createHash} from 'node:crypto';
const templates={desktop:[['software-design','Specify application architecture','Architecture and interface contract documented'],['desktop-design','Plan Linux desktop implementation','Desktop integration and packaging criteria documented']],web:[['software-design','Specify application architecture','Architecture and interface contract documented'],['web-design','Plan web implementation','Accessibility and browser compatibility criteria documented']],ai:[['software-design','Specify application architecture','Interfaces and data boundaries documented'],['model-evaluation','Plan model evaluation','Held-out evaluation and metrics specified']],game:[['software-design','Specify game architecture','Engine and interface contract documented'],['game-design','Plan game mechanics','Playable prototype criteria documented']],film:[['storyboarding','Plan storyboard','Scene list and storyboard review criteria documented']],music:[['composition','Plan composition','Arrangement and audio review criteria documented']],research:[['literature-review','Plan literature review','Source selection and evidence criteria documented']],unclassified:[]};
export function planAssemblyLine(project,catalog,options={}){
 const workforce=proposeWorkforce(project,catalog,options);
 const tasks=[];
 function add(id,title,capability,dependsOn,acceptance){
  const specialist=workforce.team.find(p=>p.responsibilities.includes(capability));
  tasks.push({id,title,capability,dependsOn,acceptance:[acceptance],specialistId:specialist?.id??null,status:specialist?'proposed':'unassigned',authorized:false});
 }
 add('scope','Review project scope','project-planning',[],'Human reviewer confirms requirements and constraints');
 const design=[];
 for(const [cap,title,criterion] of templates[workforce.category]){const id=`design-${cap}`;add(id,title,cap,['scope'],criterion);design.push(id);}
 add('verification','Prepare independent verification plan','test-planning',design.length?design:['scope'],'Reviewer confirms measurable tests and independent evidence requirements');
 add('review','Review roadmap and capability gaps','project-planning',['verification'],'Human reviewer records scope, resource and capability decisions');
 const body={schemaVersion:1,projectId:workforce.projectId,revision:workforce.revision,digest:workforce.digest,category:workforce.category,workforce,tasks,blockers:[...workforce.missingCapabilities.map(c=>`Missing declared capability: ${c}`),...(workforce.categoryUnclassified?['Project category requires clarification']:[]),'Independent capability evidence and explicit authorization required'],authorized:false,executionReady:false};
 return {...body,planDigest:createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
