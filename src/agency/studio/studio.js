
function studioConfirm(message){return new Promise(resolve=>{const dialog=document.createElement('dialog');dialog.className='studio-confirm';const heading=document.createElement('h2');heading.textContent='Agent G0 · Confirm action';const icon=mcIcon('shield-check');heading.prepend(icon);const body=document.createElement('p');body.textContent=message;const actions=document.createElement('div');actions.className='studio-confirm-actions';const cancel=document.createElement('button');cancel.textContent='Cancel';const approve=document.createElement('button');approve.textContent='Confirm';approve.className='studio-confirm-primary';actions.append(cancel,approve);dialog.append(heading,body,actions);document.body.append(dialog);cancel.onclick=()=>dialog.close('cancel');approve.onclick=()=>dialog.close('approve');dialog.addEventListener('close',()=>{const result=dialog.returnValue==='approve';dialog.remove();resolve(result);},{once:true});dialog.showModal();cancel.focus();});}
function mcIcon(name){const img=document.createElement('img');img.src='/icons/'+name+'.svg';img.alt='';img.className='mcIcon';return img;}
function missionProgress(job){
 const box=document.createElement('div');box.className='mcProgress';box.dataset.state=job.status;
 const events=job.events||[],roles=new Map();for(const e of events){if(e.role!=='Independent validation'&&['running','completed','failed'].includes(e.state))roles.set(e.role,e.state);}
 const plan=job.report?.plan,total=Array.isArray(plan)?plan.length+2:(events.find(e=>e.state==='plan')?.total||null),completed=[...roles.values()].filter(x=>x==='completed').length,active=[...roles].filter(([,v])=>v==='running').map(([r])=>r),validation=job.report?.engineering?.validation;
 const label=document.createElement('p');label.className='mcCurrent';label.append(mcIcon(job.status==='blocked'?'shield-check':job.status==='running'?'activity':'clipboard-check'),document.createTextNode(job.status==='running'?(job.validationOnly?'Running independent validation':active.length?'Working · '+active.join(', '):'Preparing next stage'):job.status==='blocked'?(validation==='not-configured'?'Validation required':'Mission needs attention'):job.status==='report-ready'?'Report available':job.status));box.append(label);
 const bar=document.createElement('progress');bar.max=100;bar.setAttribute('aria-label','Estimated specialist progress only');const estimate=total?Math.min(100,Math.round(completed/total*100)):null;if(estimate!==null)bar.value=estimate;else if(job.status!=='running')bar.value=0;box.append(bar);
 const caption=document.createElement('small');caption.textContent=estimate===null?completed+' specialists completed · total unknown':completed+' / '+Math.max(total,completed)+' specialists completed · '+estimate+'% estimated';box.append(caption);
 if(job.workspaceAuthorized||validation){const gate=document.createElement('div');gate.className='mcGate';gate.dataset.validation=validation||'pending';gate.append(mcIcon('shield-check'),document.createTextNode(validation==='passed'?'Independent validation passed':validation==='not-configured'?'Independent validation not configured — release not accepted':validation==='failed'?'Independent validation failed — release not accepted':'Independent validation '+(validation||'pending')));box.append(gate);}
 const group=document.createElement('details');group.className='mcTeam';group.dataset.key=job.id+job.digest+'team';const summary=document.createElement('summary');summary.textContent='Specialist team · '+roles.size;group.append(summary);for(const [role,status] of roles){const row=document.createElement('div');row.className='mcRole';row.append(mcIcon(status==='completed'?'clipboard-check':status==='failed'?'shield-check':/develop|engineer/i.test(role)?'code':'brain-circuit'));const text=document.createElement('span');text.textContent=role+' · '+status;row.append(text);group.append(row);}if(roles.size)box.append(group);return box;
}
function mcCopyButton(value,label){const button=document.createElement('button');button.type='button';button.className='mcCopy';button.title=label;button.setAttribute('aria-label',label);button.append(mcIcon('copy'));button.onclick=async()=>{try{await navigator.clipboard.writeText(value);$('mcStatus').textContent=label+' — copied.';}catch(e){$('mcStatus').textContent='Copy failed: '+e.message;}};return button;}

let missionDraft=null;
let g0VoiceEnabled=false,g0Audio=null,g0AudioUrl=null,g0VoiceAbort=null,g0Recorder=null,g0Stream=null,g0VoiceEpoch=0,g0RecordTimer=null;
const $=id=>document.getElementById(id);
let generation=0;
let g0History=[],g0Epoch=0,g0Controller;
async function request(path,method='GET',body){const session=generation;const r=await fetch(path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{authorization:'Bearer '+$('token').value,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(session!==generation)throw Error("Disconnected");if(!r.ok)throw Error('Request failed: '+r.status);const data=await r.json();if(session!==generation)throw Error("Disconnected");return data;}
function show(id,value){$(id).textContent=JSON.stringify(value,null,2);}
function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>safe(fn);return b;}
async function refresh(){const data=await request('/overview');$('library').hidden=!data.knowledgeAccess;renderSchedules(data);const selected=$('agent').value;$('agent').replaceChildren(...data.agents.map(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.id+' · '+a.state;o.disabled=['suspended','retired'].includes(a.state);return o;}));if(data.agents.some(a=>a.id===selected))$('agent').value=selected;$('tasks').replaceChildren(...data.tasks.map(t=>{const row=document.createElement('div');row.textContent=t.agent+' · '+t.status+' · '+t.id;row.append(action('View',async()=>show('result',await request('/tasks/'+t.id))));if(['queued','running'].includes(t.status))row.append(action('Cancel',async()=>{await request('/tasks/'+t.id,'DELETE');await refresh();}));else row.append(action('Remove',async()=>{await request('/history/'+t.id,'DELETE');await refresh();}));return row;}));for(const key of ['neuralMatrix','constructCube','rotorRuntime','rotor','schedule','workflows','metrics','diagnostics','providers','providerMetrics','tools','procedures','memory','knowledge'])show(key,data[key]);renderJournals(data.journals);renderDevelopment(data.g0Reports);renderOperations(data.operations);renderDashboard(data.operations);loadMatrixDraft(data.neuralMatrix);loadNetwork(data.neuralMatrix);loadClusters(data.neuralMatrix);loadArchitecture(data.constructCube,data.rotorRuntime);renderArchitectureWorkspace();$('status').textContent='Connected';$('sessionLabel').textContent='Connected ·';$('sessionAction').textContent='Refresh';void refreshG0Models();}
async function safe(fn){const session=generation;try{await fn();}catch(e){if(session!==generation)return;clearEvidence();$('status').textContent=e.message;}}
$('refresh').onclick=()=>safe(refresh);$('submit').onclick=()=>safe(async()=>{show('result',await request('/tasks','POST',{agent:$('agent').value,objective:$('objective').value}));await refresh();});

// Never interpret retrieved content as markup or agent instructions.
function clearEvidence(){
  clearG0Chat();
  clearRuntimeEvidence();
  renderJournals(null);
  loadArchitecture(null,null);loadNetwork(null);loadClusters(null);renderArchitectureWorkspace();
  renderDashboard(null);
  loadMatrixDraft(null);
  $('agent').replaceChildren();
  $('scheduler').hidden=true;
  $('planned').replaceChildren();
  $('library').hidden=true;
  $('hits').replaceChildren();
  $('tasks').replaceChildren();
  for(const el of document.querySelectorAll('pre'))el.textContent='';
  $('operationsStatus').textContent='Connect to load summaries.';$('reportStatus').textContent='Connect to load recorded evidence.';$('status').textContent='Disconnected';
}
$('token').oninput=()=>{generation++;clearEvidence();};
$('disconnectStudio').onclick=()=>{
 generation++;
 $('token').value='';
 clearEvidence();
 $('status').textContent='Disconnected. Reopen the desktop launcher or enter a session token to reconnect.';
};

