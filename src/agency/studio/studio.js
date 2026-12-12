const $=id=>document.getElementById(id);
let generation=0;
async function request(path,method='GET',body){const session=generation;const r=await fetch(path,{method,redirect:'error',signal:AbortSignal.timeout(15000),headers:{authorization:'Bearer '+$('token').value,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});if(session!==generation)throw Error("Disconnected");if(!r.ok)throw Error('Request failed: '+r.status);const data=await r.json();if(session!==generation)throw Error("Disconnected");return data;}
function show(id,value){$(id).textContent=JSON.stringify(value,null,2);}
function action(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>safe(fn);return b;}
async function refresh(){const data=await request('/overview');$('library').hidden=!data.knowledgeAccess;renderSchedules(data);const selected=$('agent').value;$('agent').replaceChildren(...data.agents.map(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.id+' · '+a.state;o.disabled=['suspended','retired'].includes(a.state);return o;}));if(data.agents.some(a=>a.id===selected))$('agent').value=selected;$('tasks').replaceChildren(...data.tasks.map(t=>{const row=document.createElement('div');row.textContent=t.agent+' · '+t.status+' · '+t.id;row.append(action('View',async()=>show('result',await request('/tasks/'+t.id))));if(['queued','running'].includes(t.status))row.append(action('Cancel',async()=>{await request('/tasks/'+t.id,'DELETE');await refresh();}));else row.append(action('Remove',async()=>{await request('/history/'+t.id,'DELETE');await refresh();}));return row;}));for(const key of ['schedule','workflows','metrics','diagnostics','providers','providerMetrics','tools','procedures','memory','knowledge'])show(key,data[key]);$('status').textContent='Connected';}
async function safe(fn){try{await fn();}catch(e){$('status').textContent=e.message;}}
$('refresh').onclick=()=>safe(refresh);$('submit').onclick=()=>safe(async()=>{show('result',await request('/tasks','POST',{agent:$('agent').value,objective:$('objective').value}));await refresh();});

// Never interpret retrieved content as markup or agent instructions.
$('token').oninput=()=>{
  generation++;
  $('agent').replaceChildren();
  $('scheduler').hidden=true;
  $('planned').replaceChildren();
  $('library').hidden=true;
  $('hits').replaceChildren();
  $('tasks').replaceChildren();
  for(const el of document.querySelectorAll('pre'))el.textContent='';
  $('status').textContent='Disconnected';
};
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
      if(!confirm('Delete the entire document from '+hit.source+'?'))return;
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
      if(!confirm('Cancel this scheduled task?'))return;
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
  if(!confirm('Schedule one tool-free step for '+agent+' at '+new Date(due).toLocaleString()+'?'))return;
  await request('/schedules','POST',{key:crypto.randomUUID(),agent,objective,due,confirm:true});
  await refresh();
});
