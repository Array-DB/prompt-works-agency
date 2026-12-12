// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {createGroundZerro} from './ground-zerro.js';
import {MemoryEngine} from './memory-engine.js';
import {readFileSync} from 'node:fs';
import {createAgencyServer,createIntegratedAgency} from './integration.js';
import {createFoundation} from './foundation.js';
import {TraceCollector,securityDiagnostics} from './security-observability.js';
const asset=name=>readFileSync(new URL('./studio/'+name,import.meta.url),'utf8');
export function createStudio(config,{manager,token,queue,organizationPolicy,lifecycleFile,queueFile,providerIntelligence,toolEngine,memoryDirectory,scheduleAccess=false,knowledgeAccess=false,workflowReports=()=>[],groundZerro}={}) {
  const traces=new TraceCollector();
  const framework=groundZerro?.foundation??((lifecycleFile||organizationPolicy!==undefined)?createFoundation(config,{manager,queue,organizationPolicy,lifecycleFile,queueFile}):createIntegratedAgency(config,{manager,queue,onEvent:event=>traces.record(event)}));
  const memoryEngine=groundZerro?.memoryEngine??(memoryDirectory&&framework.services?new MemoryEngine(framework.agency,framework.services.teams,{directory:memoryDirectory,guard:id=>framework.gateway.assertActive(id)}):null);
  providerIntelligence??=framework.services?.providers;
  toolEngine??=framework.services?.tools;
  const collector=framework.services?.traces??traces;
  const overview=async()=>({procedures:framework.services?.procedures.list()??[],scheduleAccess:scheduleAccess===true && !!groundZerro,schedule:framework.services?.journal?.list()??[],knowledgeAccess:knowledgeAccess===true && !!groundZerro,knowledge:groundZerro?.knowledge?.inventory()??null,memory:memoryEngine?.inventory(framework.agency.agents.list().map(a=>a.id))??[],tools:toolEngine?.list()??[],providers:providerIntelligence?.diagnostics()??[],providerMetrics:providerIntelligence?.metrics()??[],agents:framework.agency.agents.list().map(a=>({id:a.id,state:framework.services?.lifecycle?.get(a.id)?.state??'unmanaged'})),tasks:framework.queue.list().map(({id,agent,status})=>({id,agent,status})),metrics:collector.metrics(),diagnostics:securityDiagnostics({traces:collector}),workflows:(await workflowReports()).slice(0,100).map(({id,status})=>({id,status}))});
  const server=createAgencyServer(framework.queue,{token,studio:{journal:scheduleAccess===true?groundZerro?.foundation.services.journal:null,mascot:readFileSync(new URL('../../assets/agency-mascot.webp',import.meta.url)),documents:knowledgeAccess===true?groundZerro?.knowledge:null,html:asset('index.html'),js:asset('studio.js'),css:asset('studio.css'),overview}});
  let closing;
  async function shutdown(){
    try{await server.close();}
    finally{
      if(groundZerro)await groundZerro.close();
      else try{if(framework.close)await framework.close();else framework.queue.close();}
      finally{await memoryEngine?.close();}
    }
  }
  return {...framework,traces:collector,server,...(memoryEngine?{memoryEngine}:{}),close(){return closing??=shutdown();}};
}

// Explicit persistent composition; Studio and research share one governed queue.
export async function createResearchStudio(config,{directory,token,manager,scheduleAccess=false,knowledgeAccess=false,...options}={}) {
  const groundZerro=await createGroundZerro(config,{directory,manager,...options});
  try {
    const studio=createStudio(config,{token,groundZerro,scheduleAccess,workflowReports:groundZerro.workflowSummaries,knowledgeAccess});
    return {...studio,groundZerro};
  } catch(error) { await groundZerro.close(); throw error; }
}
