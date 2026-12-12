// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local-only planning benchmark. Never dispatch the proposed stages.
import {TaskGraph} from '../src/agency/task-graph.js';
import {pathToFileURL} from 'node:url';
const agents=['assistant','developer','reviewer'];
const objective='Plan a CSV import release. Use exactly four stages. Start with assistant defining the CSV schema. Then independently assign developer to implement the parser and reviewer to design malformed input tests, each depending only on the schema. Finish with assistant creating a release recommendation based directly on both branches. Write concrete objectives.';
export async function evaluatePlanning(run){
  const graph=new TaskGraph({agency:{agents:{get(id){if(!agents.includes(id))throw Error('Unknown agent');}}},run});
  const plan=await graph.propose('assistant',objective,{agents,maxSteps:8});
  const roots=plan.filter(s=>!s.dependsOn.length);
  const branches=plan.filter(s=>s.dependsOn.length===1);
  const end=plan.find(s=>s.dependsOn.length===2);
  if(plan.length!==4||roots.length!==1||roots[0].agent!=='assistant'||branches.length!==2||
    !['developer','reviewer'].every(a=>branches.some(s=>s.agent===a))||end?.agent!=='assistant'||
    !branches.every(s=>s.dependsOn[0]===roots[0].id&&end.dependsOn.includes(s.id)))
    throw Error('Expected independent branches and a direct join');
  return {objective,plan,semanticReviewRequired:true};
}
async function live(model){
  if(!model)throw Error('Provide an installed Ollama model name');
  const signal=AbortSignal.timeout(90000);
  async function local(path,options){
    const response=await fetch('http://127.0.0.1:11434/api/'+path,{...options,signal,redirect:'error'});
    if(!response.ok)throw Error('Ollama HTTP '+response.status);
    return response.json();
  }
  const installed=(await local('tags')).models.find(m=>m.name===model);
  if(!installed)throw Error('Model absent from local inventory');
  const result=await evaluatePlanning(async(_,prompt)=>{
    const data=await local('generate',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({model,prompt,stream:false,options:{temperature:0,num_predict:1500}})});
    if(data.done!==true||data.model!==model||typeof data.response!=='string')throw Error('Incomplete or unexpected response');
    return {status:'completed',answer:data.response};
  });
  console.log(JSON.stringify({model,digest:installed.digest,...result},null,2));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await live(process.argv[2]);