// Batch 81 — one-use desktop connection. The fragment is cleared before
// exchanging the ephemeral launch code; the bearer remains only in this page.
// Existing manual token connection and all authenticated requests are unchanged.
async function connectDesktopLaunch(){
 const fragment=location.hash;
 if(!fragment.startsWith('#desktop='))return;
 const match=/^#desktop=([a-f0-9]{64})&view=(home|journalsPanel)$/.exec(fragment);
 // replaceState removes the code without adding a credential-filled history entry.
 history.replaceState(null,'','#'+(match?.[2]??'connection'));
 selectModule();
 const session=generation;
 function failed(reason='Desktop sign-in expired or unavailable'){
  if(generation!==session)return;
  generation++;
  $('token').value='';
  clearEvidence();
  $('status').textContent=reason+'. Reopen the Agency Studio icon to connect.';
  location.hash='connection';
 }
 if(!match){failed();return;}
 let credential;
 try{
  const response=await fetch('/desktop-session',{method:'POST',headers:{authorization:'Desktop '+match[1]},
   mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'same-origin',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Desktop sign-in failed: HTTP '+response.status);
  const data=await response.json();
  if(typeof data.token!=='string'||!/^[A-Za-z0-9._~-]{32,256}$/.test(data.token))throw Error('Invalid desktop session');
  credential=data.token;
 }catch(error){failed(error.message);return;}
 if(generation!==session)return;
 generation++;
 $('token').value=credential;
 clearEvidence();
 const connectedSession=generation;
 try{await refresh();}
 catch{
  if(generation!==connectedSession)return;
  generation++;
  $('token').value='';
  clearEvidence();
  $('status').textContent='Desktop connection failed. Reopen the Agency Studio icon to try again.';
  location.hash='connection';
 }
}
window.addEventListener('DOMContentLoaded',()=>void connectDesktopLaunch(),{once:true});
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#desktop='))void connectDesktopLaunch();});

$('save').onclick=()=>safe(async()=>{
  const {id}=await request('/documents','POST',{source:$('source').value,content:$('content').value});
  $('content').value='';
  await refresh();
  $('hits').textContent='Added '+id;
});
async function searchDocuments(){
  const hits=await request('/documents/search','POST',{query:$('query').value});
  $('hits').textContent=hits.length?'':'No matches';
  for(const hit of hits){
    const block=document.createElement('pre');
    block.textContent=hit.source+' · '+hit.documentId+' @ '+hit.offset+'\n'+hit.content;
    $('hits').append(block,action('Delete document',async()=>{
      if(!await studioConfirm('Delete the entire document from '+hit.source+'?'))return;
      await request('/documents/'+hit.documentId,'DELETE');
      await refresh();
      await searchDocuments();
    }));
  }
}
$('search').onclick=()=>safe(searchDocuments);

function renderSchedules(data){
  $('scheduler').hidden=!data.scheduleAccess;
  $('planned').replaceChildren();
  for(const item of data.schedule.filter(item=>item.event==='studio-once')){
    const row=document.createElement('p');
    row.textContent=new Date(item.due).toLocaleString()+' · '+item.state+' · '+item.id;
    if(item.state==='scheduled')row.append(action('Cancel schedule',async()=>{
      if(!await studioConfirm('Cancel this scheduled task?'))return;
      await request('/schedules/'+item.id,'DELETE');
      await refresh();
    }));
    $('planned').append(row);
  }
}
$('plan').onclick=()=>safe(async()=>{
  const due=new Date($('due').value).getTime();
  const agent=$('agent').value;
  const objective=$('objective').value;
  if(!Number.isFinite(due)||due<=Date.now()||!objective.trim())throw Error('Enter a future time and an objective.');
  if(!await studioConfirm('Schedule one tool-free step for '+agent+' at '+new Date(due).toLocaleString()+'?'))return;
  await request('/schedules','POST',{key:crypto.randomUUID(),agent,objective,due,confirm:true});
  await refresh();
});

function renderDevelopment(reports){
  for(const [id,key] of [['motorReports','motor'],['inheritanceReports','inheritance'],['developerReports','developer']]){
    const value=reports?.[key];
    if(value==null)$(id).textContent='Unavailable';
    else if(Array.isArray(value)&&!value.length)$(id).textContent='No recorded sessions';
    else show(id,value);
  }
  $('reportStatus').textContent=reports?(reports.errors.length?reports.errors.join(' · '):'Recorded evidence loaded'):'Reports unavailable';
}
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Shared browser/server-compatible draft validation. No execution authority.
function validateDraft(nodes, edges) {
  if (!Array.isArray(nodes) || !nodes.length || nodes.length > 64 || !Array.isArray(edges) || edges.length > 512) throw Error('Invalid graph limits');
  const ids = new Set();
  for (const n of nodes) {
    if (typeof n.id !== 'string' || !n.id.trim() || n.id.length > 128 || ids.has(n.id)) throw Error('Invalid node');
    ids.add(n.id);
  }
  const seen = new Set();
  for (const e of edges) {
    const key = JSON.stringify([e.from,e.to,e.kind]);
    if (!ids.has(e.from) || !ids.has(e.to) || !['execution','inheritance','opposition','feedback'].includes(e.kind) || seen.has(key)) throw Error('Invalid or duplicate edge');
    seen.add(key);
  }
  const pending = new Set(ids), order = [];
  while (pending.size) {
    const ready = [...pending].filter(id => !edges.some(e => e.kind !== 'feedback' && e.to === id && pending.has(e.from)));
    if (!ready.length) throw Error('Immediate cycle; use delayed feedback');
    for (const id of ready) { pending.delete(id); order.push(id); }
  }
  return {order, automaticPromotion:false, authorized:false};
}

let matrixOriginal=null, matrixDraft=null;
function loadMatrixDraft(report){
  matrixOriginal=null; matrixDraft=null;
  if(report){try{validateDraft(report.nodes,report.edges);matrixOriginal=structuredClone({nodes:report.nodes,edges:report.edges});matrixDraft=structuredClone(matrixOriginal);}catch(e){$('matrixStatus').textContent=e.message;}}
  renderMatrixDraft();
}
function renderMatrixDraft(){
  $('matrixNodes').replaceChildren();$('matrixEdges').replaceChildren();$('matrixInspect').textContent='';
  for(const id of ['matrixFrom','matrixTo'])$(id).replaceChildren();
  for(const id of ['matrixAdd','matrixReset','matrixExport'])$(id).disabled=!matrixDraft;
  if(!matrixDraft){$('matrixStatus').textContent='No valid recorded matrix. Connect and run a Rotor experiment first.';return;}
  for(const n of matrixDraft.nodes){
    $('matrixNodes').append(action(n.id,()=>show('matrixInspect',n)));
    for(const id of ['matrixFrom','matrixTo']){const o=document.createElement('option');o.value=n.id;o.textContent=n.id;$(id).append(o);}
  }
  matrixDraft.edges.forEach((e,i)=>{const row=document.createElement('p');row.textContent=`${e.from} → ${e.to} · ${e.kind} `;row.append(action('Remove',()=>{matrixDraft.edges.splice(i,1);renderMatrixDraft();}));$('matrixEdges').append(row);});
  $('matrixStatus').textContent='Draft order: '+validateDraft(matrixDraft.nodes,matrixDraft.edges).order.join(' → ');
}
$('matrixAdd').onclick=()=>{if(!matrixDraft)return;try{const edges=[...matrixDraft.edges,{from:$('matrixFrom').value,to:$('matrixTo').value,kind:$('matrixKind').value}];validateDraft(matrixDraft.nodes,edges);matrixDraft.edges=edges;renderMatrixDraft();}catch(e){$('matrixStatus').textContent=e.message;}};
$('matrixReset').onclick=()=>{if(matrixOriginal){matrixDraft=structuredClone(matrixOriginal);renderMatrixDraft();}};
$('matrixExport').onclick=()=>{if(!matrixDraft)return;const data={schema:1,...matrixDraft,...validateDraft(matrixDraft.nodes,matrixDraft.edges)};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='g0-matrix-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
loadMatrixDraft(null);

function renderOperations(r){for(const [id,key] of [["opsTransactions","transactions"],["opsQueue","queue"],["opsWorkforce","workforce"],["opsExperience","experience"],["opsAudit","audit"]]){if(r?.[key]==null)$(id).textContent="Unavailable or not configured";else show(id,r[key]);}$("operationsStatus").textContent=r?(r.errors.join(" · ")||"Read-only summaries loaded"):"Unavailable";}

// Batch 34: render only authenticated, recorded summaries; no simulated health.
function renderDashboard(r){
  $('sessionLabel').textContent=r?'Connected ·':'Disconnected ·';
  $('sessionAction').textContent=r?'Refresh':'Connect';
  $('overviewState').textContent=r?'Recorded summaries · not a health check':'Connect to inspect recorded subsystem data.';
  const rows=$('systemRows');rows.replaceChildren();
  for(const [label,key] of [['Scheduler','queue'],['Transactions','transactions'],['Workforce','workforce'],['Evaluation','experience'],['Governance','audit']]){
    const line=document.createElement('p');line.textContent=label+' · '+(Array.isArray(r?.[key])?r[key].length+' records':'Unavailable');rows.append(line);
  }
  const counts=$('statusCounts');counts.replaceChildren();
  for(const [label,records,key,state] of [['Queued tasks',r?.queue,'status','queued'],['Running',r?.queue,'status','running'],['Uncertain',r?.transactions,'state','uncertain'],['Committed',r?.transactions,'state','committed']]){
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Array.isArray(records)?String(records.filter(x=>x[key]===state).length):'—';counts.append(dt,dd);
  }
  const activity=$('activityRows');activity.replaceChildren();
  for(const a of (r?.audit??[]).slice(-5).reverse()){const line=document.createElement('p');line.textContent=[a.action,a.decision,a.id].filter(Boolean).join(' · ');activity.append(line);}
  if(!activity.children.length)activity.textContent=r?'No available audit records':'Not connected';
}
renderDashboard(null);

// Batch 34.4: client-only routing; retain DOM and existing authorization state.
const moduleViews=[...document.querySelectorAll('[data-view]')];
const moduleRoutes=new Set(moduleViews.map(el=>el.dataset.view));
let activeRoute=null;
const routeHistory=[];
let goingBack=false;
function selectModule(){
  const requested=location.hash.slice(1);
  const legacy={opsTransactions:'opsTransactionsView',opsQueue:'opsQueueView',opsExperience:'opsExperienceView',opsAudit:'opsAuditView'};
  const route=moduleRoutes.has(legacy[requested]||requested)?(legacy[requested]||requested):'home';
  if(activeRoute!==null && activeRoute!==route && !goingBack){routeHistory.push(activeRoute);if(routeHistory.length>100)routeHistory.shift();}
  if(activeRoute==='g0Chat'&&route!=='g0Chat')clearG0Chat();
  goingBack=false;activeRoute=route;
  document.body.classList.toggle('module-g0-chat',route==='g0Chat');
  $('studioBack').disabled=route==='home'&&!routeHistory.length;
  for(const el of moduleViews)el.classList.toggle('module-inactive',el.dataset.view!==route);
  document.body.classList.toggle('module-home',route==='home');
  for(const link of $('studioNav').querySelectorAll('a')){
    if(link.hash==='#'+route)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  setDrawer(false);
  window.scrollTo(0,0);
}
function setDrawer(open){
  document.body.classList.toggle('drawer-open',open);
  $('studioNav').inert=!open;
  $('navToggle').setAttribute('aria-expanded',String(open));
}
$('navToggle').onclick=()=>setDrawer(!document.body.classList.contains('drawer-open'));
$('studioNav').addEventListener('click',event=>{if(event.target.closest('a')){setDrawer(false);$('navToggle').focus();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('drawer-open')){setDrawer(false);$('navToggle').focus();}});
$('studioBack').onclick=()=>{const target=routeHistory.pop()||'home';if(target===activeRoute)return;goingBack=true;location.hash=target;};
window.addEventListener('hashchange',selectModule);selectModule();

// Batch 34.6: local selection and animation; no dispatch or mutation.
const cubeButtons=[...document.querySelectorAll('[data-cube-cell]')];
const motorButtons=[...document.querySelectorAll('[data-motor-node]')];
const cubeKeys=['input','process','output'].flatMap(stage=>['tools','agents','pipelines'].map(lane=>`${stage}/${lane}`));
const cubeRoles=['Tool inputs','Agent inputs','Pipeline inputs','Tool transformations','Central orchestration','Pipeline processing','Tool validation','Agent validation','Pipeline validation'];
let cubeSelected=4,motorSelected=0,cubeRecord=null,motorRecord=null;
function inspectArchitecture(){
  cubeButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===cubeSelected)));
  const key=cubeKeys[cubeSelected];$('cubeSelection').textContent=key.toUpperCase();$('cubeRole').textContent=cubeRoles[cubeSelected]+' · inspection only';
  const cell=cubeRecord?.cells?.[key];$('cubeEvidence').textContent=cell?JSON.stringify(cell,null,2):'No recorded evidence for this cell.';
  document.querySelectorAll('.cube-arrows > path').forEach((p,i)=>p.classList.toggle('path-selected',cubeSelected===4||[0,2,3,5,6,8,1,7][i]===cubeSelected));
  motorButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===motorSelected)));
  $('motorSelection').textContent=motorSelected?`R${motorSelected} — Architectural satellite`:'G0 — Central motor';
  $('motorEvidence').textContent=motorSelected?'No verified mapping between this satellite and a recorded Rotor identifier.':motorRecord?JSON.stringify(motorRecord,null,2):'No recorded runtime checkpoint.';
}
function loadArchitecture(cube,runtime){cubeRecord=cube;motorRecord=runtime;inspectArchitecture();}
cubeButtons.forEach((b,i)=>b.addEventListener('click',()=>{cubeSelected=i;inspectArchitecture();}));
motorButtons.forEach((b,i)=>b.addEventListener('click',()=>{motorSelected=i;inspectArchitecture();}));
function setMotorPreview(running){$('motorBoard').classList.toggle('preview-running',running);$('motorPreview').textContent=running?'Pause preview':'Start preview';}
$('motorPreview').onclick=()=>setMotorPreview(!$('motorBoard').classList.contains('preview-running'));
$('motorSpeed').onchange=()=>{for(const c of ['speed-half','speed-double','speed-triple'])$('motorBoard').classList.remove(c);const c={'0.5':'speed-half','2':'speed-double','3':'speed-triple'}[$('motorSpeed').value];if(c)$('motorBoard').classList.add(c);};
$('motorShowPaths').onchange=()=>{$('motorPaths').classList.toggle('module-inactive',!$('motorShowPaths').checked);};
$('motorReset').onclick=()=>{setMotorPreview(false);motorSelected=0;$('motorSpeed').value='1';$('motorSpeed').onchange();$('motorShowPaths').checked=true;$('motorShowPaths').onchange();inspectArchitecture();};
inspectArchitecture();
// Read-only graph projection. No execution or mutation authority.
function networkView(report, validate) {
  if (report) {
    try {
      validate(report.nodes, report.edges);
      return {recorded:true,nodes:report.nodes.map(n=>({id:n.id,formFactor:typeof n.formFactor==='string'?n.formFactor:'Unknown'})),edges:report.edges.map(({from,to,kind})=>({from,to,kind}))};
    } catch { /* Invalid evidence is never presented as recorded. */ }
  }
  const layers=[['Input'],['Cube','Input agent','Input tool'],['Process tool','G0','Process agent'],['Output tool','Output agent','Output pipeline'],['Output']];
  const nodes=layers.flat().map(id=>({id,formFactor:'Architecture only'}));
  const edges=layers.slice(0,-1).flatMap((layer,i)=>layer.flatMap(from=>layers[i+1].map(to=>({from,to,kind:'execution'}))));
  return {recorded:false,nodes,edges};
}

