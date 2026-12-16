// Bounded dependency graph; model output never grants permissions.
export function validatePlan(raw){
 const p=JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'));
 if(!Array.isArray(p.tasks)||p.tasks.length<1||p.tasks.length>8)throw Error('Expected 1–8 specialist tasks');
 const ids=new Set();for(const t of p.tasks){if(!t||typeof t.id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(t.id)||ids.has(t.id)||typeof t.role!=='string'||!t.role.trim()||t.role.length>100||typeof t.task!=='string'||!t.task.trim()||t.task.length>4000||!Array.isArray(t.dependsOn)||new Set(t.dependsOn).size!==t.dependsOn.length)throw Error('Invalid specialist task');ids.add(t.id);}
 const done=new Set();while(done.size<ids.size){const ready=p.tasks.filter(t=>!done.has(t.id)&&t.dependsOn.every(d=>done.has(d)));if(!ready.length)throw Error('Cyclic or missing dependency');ready.forEach(t=>done.add(t.id));}return p.tasks.map(({id,role,task,dependsOn})=>({id,role,task,dependsOn}));
}
export async function dynamicWorkforce(mission,complete){
 const call=async(role,task,prior)=>{const text=await complete({role,task,prior,mission:mission.original});if(typeof text!=='string'||!text.trim())throw Error(role+' returned no evidence');return {role,text:text.slice(0,40000)};};
 const plan=await call('Agent G0 / Mission Commander','Analyze capability gaps and recruit only necessary specialists. Return JSON only: {"tasks":[{"id":"research","role":"Research specialist","task":"specific assignment","dependsOn":[]}]}. Use 1–8 tasks, unique lowercase IDs, explicit dependencies. All tasks read-only; identify unavailable capabilities, never assume permissions.',[]);
 const tasks=validatePlan(plan.text),results=new Map();
 while(results.size<tasks.length){const ready=tasks.filter(t=>!results.has(t.id)&&t.dependsOn.every(d=>results.has(d))).slice(0,2);const batch=await Promise.allSettled(ready.map(async t=>({...await call(t.role,t.task+'\nRead-only: produce evidence or proposed deliverables, never claim modifications.',[plan,...t.dependsOn.map(d=>results.get(d))]),id:t.id,dependsOn:t.dependsOn})));for(let i=0;i<batch.length;i++){if(batch[i].status==='fulfilled')results.set(ready[i].id,batch[i].value);}const failure=batch.find(r=>r.status==='rejected');if(failure)throw Error('Specialist failed: '+failure.reason?.message);}
 const agents=[plan,...tasks.map(t=>results.get(t.id))];const reviewer=await call('Independent reviewer','Evaluate all reports against original acceptance criteria. Distinguish evidence, proposed work and blockers. Never claim unverified success.',agents);return {mode:'read-only',plan:tasks,agents:[...agents,reviewer],summary:reviewer.text};
}
