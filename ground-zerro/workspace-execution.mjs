import {mkdir,mkdtemp,writeFile,lstat,realpath,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {engineeringConfig,prepareEngineering,verifyEngineering,engineeringChanges} from './engineering-pipeline.mjs';
import {validatePlan} from './dynamic-workforce.mjs';
export async function executeWorkspace(mission,complete,{root=join(homedir(),'.promptworks-journal-worker','workspaces'),engineering=engineeringConfig(),onPlan}={}){
 await mkdir(root,{recursive:true,mode:0o700});
 const cwd=await mkdtemp(join(await realpath(root),'mission-'));
 const baseline=await prepareEngineering(cwd,engineering);
 if(!engineering.source){await copyFile(new URL('../assets/agent-g0-mission-control.webp',import.meta.url),join(cwd,'agent-g0.webp'));}
 const call=async(role,task,prior=[],writable=false)=>{const text=await complete({role,task,prior,mission:{id:mission.id,digest:mission.digest,authorization:'Explicit workspace engineering approval verified by dispatcher',brief:mission.original.replace(/^> Status: candidate \(execution not authorized\)$/m,'> Historical intake status: superseded by verified engineering approval')},cwd,writable});if(typeof text!=='string'||!text.trim())throw Error('Missing evidence: '+role);return {role,text:text.slice(0,40000)};};
 const plan=await call('Agent G0 / Mission Commander','Recruit 1–8 specialists. Return JSON only: {"tasks":[{"id":"build","role":"Developer","task":"assignment","dependsOn":[]}]}. Engineering is authorized in this isolated workspace. Assign actual implementation and testing specialists, not only researchers. Require source files, tests, documentation and requested release artifacts. Workspace may contain an imported committed project; inspect it and identify unavailable inputs. If the requested deliverable is a WebApp, require an entry point compatible with Agency Studio Application Runtime Manager (promptworks-runtime.json with kind, relative entry and optional healthPath), an HTTP health endpoint, and dynamic loopback binding using HOST and PORT for generic Node/Python adapters. Do not daemonize, hard-code a host port, or install/deploy outside the authorized workspace.');
 const tasks=validatePlan(plan.text),done=new Map();
 await onPlan?.(tasks);
 while(done.size<tasks.length){const t=tasks.find(t=>!done.has(t.id)&&t.dependsOn.every(d=>done.has(d)));done.set(t.id,{...await call(t.role,t.task+'\nBuild and test only inside this mission workspace. Do not deploy or access credentials.',[plan,...t.dependsOn.map(d=>done.get(d))],true),id:t.id});}
 const agents=[plan,...done.values()];
 const checks=[];
 let check=await verifyEngineering(cwd,engineering.command);checks.push(check);
 for(let attempt=0;check.status==='failed'&&attempt<2;attempt++){agents.push(await call('Repair specialist','Repair the failed configured validation within this workspace.',[...agents,{role:'Validation evidence',text:check.output}],true));check=await verifyEngineering(cwd,engineering.command);checks.push(check);}
 const changes=await engineeringChanges(cwd,baseline.baseline);
 const reviewer=await call('Independent reviewer','Inspect actual workspace files and test evidence against acceptance criteria. Report blockers and unverified claims; do not modify files.',[...agents,{role:'Automated validation',text:JSON.stringify(checks)}]);
 return {mode:'workspace-write',workspace:cwd,plan:tasks,agents:[...agents,reviewer],summary:reviewer.text,engineering:{...baseline,changes,checks,validation:check.status}};
}
export async function publishMissionReport(vault,mission,report){
 const root=await realpath(vault),dir=join(root,'PromptWorks Mission Reports');await mkdir(dir,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 if(!(await lstat(dir)).isDirectory()||await realpath(dir)!==dir)throw Error('Unsafe report directory');
 if(!/^[a-f0-9]{32}$/.test(mission.id)||! /^[a-f0-9]{64}$/.test(mission.digest))throw Error('Invalid mission identity');
 const path=join(dir,`${mission.id}-${mission.digest}${mission.attempt>1?'-attempt-'+mission.attempt:''}.md`);
 await writeFile(path,`# Mission report\n\nMode: ${report.mode}\n\nWorkspace: ${report.workspace||'none'}\n\n## Engineering validation\n${report.engineering?JSON.stringify(report.engineering,null,2):'Not applicable'}\n\n## Review\n${report.summary}\n\n${report.agents.map(a=>`## ${a.role}\n${a.text}`).join('\n\n')}`,{flag:'wx',mode:0o600});return path;
}