// Batch 34.7: independent read-only graph, never the editable matrix draft.
let networkModel, networkSelected;
function loadNetwork(report){networkModel=networkView(report,validateDraft);networkSelected=networkModel.nodes[0].id;$('networkFilter').value='all';renderNetwork();}
function renderNetwork(){
  const {nodes,edges,recorded}=networkModel, filter=$('networkFilter').value;
  $('networkMode').textContent=recorded?'Recorded matrix snapshot · not live activity':'Architecture preview · no valid recorded graph loaded';
  const svg=$('networkGraph'), ns='http://www.w3.org/2000/svg';svg.replaceChildren();
  const add=(parent,tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;};
  const cols=recorded?Math.min(8,Math.ceil(Math.sqrt(nodes.length))):5;
  const rows=recorded?Math.ceil(nodes.length/cols):3;
  const w=Math.max(700,cols*145),h=Math.max(300,rows*105+50);svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const pos=new Map(nodes.map((n,i)=>{const c=recorded?i%cols:[0,1,1,1,2,2,2,3,3,3,4][i];const r=recorded?Math.floor(i/cols):[1,0,1,2,0,1,2,0,1,2,1][i];return [n.id,[(c+.5)*w/cols,(r+.5)*h/rows]];}));
  const defs=add(svg,'defs',{}),marker=add(defs,'marker',{id:'networkArrow',markerWidth:6,markerHeight:6,refX:5,refY:3,orient:'auto'});add(marker,'path',{d:'M0 0L6 3L0 6Z',fill:'#ffcf64'});
  for(const e of edges){if(filter!=='all'&&e.kind!==filter)continue;const [x,y]=pos.get(e.from),[a,b]=pos.get(e.to);const d=Math.hypot(a-x,b-y);const path=d?`M${x+24*(a-x)/d} ${y+24*(b-y)/d} L${a-28*(a-x)/d} ${b-28*(b-y)/d}`:`M${x} ${y-24} C${x+65} ${y-70} ${x+65} ${y+70} ${x} ${y+24}`;add(svg,'path',{d,class:`network-edge ${e.kind}${e.from===networkSelected||e.to===networkSelected?' selected':''}`,'marker-end':'url(#networkArrow)'});}
  for(const n of nodes){const [x,y]=pos.get(n.id);const g=add(svg,'g',{class:'network-node'+(n.id===networkSelected?' selected':''),transform:`translate(${x} ${y})`});add(g,'circle',{r:23});add(g,'circle',{r:7,class:'network-core'});const label=add(g,'text',{y:39,'text-anchor':'middle'});label.textContent=n.id.length>18?n.id.slice(0,16)+'…':n.id;g.addEventListener('click',()=>{networkSelected=n.id;renderNetwork();syncArchitectureNode(n.id);});}
  const buttons=$('networkNodes');buttons.replaceChildren();for(const n of nodes){const b=document.createElement('button');b.type='button';b.textContent=n.id;b.setAttribute('aria-pressed',String(n.id===networkSelected));b.onclick=()=>{networkSelected=n.id;renderNetwork();syncArchitectureNode(n.id);[...buttons.children].find(el=>el.textContent===n.id)?.focus();};buttons.append(b);}
  const n=nodes.find(n=>n.id===networkSelected);$('networkSelection').textContent=n.id+' · '+n.formFactor;
  const evidence=$('networkEvidence');evidence.replaceChildren();const summary=document.createElement('p');summary.textContent=recorded?'Recorded relationships only; no execution or approval implied.':'Illustrative connections only; no recorded evidence.';evidence.append(summary);
  for(const e of edges.filter(e=>(e.from===n.id||e.to===n.id)&&(filter==='all'||e.kind===filter))){const p=document.createElement('p');p.textContent=`${e.from} → ${e.to} · ${e.kind}`;evidence.append(p);}
}
$('networkFilter').onchange=renderNetwork;loadNetwork(null);

// Read-only visualization; cluster placement is illustrative, not runtime topology.
function matrixView(report, validate) {
  const clusters=Array.from({length:9},(_,i)=>({id:i,label:`Cluster ${i+1}`,nodes:[]}));
  let recorded=false, edges=[];
  try {
    if(report){validate(report.nodes,report.edges);recorded=true;
      report.nodes.forEach((n,i)=>clusters[i%9].nodes.push({id:n.id,formFactor:typeof n.formFactor==='string'?n.formFactor:'Unknown'}));
      const locations=new Map(clusters.flatMap(c=>c.nodes.map(n=>[n.id,c.id])));
      edges=report.edges.map(({from,to,kind})=>({from,to,kind,source:locations.get(from),target:locations.get(to)}));
    }
  } catch {return matrixView(null,validate);}
  if(!recorded) edges=clusters.filter(c=>c.id!==4).map(c=>({source:c.id,target:4,kind:'illustrative'}));
  return {recorded,clusters,edges};
}

