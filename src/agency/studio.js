import {createApplicationRuntimeManager} from '../../ground-zerro/application-runtime.mjs';
import {createChatMission} from '../../ground-zerro/chat-mission.mjs';
import {createDaemonClient} from '../../ground-zerro/mission-daemon-client.mjs';
import {createMissionControl} from '../../ground-zerro/mission-control.mjs';
import {createJournalComposer} from '../../ground-zerro/journal-compose.mjs';
import {journalDesktopStatus,createJournalDesktop} from '../../ground-zerro/journal-desktop.mjs';
import {studioTeamIcons} from '../../ground-zerro/studio-team.mjs';
import {journalsReport} from '../../ground-zerro/journals-report.mjs';
import {operationsReports} from '../../ground-zerro/operations-reports.mjs';
import {studioReports} from '../../ground-zerro/studio-reports.mjs';
import {readMatrix} from '../../ground-zerro/neural-capability-matrix.mjs';
import {readCube} from '../../ground-zerro/cube.mjs';
import {readRuntime} from '../../ground-zerro/runtime.mjs';
import {rotorReports} from '../../ground-zerro/rotor.mjs';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {createGroundZerro} from './ground-zerro.js';
import {MemoryEngine} from './memory-engine.js';
import {readFileSync} from 'node:fs';
import {createAgencyServer,createIntegratedAgency} from './integration.js';
import {createFoundation} from './foundation.js';
import {TraceCollector,securityDiagnostics} from './security-observability.js';
const releaseVersion=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;
const asset=name=>readFileSync(new URL('./studio/'+name,import.meta.url),'utf8');
export function createStudio(config,{manager,token,queue,organizationPolicy,lifecycleFile,queueFile,providerIntelligence,toolEngine,memoryDirectory,scheduleAccess=false,knowledgeAccess=false,workflowReports=()=>[],journalsConfig,groundZerro,desktopHandoff}={}) {
  // Validate and load static assets before allocating framework resources.
  if(typeof token!=='string'||!/^[A-Za-z0-9._~-]{32,256}$/.test(token))throw new TypeError('Invalid API token');
  if(desktopHandoff!==undefined&&typeof desktopHandoff?.redeem!=='function')throw new TypeError('Invalid desktop handoff');
  const staticAssets={menuArt:Object.fromEntries(["Ground_Zerro_Logo.png","Neon_Logo.png","menu-agent.webp","menu-clover.webp","menu-astronaut.webp","agent-g0.webp","agent-g0-mission-control.webp","agent-g0-orchestrator.webp","agent-g0-poster.webp","world-model-ground-zerro.webp","agency-home-art.webp"].map(name=>[name,readFileSync(new URL(`../../assets/${name}`,import.meta.url))])),neuralNetwork:readFileSync(new URL('../../assets/neural-network.webp',import.meta.url)),neuralCapabilityMatrix:readFileSync(new URL('../../assets/neural-capability-matrix.webp',import.meta.url)),logo:readFileSync(new URL('../../assets/agency-logo.webp',import.meta.url)),icons:Object.fromEntries(['house', 'box', 'cog', 'network', 'sparkles', 'clipboard-check', 'book-open', 'calendar-clock', 'shield-check', 'activity', 'settings', 'plus', 'mic', 'arrow-up', 'square-pen', 'volume-x', 'volume-up', 'copy', 'share', 'pencil', ...studioTeamIcons].filter((name,index,names)=>names.indexOf(name)===index).map(name=>{return [name,readFileSync(new URL(`./studio/icons/${name}.svg`,import.meta.url))];})),team:readFileSync(new URL('../../assets/agency-team.webp',import.meta.url)),guide:readFileSync(new URL('../../assets/agency-studio-guide.webp',import.meta.url)),mascot:readFileSync(new URL('../../assets/agency-mascot.webp',import.meta.url)),html:asset('index.html').replace(/AGENCY STUDIO · v[^ ·<]+/,'AGENCY STUDIO · v'+releaseVersion),js:asset('studio.js'),css:asset('studio.css')};
  const traces=new TraceCollector();
  const framework=groundZerro?.foundation??((lifecycleFile||organizationPolicy!==undefined)?createFoundation(config,{manager,queue,organizationPolicy,lifecycleFile,queueFile}):createIntegratedAgency(config,{manager,queue,onEvent:event=>traces.record(event)}));
  const memoryEngine=groundZerro?.memoryEngine??(memoryDirectory&&framework.services?new MemoryEngine(framework.agency,framework.services.teams,{directory:memoryDirectory,guard:id=>framework.gateway.assertActive(id)}):null);
  providerIntelligence??=framework.services?.providers;
  toolEngine??=framework.services?.tools;
  const collector=framework.services?.traces??traces;
  const overview=async()=>({journals:{...await journalsReport(journalsConfig),desktop:await journalDesktopStatus(journalsConfig)},g0Reports:await studioReports(),operations:await operationsReports(),neuralMatrix:await readMatrix(),constructCube:await readCube(),rotorRuntime:await readRuntime(),rotor:await rotorReports('./ground-zerro-data/experiments'),procedures:framework.services?.procedures.list()??[],scheduleAccess:scheduleAccess===true && !!groundZerro,schedule:framework.services?.journal?.list()??[],knowledgeAccess:knowledgeAccess===true && !!groundZerro,knowledge:groundZerro?.knowledge?.inventory()??null,memory:memoryEngine?.inventory(framework.agency.agents.list().map(a=>a.id))??[],tools:toolEngine?.list()??[],providers:providerIntelligence?.diagnostics()??[],providerMetrics:providerIntelligence?.metrics()??[],agents:framework.agency.agents.list().map(a=>({id:a.id,state:framework.services?.lifecycle?.get(a.id)?.state??'unmanaged'})),tasks:framework.queue.list().map(({id,agent,status})=>({id,agent,status})),metrics:collector.metrics(),diagnostics:securityDiagnostics({traces:collector}),workflows:(await workflowReports()).slice(0,100).map(({id,status})=>({id,status}))});
  const missionControl=journalsConfig?.vault?(process.env.PROMPT_WORKS_MISSION_DAEMON==='1'?createDaemonClient(journalsConfig):createMissionControl(journalsConfig)):null;
  const applicationRuntime=missionControl?createApplicationRuntimeManager({vault:journalsConfig.vault}):null;
  const journalCompose=journalsConfig?.vault?createJournalComposer(journalsConfig):undefined;
  const chatMission=journalCompose&&missionControl?createChatMission(journalsConfig,journalCompose,missionControl):undefined;
  const server=createAgencyServer(framework.queue,{token,studio:{journal:scheduleAccess===true?groundZerro?.foundation.services.journal:null,...staticAssets,missionControl,applicationRuntime,documents:knowledgeAccess===true?groundZerro?.knowledge:null,overview,desktopHandoff,journalCompose,chatMission,journalImport:journalsConfig?.vault?createJournalDesktop(journalsConfig):undefined}});
  let closing;
  async function shutdown(){
    try{await server.close();try{await applicationRuntime?.close();}finally{await missionControl?.close();}}
    finally{
      if(groundZerro)await groundZerro.close();
      else try{if(framework.close)await framework.close();else framework.queue.close();}
      finally{await memoryEngine?.close();}
    }
  }
  return {...framework,traces:collector,server,...(memoryEngine?{memoryEngine}:{}),close(){return closing??=shutdown();}};
}

// Explicit persistent composition; Studio and research share one governed queue.
export async function createResearchStudio(config,{directory,token,manager,scheduleAccess=false,knowledgeAccess=false,journalsConfig,desktopHandoff,...options}={}) {
  const groundZerro=await createGroundZerro(config,{directory,manager,...options});
  try {
    const studio=createStudio(config,{token,groundZerro,scheduleAccess,workflowReports:groundZerro.workflowSummaries,knowledgeAccess,journalsConfig,desktopHandoff});
    return {...studio,groundZerro};
  } catch(error) { await groundZerro.close(); throw error; }
}
