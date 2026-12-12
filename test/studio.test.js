import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStudio} from '../src/agency/index.js';
const token='a'.repeat(32);
test('Studio serves static UI, protects overview, and reports task execution',async()=>{
 const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})};
 const studio=createStudio({schemaVersion:1},{token,manager,workflowReports:()=>[{id:'workflow-1',status:'completed',secret:'hidden'}]});
 const {port}=await studio.server.listen();const base=`http://127.0.0.1:${port}`;const headers={authorization:'Bearer '+token,'content-type':'application/json'};
 try{const page=await fetch(base);assert.equal(page.status,200);assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(await page.text(),/Agency Studio/);assert.equal((await fetch(base+'/studio.js')).status,200);assert.equal((await fetch(base+'/overview')).status,401);const job=await (await fetch(base+'/tasks',{method:'POST',headers,body:JSON.stringify({agent:'assistant',objective:'private objective'})})).json();for(let i=0;i<100&&studio.queue.get(job.id).status==='running';i++)await new Promise(r=>setTimeout(r,10));const data=await (await fetch(base+'/overview',{headers})).json();assert.equal(data.tasks[0].status,'completed');assert.equal(data.metrics.completed,1);assert.equal(data.agents.length,3);assert.deepEqual(data.workflows,[{id:'workflow-1',status:'completed'}]);assert.ok(!JSON.stringify(data).includes('private objective'));assert.equal((await fetch(base+'/history/'+job.id,{method:'DELETE',headers})).status,200);assert.equal(studio.queue.get(job.id),null);}finally{studio.queue.close();await studio.server.close();}
});

test('Studio applies host policy, exposes only procedure summaries and shuts down once',async t=>{
 const {OrganizationPolicy}=await import('../src/agency/index.js');
 const {mkdtempSync,rmSync}=await import('node:fs');
 const dir=mkdtempSync((await import('node:os')).tmpdir()+'/studio-policy-');
 const policy=new OrganizationPolicy(dir+'/rules.db');
 const studio=createStudio({schemaVersion:1},{token,organizationPolicy:policy,manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>assert.fail()}});
 t.after(async()=>{await studio.close();policy.close();rmSync(dir,{recursive:true});});
 const {protocols,skills,procedures}=studio.services;
 protocols.register({id:'review',instructions:'private notes'});
 skills.register({id:'review',protocol:'review@1'});
 procedures.register({id:'review',stages:[{agent:'assistant',skill:'review@1',maxSteps:1}]});
 policy.deny('agent','assistant',{confirm:true});
 assert.throws(()=>studio.queue.submit('assistant','run'),/denied/i);
 const {port}=await studio.server.listen();
 const url='http://127.0.0.1:'+port+'/overview';
 const data=await (await fetch(url,{headers:{authorization:'Bearer '+token}})).json();
 assert.deepEqual(data.procedures,[{ref:'review@1',stageCount:1}]);
 assert.ok(!JSON.stringify(data).includes('private notes'));
 await Promise.all([studio.close(),studio.close()]);
 await assert.rejects(studio.server.listen(),/closed/);
 await assert.rejects(fetch(url));
});