let clusterModel, clusterSelected=4;
function loadClusters(report){clusterModel=matrixView(report,validateDraft);clusterSelected=4;$('clusterFilter').value='all';renderClusters();}
function renderClusters(){
 const {clusters,edges,recorded}=clusterModel,filter=$('clusterFilter').value;
 $('clusterMode').textContent=recorded?'Recorded relationships · illustrative round-robin cluster placement, not runtime topology':'Architecture preview · no recorded evidence';
 const visible=edges.filter(e=>filter==='all'||e.kind===filter);
 const svg=$('clusterLinks');svg.replaceChildren();
 const add=(tag,attrs,parent=svg)=>{const el=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;};
 const defs=add('defs',{}),marker=add('marker',{id:'clusterArrow',markerWidth:5,markerHeight:5,refX:4,refY:2.5,orient:'auto'},defs);add('path',{d:'M0 0L5 2.5L0 5Z',fill:'#ffcf64'},marker);
 const pos=i=>[50+100*(i%3),50+100*Math.floor(i/3)];
 const seen=new Set();for(const e of visible){if(e.source===e.target)continue;const key=JSON.stringify([e.source,e.target,e.kind]);if(seen.has(key))continue;seen.add(key);const [x,y]=pos(e.source),[a,b]=pos(e.target),d=Math.hypot(a-x,b-y);add('path',{d:`M${x+35*(a-x)/d} ${y+35*(b-y)/d}L${a-39*(a-x)/d} ${b-39*(b-y)/d}`,class:`network-edge ${e.kind}${e.source===clusterSelected||e.target===clusterSelected?' selected':''}`,'marker-end':'url(#clusterArrow)'});}
 const cells=$('clusterCells');cells.replaceChildren();for(const c of clusters){const button=document.createElement('button');button.type='button';button.className='cluster-cell';button.setAttribute('aria-pressed',String(c.id===clusterSelected));const label=document.createElement('strong');label.textContent=c.label+(c.id===4?' · G0':'');button.append(label);const graphic=add('svg',{viewBox:'0 0 100 80','aria-hidden':'true'},button);const points=Array.from({length:9},(_,i)=>[20+i%3*30,16+Math.floor(i/3)*24]);for(let row=0;row<2;row++)for(let a=0;a<3;a++)for(let b=0;b<3;b++){const [x,y]=points[row*3+a],[u,v]=points[(row+1)*3+b];add('path',{d:`M${x} ${y}L${u} ${v}`,class:'cluster-mini-edge'},graphic);}for(const [x,y] of points)add('ellipse',{cx:x,cy:y,rx:7,ry:4,class:'cluster-mini-node'},graphic);if(c.id===4){const logo=document.createElement('img');logo.src='/agency-logo.webp';logo.alt='';button.append(logo);}const count=document.createElement('small');count.textContent=recorded?`${c.nodes.length} recorded nodes`:'Schematic';button.append(count);button.onclick=()=>{clusterSelected=c.id;renderClusters();cells.children[c.id].focus();};cells.append(button);}
 const c=clusters[clusterSelected];$('clusterTitle').textContent=c.label+' · Inspector';const out=$('clusterEvidence');out.replaceChildren();const line=t=>{const p=document.createElement('p');p.textContent=t;out.append(p);};line(recorded?'Recorded nodes and relationships; cluster assignment is display-only.':'Illustrative cluster; no recorded nodes.');for(const n of c.nodes)line(n.id+' · '+n.formFactor);for(const e of visible.filter(e=>e.source===c.id||e.target===c.id))line(recorded?`${e.from} → ${e.to} · ${e.kind}`:`Cluster ${e.source+1} → Cluster ${e.target+1} · illustrative`);
}
$('clusterFilter').onchange=renderClusters;loadClusters(null);

// Resolve a shared recorded node by exact identity, never by schematic label.
function architectureSelection(network, matrix, id) {
  if (!network?.recorded || !matrix?.recorded) return null;
  const node = network.nodes.find(n => n.id === id);
  const cluster = matrix.clusters.find(c => c.nodes.some(n => n.id === id));
  if (!node || !cluster) return null;
  return {id:node.id, cluster:cluster.id, relationships:network.edges.filter(e=>e.from===id||e.to===id).length};
}

function renderArchitectureWorkspace(){
 const select=$('architectureNode');const previous=select.value;select.replaceChildren();
 const nodes=networkModel.recorded&&clusterModel.recorded?networkModel.nodes:[];
 for(const n of nodes){const o=document.createElement('option');o.value=n.id;o.textContent=n.id;select.append(o);}
 if(nodes.some(n=>n.id===previous))select.value=previous;
 select.disabled=!nodes.length;
 $('architectureStatus').textContent=nodes.length?'Recorded graph snapshot loaded':'No valid recorded graph loaded. Connect to inspect evidence.';
 updateArchitectureSelection();
}
function updateArchitectureSelection(){
 const v=architectureSelection(networkModel,clusterModel,$('architectureNode').value);
 $('architectureEvidence').textContent=v?`${v.id} · display cluster ${v.cluster+1} · ${v.relationships} recorded relationships`:'No recorded capability selected.';
 $('architectureNetwork').disabled=$('architectureMatrix').disabled=!v;
 return v;
}
function syncArchitectureNode(id){if(architectureSelection(networkModel,clusterModel,id)){$('architectureNode').value=id;updateArchitectureSelection();}}
$('architectureNode').onchange=updateArchitectureSelection;
$('architectureNetwork').onclick=()=>{const v=updateArchitectureSelection();if(v){networkSelected=v.id;renderNetwork();location.hash='neuralNetworkPanel';}};
$('architectureMatrix').onclick=()=>{const v=updateArchitectureSelection();if(v){clusterSelected=v.cluster;renderClusters();location.hash='matrixPanel';}};
renderArchitectureWorkspace();

// Batch 80: Obsidian bridge and responsive, read-only project inspection.
// The browser only projects existing authenticated overview data as text.
// Never introduce registry mutations, provider dispatch or journal synchronization.
let journalDesktop=null;
let journalProjects=[];
let journalState='disconnected';
let journalRefreshRequest=null;
const journalViewButtons=[...document.querySelectorAll('[data-journal-view]')];
const journalViewLabels={overview:'Project summary',workforce:'Proposed workforce',roadmap:'Assembly line',gaps:'Capability gaps',continuity:'Scheduling and checkpoints',history:'Revision history'};

function journalElement(tag,value,parent,className){
 const el=document.createElement(tag);
 if(value!==undefined)el.textContent=String(value);
 if(className)el.className=className;
 if(parent)parent.append(el);
 return el;
}

function renderJournals(report){
 journalDesktop=report?.desktop??null;
 const previousState=journalState;
 journalState=report?.status==='loaded'&&Array.isArray(report.projects)?'loaded':
  report?.status==='not-configured'?'not-configured':report?.status==='error'?'error':report?'unavailable':'disconnected';
 const loaded=journalState==='loaded';
 journalProjects=loaded?report.projects:[];
 const hasProjects=journalProjects.length>0;
 if(!hasProjects){$('journalsSearch').value='';$('journalsView').value='overview';$('journalsSort').value='registry';}
 const categorySelect=$('journalsCategoryFilter'),previousCategory=categorySelect.value;
 const categories=[...new Set(journalProjects.map(p=>p.category))].sort((a,b)=>a.localeCompare(b));
 const all=journalElement('option','All categories');all.value='';
 categorySelect.replaceChildren(all,...categories.map(category=>{const option=journalElement('option',category);option.value=category;return option;}));
 if(categories.includes(previousCategory))categorySelect.value=previousCategory;
 categorySelect.disabled=!hasProjects;
 $('journalsSort').disabled=!hasProjects;
 $('journalsSearch').disabled=!hasProjects;
 $('journalsWorkspace').hidden=!hasProjects;
 $('journalsEmpty').hidden=hasProjects;
 $('journalsTotal').textContent=loaded?String(journalProjects.length):'—';
 $('journalsTaskTotal').textContent=loaded?String(journalProjects.reduce((n,p)=>n+p.tasks.length,0)):'—';
 $('journalsGapTotal').textContent=loaded?String(journalProjects.reduce((n,p)=>n+p.gaps.length,0)):'—';
 $('journalsContinuityTotal').textContent=loaded?String(journalProjects.filter(p=>p.continuityStatus==='current').length):'—';
 $('journalsReadTime').textContent=loaded?'Registry read at '+new Date().toLocaleTimeString():'';
 $('journalsReadTime').hidden=!loaded;

 const states={
  disconnected:['Disconnected','Connect to inspect registered projects.','Connect to your journals','Use the Agency Studio session token to access registered project records.'],
  'not-configured':['Setup required','Project registry not configured on server.','Set up your project registry','Create your dedicated Obsidian journal with the setup command below, then launch Studio with its registry paths.'],
  unavailable:['Registry unavailable','Registry unavailable; check local storage and locks.','Registry could not be loaded','Check the configured registry and any active writer. After resolving the issue, refresh records.'],
  error:['Connection failed','Request failed; project records cleared.','Unable to refresh journals','Check your Studio connection and session token, then try again.'],
  loaded:['Registry loaded',journalProjects.length+' registered project'+(journalProjects.length===1?'':'s')+' · inspection only','No registered projects','Write projects in the Obsidian source note, register the changes locally, then refresh records.']
 };
 const [badge,status,title,description]=states[journalState];
 $('journalsBadge').dataset.state=journalState;
 $('journalsBadgeText').textContent=badge;
 $('journalsStatus').textContent=status;
 $('journalsEmptyTitle').textContent=title;
 $('journalsEmptyText').textContent=description;
 $('journalsConnect').hidden=!['disconnected','error'].includes(journalState);
 // Automatically expose setup only when it is needed, not on every refresh.
 if(previousState!==journalState&&(journalState==='not-configured'||(loaded&&!hasProjects)))$('journalsSetup').open=true;
 updateJournalVaultLink();
 filterJournalProjects();
}

function filterJournalProjects(){
 const select=$('journalsProject'),previous=select.value,q=$('journalsSearch').value.trim().toLowerCase();
 const category=$('journalsCategoryFilter').value,sort=$('journalsSort').value;
 const matches=journalProjects.filter(p=>(!category||p.category===category)&&(p.title+' '+p.category).toLowerCase().includes(q));
 // Sort only a derived list; never mutate a report or the registry ordering.
 const byTitle=(a,b)=>a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
 if(sort==='title')matches.sort(byTitle);
 else if(sort==='revision')matches.sort((a,b)=>b.revision-a.revision||byTitle(a,b));
 else if(sort==='gaps')matches.sort((a,b)=>b.gaps.length-a.gaps.length||byTitle(a,b));
 select.replaceChildren(...matches.map(p=>{
  const option=journalElement('option',p.title);
  option.value=p.id;
  return option;
 }));
 if(matches.some(p=>p.id===previous))select.value=previous;
 select.disabled=!matches.length;
 $('journalsView').disabled=!matches.length;
 $('journalsMatchCount').textContent=matches.length+' / '+journalProjects.length;
 $('journalsClear').hidden=!$('journalsSearch').value&&!category;
 const list=$('journalsProjectList');
 list.replaceChildren();
 for(const p of matches){
  const button=journalElement('button',undefined,list);
  button.type='button';
  button.dataset.journalProject=p.id;
  button.setAttribute('aria-controls','journalsDetails');
  journalElement('strong',p.title,button);
  journalElement('span',p.category+' · Revision '+p.revision,button);
  const foot=journalElement('span',undefined,button,'journals-project-foot');
  journalElement('span',p.gaps.length+' gap'+(p.gaps.length===1?'':'s'),foot,p.gaps.length?'journals-card-gap':'');
  journalElement('span','Continuity: '+p.continuityStatus,foot,p.continuityStatus==='current'?'journals-card-current':'');
  button.onclick=()=>{select.value=p.id;renderJournalProject();};
 }
 if(!matches.length&&journalProjects.length)journalElement('p','No matching projects.',list,'journals-status-line');
 renderJournalProject();
}

