// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Opt-in composition root for trusted hosts. Existing SDK paths remain compatible.
import {OrganizationPolicy,ProcedureRegistry} from './procedures.js';
import { createConfiguredRuntime } from './configuration.js';
import { TaskQueue, createAgencyServer } from './integration.js';
import { SecurityPolicy, TraceCollector } from './security-observability.js';
import { AgentFactory } from './factory.js';
import { AgentTeams } from './teams.js';
import { AgencySupervisor } from './supervisor.js';
import { CapabilityRegistry } from './capabilities.js';
import { ProtocolRegistry, SkillRegistry } from './knowledge-skills.js';
import { ProviderIntelligence } from './provider-intelligence.js';
import { ToolEngine } from './tool-engine.js';
import { WorkflowJournal } from './workflow-journal.js';
import { WorkflowEngine, DeveloperToolkit } from './developer-workflows.js';
import { AgentLifecycle, DurableTaskQueue, LifecyclePlanner } from './lifecycle.js';
import { GovernancePolicy } from './governance.js';
import { AgencyOrchestrator } from './orchestrator.js';
import { AgentMemoryStore } from './memory.js';
import { AdaptiveProfiles } from './adaptive-profiles.js';
import { WorkflowEvents } from './production.js';
import { TaskGraph } from "./task-graph.js";

