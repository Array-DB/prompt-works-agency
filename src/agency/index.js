import {dispatchTool} from './tool-dispatch.js';
// PromptWorks Dual License v1.0 — Copyright (c) PromptWorks
// Foundation SDK: registries, explicit tool permissions, and provider-backed agents.
import { loadConfig } from '../config.js';
import { ProviderManager } from '../providers/manager.js';

export class Registry {
  #items = new Map();
  register(item) {
    if (!item || typeof item.id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(item.id)) throw new TypeError('Invalid registry id');
    if (this.#items.has(item.id)) throw new Error(`Duplicate id: ${item.id}`);
    const entry = Object.freeze({ ...item, ...(Array.isArray(item.tools) ? { tools: Object.freeze([...item.tools]) } : {}) });
    this.#items.set(entry.id, entry);
    return entry;
  }
  get(id) {
    if (!this.#items.has(id)) throw new Error(`Unknown id: ${id}`);
    return this.#items.get(id);
  }
  list() { return [...this.#items.values()]; }
}

export class Agency {
  #manager;
  #executionGuard;
  #toolGuard;
  setToolGuard(guard){
    if(this.#toolGuard||typeof guard!=='function')throw Error('Invalid tool guard');
    this.#toolGuard=guard;
  }
  #strictToolProfiles=false;
  requireToolProfiles(){this.#strictToolProfiles=true;}
  #inferenceBudget;
  setInferenceBudget(budget) { if(this.#inferenceBudget || typeof budget?.reserve!=="function" || typeof budget?.settle!=="function") throw new Error("Invalid inference budget"); this.#inferenceBudget=budget; }
  setExecutionGuard(guard) { if(this.#executionGuard || typeof guard!=='function')throw new Error('Invalid execution guard');this.#executionGuard=guard; }
  assertExecutable(id){this.#executionGuard?.(id);}
  #allowedTools;
  constructor({ manager, allowedTools = [] } = {}) {
    this.#manager = manager;
    this.#allowedTools = new Set(allowedTools);
    this.agents = new Registry();
    this.tools = new Registry();
    this.agents.register({ id: 'assistant', instructions: 'Assist the user accurately and explain limitations.' });
    this.agents.register({ id: 'developer', instructions: 'Provide software engineering guidance. Do not claim to have executed code.' });
    this.agents.register({ id: 'reviewer', instructions: 'Review supplied code for correctness, security and maintainability.' });
  }
  async run(id, prompt, { provider, model, signal, outputMode, strictTarget = false } = {}) {
    this.assertExecutable(id);
    const agent = this.agents.get(id);
    if (typeof prompt !== 'string' || !prompt.trim()) throw new TypeError('A non-empty prompt is required');
    if (typeof agent.instructions !== 'string') throw new TypeError('Agent instructions must be a string');
    signal?.throwIfAborted();
    const manager = this.#manager ??= new ProviderManager((()=>{const cfg=loadConfig(); return {...cfg,defaultProvider:'chatgpt',fallbackEnabled:false,providers:{...cfg.providers,chatgpt:{...cfg.providers.chatgpt,execution:true}}};})());
    if (!provider && !agent.provider && manager.cfg?.providers?.chatgpt?.execution) provider='chatgpt';
    const target = manager.parseTarget(manager.selectStartup({ provider: provider ?? agent.provider, model: model ?? agent.model }));
    if(strictTarget && ((provider!==undefined&&target.provider!==provider)||(model!==undefined&&target.model!==model)))
      throw Error('Provider target mismatch before dispatch');
    const request={...target,...(outputMode&&strictTarget?{outputMode}:{}),...(signal?{signal}:{}),
      system:agent.instructions,messages:[{role:'user',content:prompt}]};
    const prepared=outputMode&&strictTarget&&manager.prepareExact?manager.prepareExact(request):request;
    const reservation=this.#inferenceBudget?.reserve({agent:id,prompt:prepared.messages[0].content+
      (prepared.responseSchema?JSON.stringify(prepared.responseSchema):''),system:prepared.system,
      provider:target.provider,model:target.model});
    let result;
    try { result=await (strictTarget?manager.completeExact(request):manager.complete(request)); }
    catch (error) { if(reservation)this.#inferenceBudget.invalidate?.(reservation); throw error; }
    if(reservation)this.#inferenceBudget.settle(reservation,result.usage);
    this.assertExecutable(id);
    signal?.throwIfAborted();
    return { agent: id, text: result.text, provider: result.provider, model: result.model, usage: result.usage };
  }
  // Explicit host invocation only. Model responses cannot invoke these tools.
  canInvokeTool(id,agent) {
    if(typeof agent!=='string'||!this.#allowedTools.has(id))return false;
    try {
      this.assertExecutable(agent);
      this.#toolGuard?.(id);
      this.tools.get(id);
      const profile=this.agents.get(agent);
      return (!this.#strictToolProfiles&&!profile.tools)||profile.tools?.includes(id)===true;
    } catch {return false;}
  }
  async invokeTool(id, input, {agent,signal,validateScope}={}) {
    const authorize = () => {
      validateScope?.();
      this.#toolGuard?.(id);
      if (agent !== undefined) {
        this.assertExecutable(agent);
        const profile = this.agents.get(agent);
        if ((this.#strictToolProfiles || profile.tools) && !profile.tools?.includes(id))
          throw Error(`Agent tool permission denied: ${id}`);
      }
      return this.#allowedTools.has(id);
    };
    return dispatchTool({id,input,signal,authorize,
      validate: value => {
        const tool = this.tools.get(id);
        if (typeof tool.execute !== 'function' || typeof tool.validate !== 'function')
          throw new TypeError('Tool requires execute and validate functions');
        return tool.validate(value);
      },
      execute: value => this.tools.get(id).execute(value,{agent,signal})
    });
  }
}
export const createAgency = options => new Agency(options);
export { AgentRuntime, TaskStore } from './runtime.js';
export { AgentFactory } from './factory.js';

export { CognitiveEngine } from './cognition.js';

export { SnapshotStore } from './persistence.js';

export { GovernancePolicy, ResourceGovernor, SharedResourceBudget, AuditLog, RecoveryManager } from './governance.js';
export { providerDiagnostics } from './diagnostics.js';
export { validateAgencyConfig, loadAgencyConfig, createConfiguredRuntime } from './configuration.js';

export { AgencyOrchestrator } from './orchestrator.js';
export { AgentTeams, TeamMailbox } from './teams.js';
export { DelegationEngine } from './delegation.js';

export { AgencySupervisor } from './supervisor.js';

export { CollaborativeEvaluator,workerCriterion } from './evaluation.js';

export { AgentMemoryStore } from './memory.js';

export { SharedMemoryStore } from "./shared-memory.js";
export { MemoryRetriever,contextEmbeddings } from './retrieval.js';

export { ExperienceEngine } from "./experience.js";
export { MemoryGovernance } from './memory-governance.js';

export { LearningEngine } from "./learning.js";

export { LessonEngine } from './lessons.js';

export { LearningValidationEngine } from "./learning-validation.js";

export { AdaptiveProfiles } from "./adaptive-profiles.js";

export { AdaptiveEvaluator } from "./adaptive-evaluation.js";

export { BlueprintGenerator } from "./blueprint-generator.js";

export { CapabilityRegistry } from "./capabilities.js";

export { GeneratedAgents, SpecializationRegistry } from "./generated-agents.js";

export { BenchmarkRegistry, ExperimentEngine, ResearchRegistry, researchMetrics } from './research.js';
export { ProviderRouter, normalizeUsage, ToolPlugins, mcpTool } from './provider-tools.js';
export { indexProject, searchProject, analyzeDependencies, DeveloperToolkit, scaffoldProject, WorkflowEngine } from './developer-workflows.js';
export { KnowledgeBase, augmentKnowledge, loadAgentInstructions, ProtocolRegistry, SkillRegistry } from './knowledge-skills.js';
export { SecurityPolicy, ProjectReader, UsageBudget, TraceCollector, securityDiagnostics } from './security-observability.js';
export { TaskQueue, createAgencyServer, createIntegratedAgency, createAgencyClient } from './integration.js';
export {createStudio} from './studio.js';

export { createFoundation } from './foundation.js';

export { AgentLifecycle, DurableTaskQueue, LifecyclePlanner } from "./lifecycle.js";

export { InferenceBudget, IsolationGateway, workspaceReadTool } from "./enforcement.js";
export { DatabaseTools, BrowserGateway, LanguageServerGateway, parseWorkflowYAML, WorkflowEvents } from './production.js';

export { createGroundZerro } from "./ground-zerro.js";

export { SecretBroker, ScopedWorkspace } from "./security-controls.js";

export { TaskGraph } from "./task-graph.js";
export { AgentDirectory, parseAgentDefinition } from './agent-directory.js';

export { ProviderIntelligence } from "./provider-intelligence.js";
export { ToolEngine, compileToolSchema, objectSchema } from './tool-engine.js';

export {MemoryEngine,ollamaEmbeddings} from './memory-engine.js';

export {createResearchStudio} from './studio.js';
export {createBrowserReader} from './browser-reader.js';

export {OrganizationPolicy,ProcedureRegistry} from './procedures.js';
export {miniLMEmbeddings} from './minilm.js';