function renderJournalProject(){
 const target=$('journalsDetails');
 target.replaceChildren();
 const p=journalProjects.find(p=>p.id===$('journalsProject').value);
 $('journalsProjectHeader').hidden=!p;
 $('journalsViewControls').hidden=!p;
 // Remove private record text from the DOM whenever no project is selected.
 $('journalsProjectTitle').textContent=p?.title??'';
 $('journalsCategory').textContent=p?.category??'';
 $('journalsProjectMeta').textContent=p?'Revision '+p.revision+' · Continuity: '+p.continuityStatus:'';
 for(const b of $('journalsProjectList').querySelectorAll('button')){
  b.setAttribute('aria-pressed',String(b.dataset.journalProject===p?.id));
 }
 const view=$('journalsView').value;
 for(const b of journalViewButtons){
  b.disabled=!p;
  b.setAttribute('aria-pressed',String(b.dataset.journalView===view));
 }
 if(!p){
  journalElement('p',journalProjects.length?'No matching projects. Try a different search or clear the filter.':'No project records loaded.',target,'journals-detail-empty');
  return;
 }

 journalElement('h4',journalViewLabels[view],target,'journals-detail-heading');
 function card(title,fields=[],lines=[],empty=''){
  const article=journalElement('article',undefined,target);
  journalElement('h4',title,article);
  if(fields.length){
   const dl=journalElement('dl',undefined,article);
   for(const [key,value] of fields){
    const row=journalElement('div',undefined,dl);
    journalElement('dt',key,row);
    journalElement('dd',value,row);
   }
  }
  if(lines.length){
   const list=journalElement('ul',undefined,article);
   for(const line of lines)journalElement('li',line,list);
  }else if(empty)journalElement('p',empty,article);
 }
 function empty(message){journalElement('p',message,target,'journals-detail-empty');}

 if(view==='overview'){
  const summary=journalElement('div',undefined,target,'journals-detail-summary');
  for(const [label,value] of [['Proposed specialists',p.workforce.team.length],['Planning tasks',p.tasks.length],['Capability gaps',p.gaps.length]]){
   const cell=journalElement('div',undefined,summary);
   journalElement('strong',value,cell);
   journalElement('span',label,cell);
  }
  card('Project record',[['Project ID',p.id],['Continuity',p.continuityStatus],['Execution authorization','None']]);
  card('Review blockers',[],p.blockers,'No recorded review blockers.');
 }else if(view==='workforce'){
  if(!p.workforce.team.length)empty('No specialists proposed for this project.');
  for(const a of p.workforce.team)card(a.id,[['Division',a.division],['Responsibilities',a.responsibilities.join(', ')||'None recorded'],['Expertise','Declared · unverified']]);
 }else if(view==='roadmap'){
  if(!p.tasks.length)empty('No planning tasks recorded.');
  for(const t of p.tasks)card(t.title,[['Status',t.status],['Specialist',t.specialistId??'Unassigned'],['Dependencies',t.dependsOn.join(', ')||'None']],t.acceptance);
 }else if(view==='gaps'){
  if(!p.gaps.length)empty('No capability gaps recorded. This does not certify capability.');
  for(const g of p.gaps)card(g.capability,[['Status',g.status]],g.evidenceRequired);
 }else if(view==='continuity'){
  card('Continuity',[['Record status',p.continuityStatus],...(p.progress?[['State',p.progress.state],['Earliest start',p.progress.notBefore??'Not scheduled'],['Checkpoints',p.progress.checkpoints.length]]:[])],[],p.progress?'':'No current planning checkpoints.');
  for(const c of p.progress?.checkpoints??[])card(c.taskId,[['Recorded at',c.at]]);
 }else if(view==='history'){
  if(!p.history.length)empty('No revision history recorded.');
  for(const r of [...p.history].reverse())card('Revision '+r.number,[['Digest',r.digest]]);
 }
}

$('journalsProject').onchange=renderJournalProject;
$('journalsView').onchange=renderJournalProject;
$('journalsSearch').oninput=filterJournalProjects;
$('journalsCategoryFilter').onchange=filterJournalProjects;
$('journalsSort').onchange=filterJournalProjects;
$('journalsClear').onclick=()=>{$('journalsSearch').value='';$('journalsCategoryFilter').value='';filterJournalProjects();$('journalsSearch').focus();};
for(const button of journalViewButtons)button.onclick=()=>{
 $('journalsView').value=button.dataset.journalView;
 renderJournalProject();
};

// The local app bridge accepts only a vault name; it constructs a fixed
// Obsidian open URI. It never uses a URI from journal evidence, sends a token,
// writes a note, or automatically launches the external application.
function updateJournalVaultLink(){
 const name=$('journalsVaultName').value.trim(),link=$('journalsOpenObsidian'),quick=$('journalsOpenObsidianQuick');
 let href='';
 if(name&&name.length<=128&&!/[\u0000-\u001f\u007f]/.test(name)){
  try{href='obsidian://open?vault='+encodeURIComponent(name)+'&file=Prompt%20Works%20Journals.md';}catch{}
 }
 $('journalsImport').hidden=!journalDesktop?.available;
 $('journalsVaultName').disabled=!!journalDesktop?.available;
 if(journalDesktop?.available)href=journalDesktop.ready?journalDesktop.uri:'';
 link.hidden=!href;
 quick.hidden=!href||journalState!=='loaded'||!journalProjects.length;
 for(const anchor of [link,quick]){
  if(href)anchor.setAttribute('href',href);
  else anchor.removeAttribute('href');
 }
 if(journalDesktop?.available){$('journalsVaultHint').textContent=journalDesktop.ready?'Open the dedicated folder as a vault in Obsidian once if it is not registered: '+journalDesktop.vault:'Create or register your dedicated journal using the button below.';return;}
 $('journalsVaultHint').textContent=href?'Open this vault in Obsidian first. This name stays in the page and is not sent to Studio.':'Enter a valid Obsidian vault name.';
}
$('journalsVaultName').oninput=updateJournalVaultLink;
if(!$('journalsVaultName').value)$('journalsVaultName').value='Prompt Works G0 Journals';
updateJournalVaultLink();
$('journalsSetupAction').onclick=()=>{
 $('journalsSetup').open=true;
 $('journalsSetupSummary').focus();
 $('journalsSetup').scrollIntoView?.({block:'start'});
};
async function copyJournalCommand(id){
 try{
  await navigator.clipboard.writeText($(id).textContent.trim());
  $('journalsCopyStatus').textContent='Command copied.';
 }catch{
  $('journalsCopyStatus').textContent='Clipboard unavailable. Select the command text to copy manually.';
 }
}
$('journalsCopySetup').onclick=()=>copyJournalCommand('journalsSetupCommand');
$('journalsCopyLaunch').onclick=()=>copyJournalCommand('journalsLaunchCommand');

// A refresh is an authenticated GET; failures clear evidence instead of leaving
// stale records visible. Generation checks prevent a previous token from
// repopulating the currently disconnected view.
$('journalsRefresh').onclick=async()=>{
 if(journalRefreshRequest!==null)return;
 const session=generation, requestId=Symbol('journal refresh');
 journalRefreshRequest=requestId;
 $('journalsRefresh').disabled=true;
 $('journalsRefreshText').textContent='Refreshing…';
 $('journalsStatus').textContent='Refreshing registered project records…';
 try{await refresh();}
 catch(e){
  if(session===generation){
   clearEvidence();
   $('status').textContent=e.message;
   renderJournals({status:'error'});
  }
 }finally{
  if(journalRefreshRequest===requestId){
   journalRefreshRequest=null;
   $('journalsRefresh').disabled=false;
   $('journalsRefreshText').textContent='Refresh records';
  }
 }
};

$('journalsImport').onclick=async()=>{const b=$('journalsImport');b.disabled=true;try{await request('/journals/import','POST',{});await refresh();$('journalsImportStatus').textContent='Journal registered. No execution authorized.';}catch(e){$('journalsImportStatus').textContent='Import failed. Check the dedicated vault, registry locks and Studio connection.';}finally{b.disabled=false;}};

renderJournals(null);

// Batch 83 — local conversational chat, separate from task execution.