export function createFoundation(config, {manager, approvalKeys, organizationPolicy, routing, auditKey, auditCheckpoint, providerFile, agents=['assistant','developer','reviewer'], queue:limits, traceLimit=1000, traceFile, registryFile, lifecycleFile, queueFile, inferenceBudget, workflowEvents=false, graphStore,workflowFile,workflowStore,workflowCheckpointStore}={}) {
  if(organizationPolicy!==undefined&&!(organizationPolicy instanceof OrganizationPolicy))throw Error('Invalid organization policy');
  const protocols=new ProtocolRegistry(registryFile);
  const traces = new TraceCollector({limit:traceLimit,file:traceFile});
  let core;
  try {core=createConfiguredRuntime(config,{manager,auditKey,auditCheckpoint,onEvent:event=>traces.record(event)});}
  catch(error){traces.close();throw error;}
  core.agency.requireToolProfiles();
  if(inferenceBudget)core.agency.setInferenceBudget(inferenceBudget);
  const policy = new SecurityPolicy({...core.config.runtime,...core.config.governance,agents});
  const lifecycle=lifecycleFile ? new AgentLifecycle(core.agency,{file:lifecycleFile,agents}) : null;
  const basePolicy=new GovernancePolicy({...core.config.runtime,...core.config.governance});
  core.runtime.policy = lifecycle ? {authorizeAgent(id,tools,steps,duration){lifecycle.assertActive(id);return basePolicy.authorize(tools,steps,duration);}} : policy;
  if(organizationPolicy)core.agency.setToolGuard(tool=>organizationPolicy.check('tool',tool));
  core.agency.setExecutionGuard(id=>{
    organizationPolicy?.check('agent',id);
    ensureRunning();
    if(lifecycle)lifecycle.assertActive(id);
    else policy.authorizeAgent(id,[],1,1);
  });
  let state='running', closing;
  const active=new Set(), servers=new Set();
  const ensureRunning=()=>{if(state!=='running')throw new Error('Foundation is closing or closed');};
  const gateway=Object.freeze({agency:core.agency,assertActive(id){core.agency.assertExecutable(id);},async run(agent,objective,options={}){
    ensureRunning();
    organizationPolicy?.check('agent',agent);
    if(organizationPolicy)for(const tool of options.tools??[])organizationPolicy.check('tool',tool);
    const controller=new AbortController();
    const signal=options.signal ? AbortSignal.any([controller.signal,options.signal]) : controller.signal;
    const entry={controller}; active.add(entry);
    entry.done=Promise.resolve().then(()=>core.runtime.run(agent,objective,{...options,signal}));
    try{return await entry.done;}finally{active.delete(entry);}
  }});
  let providers;
  try { providers=new ProviderIntelligence(core.agency,{file:providerFile,priority:routing?.priority}); }
  catch(error){lifecycle?.close();traces.close();throw error;}
  if(routing!==undefined){
    try{
      if(!routing||!Array.isArray(routing.routes)||!routing.routes.length||routing.routes.length>100||
        Object.keys(routing).some(k=>!['routes','pins','required','fallback','priority'].includes(k))||
        (routing.fallback!==undefined&&typeof routing.fallback!=='boolean')||
        (routing.required!==undefined&&!Array.isArray(routing.required))||
        (routing.pins!==undefined&&(!routing.pins||typeof routing.pins!=='object'||Array.isArray(routing.pins))))
        throw Error('Invalid provider routing configuration');
      for(const route of routing.routes)providers.register(route);
      for(const [agent,id] of Object.entries(routing.pins??{}))providers.pin(agent,id);
      const required=[...new Set(['text',...(routing.required??[])])];
      if(!providers.eligible('assistant',required).length)throw Error('No capable route');
      const fallback=routing.fallback===true;
      core.runtime.infer=(agent,prompt,request)=>providers.run(agent,prompt,{...request,required,fallback});
    }catch(error){providers.close();lifecycle?.close();traces.close();throw error;}
  }
  const queue=queueFile ? new DurableTaskQueue(gateway,{...limits,file:queueFile}) : new TaskQueue(gateway,limits);
  const capabilities=new CapabilityRegistry(core.agency,registryFile);
  const orchestrator=new AgencyOrchestrator(core.agency,gateway);
  const workflows=new WorkflowEngine(gateway,{store:workflowStore,checkpointStore:workflowCheckpointStore});
  const journal=workflowFile?new WorkflowJournal(workflowFile,workflows,approvalKeys):null;
  const teams=new AgentTeams(core.agency,{file:registryFile});
  const supervisor=new AgencySupervisor(core.agency,gateway,{teams});
  const skills=new SkillRegistry(core.agency,capabilities,protocols,registryFile,organizationPolicy);
  const procedures=new ProcedureRegistry(gateway,skills,{file:registryFile,policy:organizationPolicy});
  const services=Object.freeze({...(auditKey!==undefined?{verifyAudit:()=>{ensureRunning();return core.runtime.audit.verify();}}:{}),providers,tools:new ToolEngine(core.agency),...(journal?{journal}:{}),...(lifecycle?{lifecycle,planner:new LifecyclePlanner(gateway,orchestrator)}:{}),factory:new AgentFactory(core.agency,core.config.governance),teams,supervisor,capabilities,protocols,skills,procedures,workflows,...(workflowEvents?{events:new WorkflowEvents(workflows)}:{}),developer:new DeveloperToolkit(gateway),orchestrator,traces,graph:new TaskGraph(gateway,{store:graphStore,journal})});
  return Object.freeze({config:core.config,agency:core.agency,services,gateway,queue,get state(){return state;},
    configureIntelligence({memory,profiles}){ensureRunning();if(!(memory instanceof AgentMemoryStore)||!(profiles instanceof AdaptiveProfiles))throw new TypeError("Invalid intelligence services");if(active.size)throw new Error("Active tasks");if(core.runtime.memoryStore||core.runtime.adaptiveProfiles)throw new Error("Intelligence already configured");core.runtime.memoryStore=memory;core.runtime.adaptiveProfiles=profiles;},
    createServer(options){ensureRunning();const server=createAgencyServer(queue,options);let listening, disposed=false;
      const handle=Object.freeze({listen(port){ensureRunning();if(disposed)throw new Error('Server closed');if(listening)throw new Error('Server already started');listening=server.listen(port);return listening;},async close(){disposed=true;if(listening){await listening;await server.close();listening=undefined;}servers.delete(handle);}});servers.add(handle);return handle;},
    close(){if(closing)return closing;state='closing';queue.close();for(const entry of active)entry.controller.abort();closing=(async()=>{const results=await Promise.allSettled([...servers].map(s=>s.close()).concat([...active].map(e=>e.done)));await journal?.close();if(queueFile)await queue.dispose();if(lifecycle)lifecycle.close();providers.close();traces.close();state='closed';const errors=results.filter(r=>r.status==='rejected').map(r=>r.reason);if(errors.length)throw new AggregateError(errors,'Foundation shutdown errors');})();return closing;}
  });
}