function clearG0Chat(){
  missionDraft=null;
  g0Epoch++;g0Controller?.abort();g0History=[];stopG0Voice();$('g0Thinking').hidden=true;
  $('g0Transcript').replaceChildren();$('chatDraft').value='';$('g0HomeDraft').value='';
  const welcome=document.createElement('div');welcome.className='g0-welcome';const heading=document.createElement('h2');heading.textContent="What's good, visionary?";const tagline=document.createElement('p');tagline.textContent='Big vision. Clean code. Cold coffee.';welcome.append(heading,tagline);$('g0Transcript').append(welcome);
  $('g0Send').disabled=false;$('g0Model').disabled=false;$('chatNotice').textContent='';
}
function g0Line(role,text){
 $('g0Transcript').querySelector('.g0-welcome')?.remove();
 const row=document.createElement('div');row.className='g0-message '+(role==='You'?'g0-user-row':'g0-assistant-row');
 const line=document.createElement('p');line.className=role==='You'?'g0-user':'g0-assistant';line.textContent=text;row.append(line);
 const actions=document.createElement('div');actions.className='g0-actions';row.append(actions);
 function add(icon,label,fn){const button=document.createElement('button');button.type='button';button.title=label;button.setAttribute('aria-label',label);const img=document.createElement('img');img.src='/icons/'+icon+'.svg';img.alt='';button.append(img);button.onclick=async()=>{try{await fn();}catch(e){$('chatNotice').textContent=e.message;}};actions.append(button);}
 add('copy','Copy message',async()=>{await navigator.clipboard.writeText(line.textContent);$('chatNotice').textContent='Copied.';});
 if(role==='You'){
 add('share','Share message',async()=>{if(navigator.share)await navigator.share({text:line.textContent});else{await navigator.clipboard.writeText(line.textContent);$('chatNotice').textContent='Copied for sharing.';}});
 add('pencil','Edit as new message',()=>{$('chatDraft').value=line.textContent;$('chatDraft').dispatchEvent(new Event('input'));$('chatDraft').focus();});
 }else add('volume-up','Read aloud',()=>speakG0(line.textContent));
 $('g0Transcript').append(row);$('g0Transcript').scrollTop=$('g0Transcript').scrollHeight;return row;
}
$('g0Clear').onclick=clearG0Chat;
$('g0Send').onclick=async()=>{
  const message=$('chatDraft').value.trim();if(!message||$('g0Send').disabled)return;
  if(!$('token').value){$('chatNotice').textContent='Studio is disconnected. Open the GNOME launcher or use the Auto-connect URL from your terminal.';return;}
  const epoch=g0Epoch;const session=generation;const controller=new AbortController();g0Controller=controller;
  if(message.toLowerCase()==='/journal'||missionDraft){g0Line('You',message);$('chatDraft').value='';missionChat(message);return;}
  const userLine=g0Line('You',message);let assistantLine;const pending=$('g0Thinking');pending.hidden=false;$('chatDraft').value='';$('chatDraft').dispatchEvent(new Event('input'));
  $('g0Send').disabled=true;$('g0Model').disabled=true;$('chatNotice').textContent='';
  try{
    const response=await fetch('/g0/chat',{method:'POST',redirect:'error',headers:{accept:'application/x-ndjson',authorization:'Bearer '+$('token').value,'content-type':'application/json'},body:JSON.stringify({message,history:g0History,model:$('g0Model').value}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(190000)])});
    if(!response.ok)throw Error((await response.json()).error||'Local chat unavailable');
    const reader=response.body.getReader();const decoder=new TextDecoder();let buffer='';let data;
    try{while(true){const {value,done}=await reader.read();if(done)break;
      if(epoch!==g0Epoch||session!==generation)return;
      buffer+=decoder.decode(value,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();
      for(const line of lines){if(!line.trim())continue;const event=JSON.parse(line);if(event.error)throw Error(event.error);
        if(event.delta){pending.hidden=true;if(!assistantLine)assistantLine=g0Line('G0','');assistantLine.querySelector('p').textContent+=event.delta;$('g0Transcript').scrollTop=$('g0Transcript').scrollHeight;}
        if(event.done)data=event;
      }
    }}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    if(!data)throw Error('Incomplete local response');
    if(!assistantLine)assistantLine=g0Line('G0',data.answer);
    assistantLine.querySelector('p').textContent=data.answer;
    g0History=[...g0History,{role:'user',content:message},{role:'assistant',content:data.answer}].slice(-6);
    $('chatNotice').textContent=data.mission?'Mission saved · review in Journals → Mission Control':'';if(data.mission){void refreshMissions();const m=data.mission;if(m.registration==='registered'&&m.queue.includes('approval required')){const button=document.createElement('button');button.type='button';button.textContent=m.workspaceEnabled?'Review & authorize engineering':'Review & authorize read-only analysis';assistantLine.append(button);button.onclick=async()=>{button.disabled=true;try{const state=await request('/missions');const entry=state.entries.find(e=>e.id===m.id&&e.digest===m.digest&&e.status==='candidate');if(!entry)throw Error('Mission changed; review in Mission Control');const writable=state.workspaceEnabled===true;if(!await studioConfirm((writable?'Authorize workspace modifications and tests?':'Authorize read-only analysis only?')+'\n\n'+entry.original)){button.disabled=false;return;}if(!state.jobs.some(j=>j.id===m.id&&j.digest===m.digest))await request('/missions','POST',{action:'approve',id:m.id,digest:m.digest,workspaceAuthorized:writable});await request('/missions','POST',{action:'start'});$('chatNotice').textContent='Mission authorized; queue started.';button.textContent='Authorized · queue started';void refreshMissions();}catch(e){$('chatNotice').textContent=e.message;button.disabled=false;}};}}if(g0VoiceEnabled)void speakG0(data.answer);
  }catch(e){if(epoch===g0Epoch&&session===generation){userLine.remove();assistantLine?.remove();if(!$('chatDraft').value)$('chatDraft').value=message;$('chatNotice').textContent=e.message;}}
  finally{if(epoch===g0Epoch&&session===generation){$('g0Thinking').hidden=true;$('g0Send').disabled=false;$('g0Model').disabled=false;}}
};
$('chatDraft').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('g0Send').click();}});

// Batch 84 — route to the dedicated ephemeral chat workspace.
$('g0Open').onclick=()=>{const draft=$('g0HomeDraft').value;location.hash='g0Chat';selectModule();$('g0Model').value=$('g0HomeModel').value;$('g0Model').parentElement.querySelector('.g0-model-trigger')?.replaceChildren($('g0Model').value+' ⌃');$('g0HomeDraft').value='';$('chatDraft').value=draft;$('chatDraft').focus();if(draft.trim())$('g0Send').click();};
$('g0HomeDraft').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('g0Open').click();}});
window.addEventListener('pagehide',clearG0Chat);

// Batch 85: model discovery and synchronized, temporary selection.
let g0ModelRequest=0;
async function refreshG0Models(){
 if(!$('token').value)return false;
 const id=++g0ModelRequest;
 try{
  const data=await request('/g0/models');if(id!==g0ModelRequest)return;
  const previous=$('g0Model').value;
  const names=data.models;
  if(!names.length)throw Error('No local models installed');
  for(const key of ['g0Model','g0HomeModel']){
   const select=$(key);if(JSON.stringify([...select.options].map(o=>o.value))!==JSON.stringify(names))select.replaceChildren(...names.map(name=>new Option(name,name)));
   select.value=names.includes(previous)?previous:names.includes('qwen2.5:3b')?'qwen2.5:3b':names[0];select.parentElement.querySelector('.g0-model-trigger')?.replaceChildren(select.value+' ⌃');
   select.title='Choose an installed Ollama model';
  }
  return true;
 }catch{if(id===g0ModelRequest)for(const key of ['g0Model','g0HomeModel'])$(key).title='Could not refresh local models; reconnect or try again';}
}
for(const key of ['g0Model','g0HomeModel']){
 $(key).addEventListener('focus',()=>void refreshG0Models());
 $(key).addEventListener('change',()=>{const other=$(key==='g0Model'?'g0HomeModel':'g0Model');other.value=$(key).value;other.parentElement.querySelector('.g0-model-trigger')?.replaceChildren(other.value+' ⌃');});
}

// Batch 86 — explicit local recording and opt-in spoken replies.
function stopG0Voice(){
 g0VoiceEpoch++;g0VoiceAbort?.abort();clearTimeout(g0RecordTimer);
 if(g0Recorder?.state==='recording')g0Recorder.stop();g0Stream?.getTracks().forEach(t=>t.stop());g0Stream=null;
 g0Audio?.pause();if(g0AudioUrl)URL.revokeObjectURL(g0AudioUrl);g0Audio=null;g0AudioUrl=null;
 $('g0Mic').setAttribute('aria-pressed','false');
}
async function voiceFetch(path,body,type){
 const controller=new AbortController();g0VoiceAbort=controller;
 const response=await fetch(path,{method:'POST',headers:{authorization:'Bearer '+$('token').value,'content-type':type},body,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(130000)])});
 if(!response.ok){const data=await response.json();throw Error(data.error||'Voice unavailable');}return response;
}
async function speakG0(text){
 stopG0Voice();const epoch=g0VoiceEpoch;
 $('chatNotice').textContent='Preparing local voice…';
 try{const response=await voiceFetch('/g0/speak',JSON.stringify({text:text.slice(0,12000)}),'application/json');const blob=await response.blob();if(epoch!==g0VoiceEpoch)return;
 g0AudioUrl=URL.createObjectURL(blob);g0Audio=new Audio(g0AudioUrl);g0Audio.onended=()=>{if(epoch===g0VoiceEpoch){stopG0Voice();$('chatNotice').textContent='';}};await g0Audio.play();$('chatNotice').textContent='Speaking locally…';
 }catch(e){if(epoch===g0VoiceEpoch)$('chatNotice').textContent=e.message;}
}
$('g0Voice').onclick=()=>{g0VoiceEnabled=!g0VoiceEnabled;$('g0Voice').setAttribute('aria-pressed',String(g0VoiceEnabled));$('g0Voice').querySelector('img').src='/icons/'+(g0VoiceEnabled?'volume-up':'volume-x')+'.svg';if(!g0VoiceEnabled)stopG0Voice();};
$('g0Mic').onclick=async()=>{
 if(g0Recorder?.state==='recording'){g0Recorder.stop();return;}
 if(!$('token').value){$('chatNotice').textContent='Studio is disconnected. Open the GNOME launcher or use the Auto-connect URL from your terminal.';return;}
 stopG0Voice();const epoch=g0VoiceEpoch;
 try{
 const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(epoch!==g0VoiceEpoch){stream.getTracks().forEach(t=>t.stop());return;}
 g0Stream=stream;const recorder=new MediaRecorder(stream);g0Recorder=recorder;const chunks=[];
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
 recorder.onstop=async()=>{clearTimeout(g0RecordTimer);stream.getTracks().forEach(t=>t.stop());if(epoch!==g0VoiceEpoch)return;$('g0Mic').setAttribute('aria-pressed','false');$('chatNotice').textContent='Transcribing locally…';try{const response=await voiceFetch('/g0/transcribe',new Blob(chunks,{type:recorder.mimeType}),recorder.mimeType);const data=await response.json();if(epoch!==g0VoiceEpoch)return;$('chatDraft').value=[$('chatDraft').value,data.text].filter(Boolean).join(' ').slice(0,16000);$('chatDraft').focus();$('chatNotice').textContent='Review your transcript, then send.';}catch(e){if(epoch===g0VoiceEpoch)$('chatNotice').textContent=e.message;}};
 recorder.start();$('g0Mic').setAttribute('aria-pressed','true');$('chatNotice').textContent='Recording locally · click microphone to stop';g0RecordTimer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop();},60000);
 }catch(e){if(epoch===g0VoiceEpoch){stopG0Voice();$('chatNotice').textContent='Microphone unavailable: '+e.message;}}
};

// Batch 87 — compact composer grows only when text needs more room.
for (const id of ['chatDraft','g0HomeDraft']) {
  const draft = $(id);
  const resize = () => { draft.style.height = '44px'; draft.style.height = `${Math.min(144, Math.max(44, draft.scrollHeight))}px`; };
  draft.addEventListener('input', resize);
  draft.addEventListener('focus', resize);
  draft.addEventListener('blur', resize);
}

// Batch 88: upward model picker, backed by the existing authenticated select.
for(const key of ['g0Model','g0HomeModel']){
 const select=$(key), wrapper=select.parentElement;select.hidden=true;
 const trigger=document.createElement('button');trigger.type='button';trigger.className='g0-model-trigger';trigger.setAttribute('aria-expanded','false');
 const menu=document.createElement('div');menu.className='g0-model-menu';menu.hidden=true;
 wrapper.append(trigger,menu);
 const update=()=>{trigger.textContent=(select.value||'Local model')+' ⌃';};
 const close=()=>{menu.hidden=true;trigger.setAttribute('aria-expanded','false');};
 trigger.onclick=async()=>{if(select.disabled)return;if(!menu.hidden){close();return;}const loaded=await refreshG0Models();menu.replaceChildren();const heading=document.createElement('strong');heading.textContent='Local Ollama · CPU';menu.append(heading);if(!loaded){const note=document.createElement('p');note.className='g0-model-note';note.textContent=$('token').value?'Ollama unavailable — showing last known choices.':'Connect Studio to discover installed models.';menu.append(note);}for(const option of select.options){const b=document.createElement('button');b.type='button';b.textContent=option.value+(option.selected?' ✓':'');b.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change'));update();close();trigger.focus();};menu.append(b);}menu.hidden=false;trigger.setAttribute('aria-expanded','true');};
 select.addEventListener('change',update);new MutationObserver(update).observe(select,{childList:true});
 document.addEventListener('click',e=>{if(!wrapper.contains(e.target))close();});document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});update();
}

// Batch 95: native, keyboard-accessible artwork viewer; local assets only.
{
  const dialog = $('assetLightbox');
  const full = $('assetFullImage');
  let opener = null;
  document.querySelectorAll('#agentG0Panel .asset-art').forEach(button => {
    button.addEventListener('click', () => {
      const image = button.querySelector('img');
      opener = button;
      full.src = image.getAttribute('src');
      full.alt = image.alt;
      $('assetFullCaption').textContent = image.alt;
      dialog.showModal();
      $('assetClose').focus();
    });
  });
  $('assetClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => { full.removeAttribute('src'); opener?.focus(); });
  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
}

const missionFields=['title','objective','deliverables','constraints','acceptance'];
$('journalComposeForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;try{const entry=await request('/journals/compose','POST',Object.fromEntries(missionFields.map(k=>[k,$('mission-'+k).value])));$('missionPreview').textContent=entry.markdown;$('missionStatus').textContent='Saved to Obsidian. Mission logged, boss. Execution awaits authorization.';}catch(e){$('missionStatus').textContent=e.message;}finally{button.disabled=false;}};

function missionChat(message){if(message.toLowerCase()==='/journal'){missionDraft={};g0Line('Agent G0','Alright, boss. Mission control is open. What are we calling this operation?');return true;}if(!missionDraft)return false;if(message.toLowerCase()==='/cancel'){missionDraft=null;g0Line('Agent G0','Mission draft stood down.');return true;}const key=missionFields.find(k=>!missionDraft[k]);if(key){missionDraft[key]=message;const next=missionFields.find(k=>!missionDraft[k]);const questions={objective:'What are we trying to achieve?',deliverables:'What do you want delivered?',constraints:'What are the limits, permissions and constraints?',acceptance:'How do we know we nailed it?'};g0Line('Agent G0',next?questions[next]:'Mission brief ready. Type /review to inspect and approve it in the Journal form, or /cancel.');return true;}if(message.toLowerCase()==='/review'){for(const k of missionFields)$('mission-'+k).value=missionDraft[k];missionDraft=null;location.hash='journalsPanel';selectModule();$('journalCompose').scrollIntoView();return true;}g0Line('Agent G0','Type /review to inspect the brief, or /cancel.');return true;}

// Mission control uses authenticated, same-origin Studio endpoints.
let mcRefreshing=false, mcSnapshot="";
function deliveryPanel(job){const d=document.createElement('details');d.dataset.key=job.id+job.digest+'delivery';const summary=document.createElement('summary');summary.textContent='Artifacts & Deliverables';const content=document.createElement('div');d.append(summary,content);d.addEventListener('toggle',async()=>{if(!d.open)return;content.textContent='Loading release artifacts…';try{const route='/mission-delivery?'+new URLSearchParams({id:job.id,digest:job.digest});const {files}=await request(route);content.replaceChildren();if(!files.length)content.textContent='No ZIP found in the release directory.';for(const f of files){const row=document.createElement('div');row.className='mcReportLink';const label=document.createElement('span');label.textContent=f.name+' · '+Math.ceil(f.size/1024)+' KB';const button=document.createElement('button');button.textContent='Download ZIP';button.onclick=async()=>{try{const session=generation;const r=await fetch(route+'&file='+encodeURIComponent(f.name),{headers:{authorization:'Bearer '+$('token').value}});if(!r.ok)throw Error('Download unavailable');const blob=await r.blob();if(session!==generation)return;const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){$('mcStatus').textContent=e.message;}};row.append(label,button);content.append(row);}}catch(e){content.textContent=e.message;}});return d;}
async function refreshMissions(){if(mcRefreshing)return;mcRefreshing=true;try{const data=await request('/missions');void refreshRuntimes();$('mcStatus').textContent=(data.running?'G0: Team on duty.':'G0: Standing by, boss.')+' · '+(data.daemon?'Background service · ':'')+data.vault+(data.error?' · '+data.error:'');const counts=['queued','running','report-ready','blocked','interrupted'];$('mcMetrics').replaceChildren(...counts.map(state=>{const el=document.createElement('div');const n=document.createElement('strong');n.textContent=data.jobs.filter(j=>j.status===state).length;const label=document.createElement('span');label.textContent=state==='report-ready'?'Reports ready':state;el.append(n,label);return el;}));$('mcStart').disabled=data.running;$('mcPause').disabled=!data.running;const snapshot=JSON.stringify([data.entries,data.jobs,data.workspaceEnabled,$('mcFilter').value]);if(snapshot===mcSnapshot)return;mcSnapshot=snapshot;const opened=new Set([...document.querySelectorAll('#missionControl details[open]')].map(d=>d.dataset.key));$('mcEntries').replaceChildren();$('mcJobs').replaceChildren();if(!data.entries.length)$('mcEntries').textContent='No journal entries yet. Create a mission to get moving.';if(!data.jobs.length)$('mcJobs').textContent='No executions yet. Authorize a mission and start the queue.';for(const entry of data.entries){const card=document.createElement('article');const title=document.createElement('h4');title.textContent=entry.title;card.append(title);const detail=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Review mission brief';const pre=document.createElement('pre');pre.textContent=entry.original;detail.dataset.key=entry.id;detail.open=opened.has(detail.dataset.key);detail.append(summary,pre);card.append(detail);const button=document.createElement('button');button.textContent=data.workspaceEnabled?'Authorize & queue (workspace-write)':'Authorize & queue (read-only)';button.disabled=entry.status!=='candidate'||data.jobs.some(j=>j.id===entry.id&&j.digest===entry.digest);button.onclick=async()=>{if(await studioConfirm(data.workspaceEnabled?'Authorize Codex specialists to modify the mission workspace and run configured tests?':'Authorize Codex specialists to analyze this exact mission in read-only mode?'))await missionAction({action:'approve',id:entry.id,digest:entry.digest,workspaceAuthorized:data.workspaceEnabled===true});};card.append(button);$('mcEntries').append(card);}for(const job of data.jobs.filter(j=>$('mcFilter').value==='all'||j.status===$('mcFilter').value).slice().reverse()){const card=document.createElement('article');const title=document.createElement('h4');title.textContent=job.title;const state=document.createElement('span');state.className='mcState';state.dataset.state=job.status;state.textContent=job.status;card.append(title,state,missionProgress(job));const team=card.querySelector(".mcTeam");if(team)team.open=opened.has(team.dataset.key);if(data.workspaceEnabled&&job.status==='report-ready'&&!job.workspaceAuthorized&&job.report?.mode==='read-only'){const retry=document.createElement('button');retry.textContent='Authorize engineering retry';retry.onclick=async()=>{if(await studioConfirm('Authorize isolated workspace engineering for this exact existing mission?')){try{await request('/missions','POST',{action:'retry-engineering',id:job.id,digest:job.digest,workspaceAuthorized:true});await missionAction({action:'start'});}catch(e){$('mcStatus').textContent=e.message;}}};card.append(retry);}if(job.events?.length){const d=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Specialist activity · '+String(job.events.length).padStart(2,'0');const pre=document.createElement('pre');pre.textContent=job.events.map(e=>e.at+' · '+e.role+' · '+e.state+(e.text?'\n'+e.text:'')).join('\n');d.dataset.key=job.id+job.digest+'activity';d.open=opened.has(d.dataset.key);const copy=document.createElement('button');copy.type='button';copy.className='mcCopy';copy.title='Copy specialist activity';copy.setAttribute('aria-label',copy.title);copy.append(mcIcon('copy'));copy.onclick=async e=>{e.preventDefault();e.stopPropagation();try{await navigator.clipboard.writeText(pre.textContent);$('mcStatus').textContent='Specialist activity copied.';}catch(err){$('mcStatus').textContent='Copy failed: '+err.message;}};const toolbar=document.createElement("div");toolbar.className="mcLogToolbar";toolbar.append(copy);d.append(summary,pre);const logRow=document.createElement("div");logRow.className="mcLogRow";logRow.append(d,toolbar);card.append(logRow);}if(job.report?.obsidianReport){const path=document.createElement('p');path.className='mcReportLink';const label=document.createElement('span');label.textContent='Obsidian mission report';path.append(mcIcon('book-open'),label,mcCopyButton(job.report.obsidianReport,'Copy report path'));path.title=job.report.obsidianReport;card.append(path);}const engineering=job.report?.engineering;if(job.status==='blocked'&&job.workspaceAuthorized&&job.report?.workspace&&data.workspaceEnabled){const retry=document.createElement('button');retry.textContent='Validate existing release';retry.onclick=async()=>{if(await studioConfirm('Run the discovered Python scripts/check_release.py in the existing mission workspace? This executes generated code as your user. Review the checker first.')){try{await request('/missions','POST',{action:'retry-validation',id:job.id,digest:job.digest,workspaceAuthorized:true});await missionAction({action:'start'});}catch(e){$('mcStatus').textContent=e.message;}}};card.append(retry);}if(engineering){const d=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Engineering validation · '+engineering.validation;const pre=document.createElement('pre');pre.textContent=JSON.stringify({workspace:job.report.workspace,...engineering},null,2);d.dataset.key=job.id+job.digest+summary.textContent;d.open=opened.has(d.dataset.key);d.append(summary,pre);card.append(d);if(engineering.validation==='not-configured'){const hint=document.createElement('p');hint.className='mcBlockHint';hint.textContent='The specialists finished, but no independent test command was configured. Review the existing workspace and use Validate existing release if a supported checker exists. This release is not accepted.';card.append(hint);}}if(job.status==='report-ready'&&engineering?.validation==='passed'){const delivery=deliveryPanel(job);card.append(delivery);delivery.open=opened.has(delivery.dataset.key);if(job.workspaceAuthorized===true)card.append(runtimeLaunchPanel(job));}const reports=job.report?.agents||[];const reportGroup=document.createElement("details");reportGroup.className="mcReports";reportGroup.dataset.key=job.id+job.digest+"reports";reportGroup.open=opened.has(reportGroup.dataset.key);const reportHeading=document.createElement("summary");reportHeading.textContent="Specialist reports · "+reports.length;reportGroup.append(reportHeading);for(const report of reports){const d=document.createElement('details');const summary=document.createElement('summary');summary.textContent=report.role;const pre=document.createElement('pre');pre.textContent=report.text;d.dataset.key=job.id+job.digest+summary.textContent;d.open=opened.has(d.dataset.key);d.append(summary,pre);reportGroup.append(d);}if(reports.length)card.append(reportGroup);if(job.error||typeof job.report==='string'){const pre=document.createElement('pre');pre.textContent=job.error||job.report;card.append(pre);}$('mcJobs').append(card);}}catch(e){$('mcStatus').textContent='G0: Mission control unavailable. Check Vault setup or worker lock. '+e.message;}finally{mcRefreshing=false;}}
async function missionAction(body){try{await request('/missions','POST',body);await refreshMissions();}catch(e){$('mcStatus').textContent='G0: Operation blocked. '+e.message;}}
$('mcRefresh').onclick=refreshMissions;$('mcStart').onclick=()=>missionAction({action:'start'});$('mcPause').onclick=()=>missionAction({action:'pause'});

$('mcFilter').onchange=refreshMissions;
setInterval(()=>{if(document.visibilityState==='visible' && $('token').value && $('missionControl').getClientRects().length)void refreshMissions();},5000);

// Alpha.19 — runtime operations are independent of mission polling and ZIP delivery.
let runtimeRefreshing=false,runtimeSnapshot='',runtimeBusy=false;
function clearRuntimeEvidence(){runtimeSnapshot='';$('runtimeApps').replaceChildren();$('runtimeStatus').textContent='Connect to load applications.';}
async function runtimeRequest(path='/application-runtime',body){
 const session=generation;
 const r=await fetch(path,{method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(body?120000:15000),headers:{authorization:'Bearer '+$('token').value,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(session!==generation)throw Error('Disconnected');
 if(!r.ok)throw Error(data.error||'Runtime request failed: '+r.status);return data;
}
function runtimeLaunchPanel(job){
 const box=document.createElement('div');box.className='runtimeLaunch';
 const button=document.createElement('button');button.type='button';button.textContent='Review & launch WebApp';
 const result=document.createElement('div');result.className='runtimeDiscovery';box.append(button,result);
 button.onclick=async()=>{
  const session=generation;button.disabled=true;result.textContent='Discovering application entry points…';
  try{
   const data=await runtimeRequest('/application-runtime?'+new URLSearchParams({id:job.id,digest:job.digest}));
   if(session!==generation)return;
   result.replaceChildren();
   if(!data.candidates.length){result.textContent='No supported WebApp entry found. Review the project or add a runtime manifest.';return;}
   const label=document.createElement('label');label.textContent='Application entry point';
   const select=document.createElement('select');label.append(select);
   for(const p of data.candidates){const option=document.createElement('option');option.value=p.id;option.textContent=p.kind+' · '+p.project+'/'+p.entry;select.append(option);}
   const launch=document.createElement('button');launch.type='button';launch.textContent='Launch WebApp';
   launch.onclick=async()=>{
    const p=data.candidates.find(x=>x.id===select.value);
    if(!p||runtimeBusy||session!==generation)return;
    if(!await studioConfirm('Launch '+p.project+'/'+p.entry+' ('+p.kind+') in an independent runtime copy? This runs reviewed code as your user, not in an OS sandbox. The application must respect its allocated loopback port.'))return;
    if(session!==generation)return;
    await applyRuntimeAction({action:'launch',id:job.id,digest:job.digest,candidate:p.id,confirm:true},launch,session);
   };
   result.append(label,launch);
  }catch(e){if(session===generation)result.textContent=e.message;}finally{button.disabled=false;}
 };
 return box;
}
async function applyRuntimeAction(body,button,session=generation){
 if(runtimeBusy||session!==generation)return;
 runtimeBusy=true;button.disabled=true;$('runtimeStatus').textContent='Runtime operation in progress…';
 try{
  await runtimeRequest('/application-runtime',body);
  if(session===generation){$('runtimeStatus').textContent='Runtime action accepted. Monitoring health…';await refreshRuntimes(true);}
 }catch(e){if(session===generation)$('runtimeStatus').textContent='Runtime operation blocked: '+e.message;}
 finally{runtimeBusy=false;button.disabled=false;}
}
async function refreshRuntimes(force=false){
 if(runtimeRefreshing||(!force&&runtimeBusy)||!$('token').value)return;
 runtimeRefreshing=true;const session=generation;
 try{
  const {applications}=await runtimeRequest();
  if(session!==generation)return;
  const snapshot=JSON.stringify(applications);
  if(snapshot===runtimeSnapshot&&!force)return;
  runtimeSnapshot=snapshot;const cards=[];
  for(const app of applications){
   const card=document.createElement('article');card.className='runtimeCard';
   const title=document.createElement('h4');title.textContent=app.title;
   const state=document.createElement('span');state.className='mcState';state.dataset.state=app.state;state.textContent=app.state;
   const entry=document.createElement('p');entry.textContent=app.plan.kind+' · '+app.plan.project+'/'+app.plan.entry+(app.port?' · Port '+app.port:'');
   const health=document.createElement('p');health.className='runtimeHealth';health.textContent=app.health;
   const actions=document.createElement('div');actions.className='runtimeActions';
   if(app.state==='running'&&app.url&&/^http:\/\/127\.0\.0\.1:\d+\/$/.test(app.url)){
    const open=document.createElement('a');open.href=app.url;open.target='_blank';open.rel='noopener noreferrer';open.textContent='Open WebApp';actions.append(open);
   }
   const active=['starting','running','unhealthy','stop-failed'].includes(app.state);
   if(active){
    const stop=document.createElement('button');stop.type='button';stop.textContent='Stop';
    stop.onclick=async()=>{if(await studioConfirm('Stop only the owned application session for '+app.title+'?'))await applyRuntimeAction({action:'stop',id:app.id,digest:app.digest,confirm:true},stop,session);};actions.append(stop);
   }
   if(app.state!=='stopping'){
    const restart=document.createElement('button');restart.type='button';restart.textContent=active?'Restart':'Launch again';
    restart.onclick=async()=>{if(await studioConfirm('Launch a fresh copy of the registered entry point for '+app.title+'? Runtime changes in the previous copy are not preserved. Review the original application code first.'))await applyRuntimeAction({action:'restart',id:app.id,digest:app.digest,candidate:app.plan.id,confirm:true},restart,session);};actions.append(restart);
   }
   card.append(title,state,entry,health,actions);
   if(app.syncError){const warning=document.createElement('p');warning.className='mcBlockHint';warning.textContent='Obsidian sync pending: '+app.syncError;card.append(warning);}
   else if(app.note){const note=document.createElement('p');note.className='mcReportLink';const label=document.createElement('span');label.textContent='Obsidian runtime note';note.append(mcIcon('book-open'),label,mcCopyButton(app.note,'Copy runtime note path'));card.append(note);}
   cards.push(card);
  }
  $('runtimeApps').replaceChildren(...cards);
  if(!cards.length)$('runtimeApps').textContent='No applications registered. Choose Review & launch WebApp on a validated mission.';
  $('runtimeStatus').textContent=cards.length?cards.length+' registered · '+applications.filter(a=>a.state==='running').length+' healthy':'Ready for application discovery.';
 }catch(e){if(session===generation){runtimeSnapshot='';$('runtimeApps').replaceChildren();$('runtimeStatus').textContent='Runtime registry unavailable: '+e.message;}}
 finally{runtimeRefreshing=false;}
}
$('runtimeRefresh').onclick=()=>void refreshRuntimes(true);
setInterval(()=>{if(document.visibilityState==='visible'&&$('token').value&&$('missionControl').getClientRects().length)void refreshRuntimes();},2500);
