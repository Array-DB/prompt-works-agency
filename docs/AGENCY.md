# Prompt Works Agency — Foundation alpha.1

Copyright (c) PromptWorks. Created and developed by Antonio. Powered by PromptWorks AGI-G0.
License: PromptWorks Dual License v1.0 (see LICENSE).

## Install and run
Node.js 22.5+ required. From the extracted source directory run `npm ci`, then `npm link` if global commands are desired. Both `agency` and `prompt-works` use the existing CLI. `agency agents list` lists profiles; `agency agents run developer "Explain async functions"` runs a provider-backed text task. Configure a provider using the existing CLI first.

## SDK
```js
import { createAgency } from '@prompt-works/agency';
const agency = createAgency();
agency.agents.register({id:'teacher',instructions:'Explain concepts simply.'});
console.log(await agency.run('teacher','Explain JavaScript promises'));
```
The SDK reuses the provider manager and its configured fallback behavior. It does not execute model-generated tool calls or persist agent conversations. Custom host tools require explicit allowlisting and validation; this is not a sandbox. Legacy CLI execution permissions are unchanged.

## Roadmap
- 3.0.0-alpha.1: package identity, CLI alias, SDK, registries, explicit host tool permissions, tests.
- Remaining 3.0.0: integrate agent execution loop, permission enforcement across legacy tools, lifecycle/events, security review, live provider testing.
- 3.1.0: agent teams, supervisor, delegation and shared memory.
- 3.2.0: workflows, scheduling, checkpoints and MCP.
- 3.3.0: semantic memory, RAG, routing and evaluations.
- 4.0.0: Studio and IDE integration.

Existing CLI, configuration and data paths remain unchanged. Existing graphics and historical documentation may still show CLI branding. No live provider calls are required for the new unit tests.

## Alpha.2 runtime example

```js
import { createAgency, AgentRuntime, TaskStore } from '@prompt-works/agency';
const agency = createAgency({ allowedTools: ['echo'] });
agency.tools.register({ id: 'echo', description: 'Echo a string',
  validate: value => typeof value === 'string', execute: value => value });
const runtime = new AgentRuntime(agency, { store: new TaskStore('./tasks') });
const task = await runtime.run('assistant', 'Use echo to repeat hello, then report the result.',
  { tools: ['echo'], maxSteps: 4 });
console.log(task);
```

Requires a configured provider. The runtime expects plain JSON model responses; invalid responses fail closed. See FOUNDATION.md for limitations.

## Agent Factory (alpha.3)

The host registers immutable, versioned blueprints and creates unique agent instances.
Factory tool permissions default to none; runtime task permissions and SDK host permissions still apply.

```js
import { createAgency, AgentFactory, AgentRuntime } from '@prompt-works/agency';
const agency = createAgency();
const factory = new AgentFactory(agency);
factory.register({ id: 'researcher', instructions: 'Summarize supplied information accurately.' });
const agent = factory.create('researcher');
await factory.save(agent.id, './agency-instances');
const task = await new AgentRuntime(agency).run(agent.id, 'Explain the scientific method.');
console.log(task);
```

Restore with `factory.restore(id, directory)` after registering the same trusted blueprint version in a fresh Agency instance. Instance records store identity and blueprint reference only; blueprint definitions are host-managed and must be registered again. Use a trusted local storage directory. No model-driven agent creation, automatic task recovery, or sandboxing is introduced by this release.

## Cognitive Architecture (alpha.4)

`CognitiveEngine(agency, runtime)` adds advisory planning, bounded runtime execution, host-defined evaluation and advisory reflection. Call `run(agent, objective, {criteria, tools, maxSteps, signal, provider, model})`. Each criterion has a unique `id`, `description` and trusted host `check(task)` returning true to pass. Reports contain plan, task, evaluations, reflection and status. Only host checks determine acceptance. Planning and reflection add two provider calls beyond the runtime step budget. Reports are returned to the host; only runtime task checkpoints are persisted. No automatic retries, self-modification or delegation are performed. Cancellation remains cooperative.


### Beta integration
Use `new SnapshotStore(directory)` with `factory.saveBlueprints(store)` and `factory.restoreBlueprints(store, id)` to persist host-defined blueprints. Restore revalidates current permissions and rejects duplicate versions. Pass `{store}` as the third argument to `new CognitiveEngine(agency, runtime, {store})` to persist reports. Snapshots contain potentially sensitive task data; use a trusted private directory. No automatic task replay or recovery is implemented.

## Beta.2 — Runtime reliability and governance

```js
import { createAgency, AgentRuntime, TaskStore, GovernancePolicy, AuditLog, RecoveryManager } from '@prompt-works/agency';
const agency = createAgency();
const store = new TaskStore('./agency-data/tasks');
const runtime = new AgentRuntime(agency, {
  store,
  policy: new GovernancePolicy({ allowedTools: [], maxSteps: 5, maxDurationMs: 30000 }),
  audit: new AuditLog('./agency-data/audit.jsonl'),
});
const task = await runtime.run('assistant', 'Explain the scientific method.');
console.log(await new RecoveryManager(store).inspect(task.id));
```

The policy is optional and intersects with existing host, agent and task permissions. Duration checks are cooperative at action boundaries; they cannot interrupt an in-flight provider or tool. They apply to AgentRuntime only, not cognitive planning/reflection or the legacy CLI. Audit records omit prompts and tool data, but task checkpoints still contain them. Audit storage is not tamper-proof. Recovery inspection flags pending actions as uncertain and never automatically replays them. Clean dependency installation and live providers remain unverified.

### RC.1: governed CLI tasks

`agency agents task assistant "Explain the scientific method" --store ./agency-tasks --max-duration-ms 30000` runs the SDK runtime with no tools. The JSON result includes the task ID. `agency agents inspect <id> --store ./agency-tasks` reads the checkpoint without replaying actions. Legacy CLI commands retain their existing behavior. CognitiveEngine accepts `maxDurationMs` (default 300000), shared across planning, execution, evaluation and reflection; limits remain cooperative and do not interrupt in-flight calls.

## RC.2 hardening

`agency doctor` and `providerDiagnostics()` report local provider configuration only. No connectivity or credential validity is tested. Ollama can report configured while offline. Diagnostics omit credentials and raw exception messages. Recovery inspection rejects unknown task and step states; it never replays actions. Cognitive options are validated before inference.

Run `node examples/offline-cognitive-agent.mjs` for a deterministic, tool-free SDK example using a simulated provider. This is not a live inference benchmark.

Validation: 58/58 tests passed on Node 22.16.0 using recovered dependencies. Clean installation, live provider testing, automatic resumption and OS isolation remain outstanding.

## RC.3 — Trusted project configuration

`loadAgencyConfig(file)` validates schema version 1 and resolves storage paths relative to the configuration file. `validateAgencyConfig(object, base)` validates an in-memory object. `createConfiguredRuntime(config, {manager, onEvent})` returns `{agency, runtime, config}` with host permissions, optional task storage and audit logging. Register tool implementations explicitly on `agency.tools` before requesting them. Configuration is trusted host input, not a sandbox or a model-controlled document. Unknown keys are rejected; automatic replay is unsupported. Storage is disabled by default and remains plaintext.

CLI: `agency agents task assistant "Explain the scientific method" --config examples/agency.config.json`. CLI tasks remain tool-free; explicit CLI budgets are capped by the configuration policy. `--store` and `--config` cannot be combined. Relative paths in the example resolve under `examples/`. Provider credentials remain in existing provider configuration.

Validation: 61 tests passed with recovered original dependencies on Node 22.16.0. Clean offline npm installation failed because yoga-layout 3.2.1 was not cached. Live inference, connectivity probes and automatic recovery remain unverified or unimplemented.

## Configured runtime defaults (RC.5)

When task options are omitted, configured runtimes use the host configuration budgets. Explicit options remain capped by governance. Direct AgentRuntime instances retain legacy defaults.

## Collaborative Intelligence (3.1.0-alpha.1)

`AgencyOrchestrator(agency, runtime)` runs 1–20 host-defined sequential stages. Each stage specifies `agent`, `objective`, and `maxSteps`. The sum of allocations cannot exceed the workflow `maxSteps` (1–100). The shared duration is cooperative; in-flight calls cannot be interrupted. Stages are tool-free and fail fast. Previous answers are untrusted model context, not authority. No dynamic delegation, parallelism, automatic replay or persistent workflow state is implemented.

```js
import { createAgency, AgentRuntime, AgencyOrchestrator } from '@prompt-works/agency';
const agency = createAgency();
const orchestrator = new AgencyOrchestrator(agency, new AgentRuntime(agency));
const report = await orchestrator.run('Explain a concept', {
  maxSteps: 4,
  stages: [
    { agent: 'assistant', objective: 'Draft an explanation', maxSteps: 2 },
    { agent: 'reviewer', objective: 'Review the draft', maxSteps: 2 }
  ]
});
console.log(report);
```

### Teams and communication (3.1.0-alpha.2)

`new AgentTeams(agency)` registers immutable `{id, members:[{agent,role}]}` definitions. Agent identities must already exist. `save(store)` and `restore(store,id)` use SnapshotStore; restore rejects duplicate teams and validates all entries before committing. Re-register factory agents before restoring their teams.

`new TeamMailbox(team,{maxMessages:100})` supports `send({from,to,body})` and `inbox(agent)`. Messages are immutable text, limited to 16000 characters. The mailbox is in-memory and host-mediated; sender identity is not cryptographically authenticated. It does not dispatch tasks, grant permissions or automatically inject messages into model prompts. Existing orchestrator remains unchanged.

### Delegation Engine (3.1.0-alpha.3)

`new DelegationEngine(runtime, team, {maxSteps:20,maxDepth:3,maxDurationMs:30000})` creates a host-owned session. `assign({from,to,objective,parentId,maxSteps})` reserves steps permanently for that session. `execute(id,{signal})` runs a pending record once, without tools. Child assignments require a completed parent and its recipient as sender. `list()` returns detached records. Deadlines start at construction and are cooperative. No automatic delegation, persistence, parallel execution or permission expansion is provided.

## Shared Resource Governance (3.1.0-alpha.4)

Import `SharedResourceBudget` from the SDK and create a single host-owned instance with `maxSteps` (1–100) and `maxDurationMs`. Pass it as `sharedBudget` to `AgentRuntime.run`, `AgencyOrchestrator.run`, or the `DelegationEngine` constructor. Direct runs reserve their effective step cap, workflows reserve all stage allocations, and delegations reserve on assignment. Internal runtime calls are not charged twice. `snapshot()` reports reserved and remaining steps and remaining milliseconds. Reservations are synchronous, conservative and never refunded. Deadlines start at budget construction and are cooperative. This is opt-in, in-process accounting, not token, monetary, OS, cognitive-engine or legacy CLI enforcement. A cancelled direct run can still reserve steps. Do not treat it as a security boundary against untrusted host code.

## Collaborative Integration (3.1.0-beta.1)

`AgencySupervisor(agency, runtime, {store})` owns a team registry. Register teams with `registerTeam({id,members})`, then call `run(teamId, objective, {stages,maxSteps,maxDurationMs,signal})`. Stages contain `from`, `to`, `objective`, `maxSteps`; each next sender must be the previous recipient. Up to ten stages, total allocation validated before inference. Encoded combined objective and stage text is capped at 3500 characters. Prior answers are truncated to 2000 characters and passed as untrusted context, with host-mediated mailbox records. The supervisor uses DelegationEngine, not AgencyOrchestrator; the latter remains independently available. Each run owns a new shared budget. Optional SnapshotStore persists final reports only; storage failures propagate. No automatic replay, tool execution, parallelism or model-controlled delegation. Reports may contain sensitive plaintext. Run `node examples/offline-team.mjs` for a scripted demonstration.

### Collaborative evaluation (Beta.2)

`new CollaborativeEvaluator().evaluate(report, {criteria, signal, maxDurationMs})` evaluates a completed supervisor report using 1–20 unique trusted host checks. Each check receives a separate clone and must return exactly `true` to pass. Outcomes: accepted, rejected, failed (check error), cancelled, exhausted, or not-evaluated (execution did not complete). Metrics count delegation records, completed records, messages and reserved steps, not tokens or actual inference calls. Evaluation is separate from execution and has its own cooperative deadline. No automatic retries or model-generated executable checks. Save the evaluation separately with SnapshotStore if desired. Reports must come from trusted application storage; the evaluator does not authenticate their provenance.

### Collaborative release validation (3.1.0-rc.1)

Completed reports must contain at least one delegation, all completed. Invalid delegation states are rejected before host criteria run. Supervisor completion checks cancellation and the remaining shared deadline. Run `node --test test/collaborative-release.test.js` for persistence-to-evaluation, denied tool requests, inconsistent reports and cancellation coverage. Run `node examples/offline-evaluation.mjs` for a deterministic offline demonstration.

Validation: Node 22.16.0, 93 passing tests using recovered dependencies. Clean installation and live inference remain unverified. Deadlines are cooperative; snapshots are plaintext and not authenticated. This is not a production security certification.

## Persistent Memory Foundation (3.2.0-alpha.1)

`new AgentMemoryStore(agency, {file: './agency-data/memory.db'})` opens a separate SQLite store. Use `store.forAgent('developer')` to obtain a host-selected owner view with `remember({kind:'episodic',content:'...'})`, `search({query:'...',kind:'episodic',limit:20})`, and `forget(id)`. Call `store.close()` when finished. See `examples/offline-memory.mjs` for a restart demonstration. Working and episodic records are manually managed; no automatic context injection, semantic retrieval, shared memory, retention, or migration of legacy data. Owner identity is trusted host input, not authentication. Use a dedicated database per project/identity namespace; reusing an agent ID reuses its memory. SQLite is plaintext and deletion is not secure erasure. Search is literal substring matching with SQLite ASCII case folding. Use trusted paths and protect existing file permissions.

### Runtime memory (Alpha.2)
Configure `new AgentRuntime(agency, {memoryStore: store})` and pass `{memory:true}` to `run`. Only opted-in tasks retrieve up to five owner-scoped episodic matches using the objective substring (first 1000 characters). Each recalled excerpt is limited to 2000 characters and labeled untrusted. Working records are removed on normal termination; crashes may leave records. Completed outcomes are recorded as unverified, with task IDs and truncated objective/answer. Recording and cleanup errors are indicated in task.memory. Recall can send stored content to the selected provider; use only with appropriate consent. No automatic cognitive or supervisor integration, retention or encryption.

### 3.2.0-alpha.3 — Semantic and procedural memory

Owner-scoped `rememberFact({key, statement, source})` and `rememberProcedure({key, steps, source, version})` store structured JSON records with unverified provenance. Search by `kind: "semantic"` or `kind: "procedural"`. Versions are caller-supplied labels, not enforced unique revisions. No automatic execution, verification or recall of these categories.

### 3.2.0-alpha.4 — Shared agent memory

`SharedMemoryStore(teams, {file})` stores team-scoped records separately from private memory. Trusted hosts call `grant(team, agent, {read, write})`, `forMember(team, agent)` and `revoke(team, agent)`. Handles expose `remember({content,source})` and `search({query,limit})`. Grants are in-memory, deny by default, and reset on reopening. Records persist; team IDs must not be reused across unrelated organizations in the same database. No automatic sharing, deletion, runtime injection, authentication or encryption is provided. Run `node examples/offline-shared-memory.mjs` and `node --test test/shared-memory.test.js`. Requirement 03.08 is partial.


## v3.2.0-alpha.5 — Memory Retrieval & Embeddings

Added `MemoryRetriever({file, provider})` with a host-supplied `{id, dimensions, embed(text, {signal})}` adapter. Call `await retriever.search(memoryHandle, {query, limit, candidates, keywordWeight, signal})` and close with `retriever.close()`. Ranks at most 100 recent authorized records using cosine similarity and keyword overlap. Persistent cache is keyed by model ID, dimensions and record/content digest. Use a new model ID when embedding behavior changes. Shared permissions are rechecked after asynchronous embedding. Run `node examples/offline-retrieval.mjs`. Four new tests; 113 passing with recovered dependencies. No built-in local/cloud adapters, automatic runtime integration, cache eviction or secure deletion; vectors may retain sensitive information and cloud adapters may transmit memory content. Cancellation is cooperative. Next: Experience Engine.

## v3.2.0-beta.1 — Experience Engine

`ExperienceEngine(cognitiveEngine, memoryStore)` runs the cognitive cycle and persists accepted/rejected evaluation evidence in a separate `experience` memory category. `run(agent, objective, options)` returns `{report, experience}`; `recall(agent, {query, limit})` returns accepted records from up to 100 matching records. Reflections remain advisory and unverified. Cancelled, failed and exhausted runs are not recorded. Host code is trusted: `rememberExperience` is not a cryptographic provenance boundary. Records are bounded, may truncate objective/answer/reflection, and oversized serialized evidence fails explicitly. No automatic adaptation or runtime recall is enabled. Storage failures propagate after execution. See `examples/offline-experience.mjs` and `test/experience.test.js`.

## v3.2.0-beta.2 — Memory Governance & Consolidation

`MemoryGovernance({file})` opens an existing trusted SQLite database. Use `preview({scope: 'private', owner: 'developer', retentionDays: {working: 7}, deduplicate: true})` and explicitly call `apply(plan, {confirm: true})` after reviewing the immutable ID-only preview. Shared scope uses team ID as owner and `retentionDays: {shared: 30}`. No expiration is enabled by default. Exact episodic duplicates only are consolidated; evaluated experiences are preserved unless explicitly selected by retention policy. Run maintenance only while agents are idle. Apply is transactional, rejects stale selected records and removes matching vector entries in the same database. Separate caches, previously orphaned vectors, ordinary forget calls, secure erasure, automatic scheduling and cross-process authorization are not covered. Trusted host administration only, not an agent tool. Maximum 10,000 records per scope and 1,000 deletions per preview. Run `node examples/offline-memory-governance.mjs`. Five new tests; 123 passing with recovered dependencies. Next: Persistent Intelligence Validation.

## v3.2.0-rc.1 — Persistent Intelligence Validation

Private memory `forget(id)` now transactionally removes associated cached vectors in the same database, preserving owner checks. Accepted experience recall rejects malformed evidence, missing task identities and duplicate or missing check IDs. Three integration tests cover cognitive execution, reopening, retrieval, deletion, rollback and evidence validation. All 126 tests passed using recovered dependencies on Node 22.16.0. No new dependencies. Separate caches, previously orphaned vectors, secure erasure, cryptographic provenance, live provider testing and clean installation remain outstanding. Maintenance requires trusted host coordination. Next experimental development phase: v3.3 Adaptive Intelligence; this RC is not a stable release.


## v3.3.0-alpha.1 — Learning Engine

`LearningEngine(experience).propose(agent, {query, limit, analyze, signal})` recalls accepted owner-scoped evidence and calls a trusted host analyzer with a copy. The analyzer returns up to ten `{lesson, evidenceIds}` candidates. Proposals are immutable, unverified, in-memory only, and never applied automatically. Evidence is rechecked after analysis. Cancellation is cooperative; no analyzer timeout, model training, permission changes or cryptographic provenance. Run `node examples/offline-learning.mjs` and `node --test test/learning.test.js`. Full regression: 131/131 using recovered dependencies; clean install and live providers unverified. Next: persistent lesson registry and lifecycle.

## v3.3.0-alpha.2 — Lesson Engine

`LessonEngine(experience, {file})` stores unverified proposals in SQLite. `register(agent, proposal, {previousId})` checks accepted evidence in the latest 100 recalled experiences, rejects exact duplicate text and evidence sets, and creates a new immutable version with its own ID. `get(agent,id)`, `list(agent,{status,limit})`, `retire(agent,id,{confirm:true})`, and `close()` provide host-mediated management. Only proposed and retired states exist; validation and activation are not supported. Older versions remain proposed until explicitly retired. Evidence may disappear after registration; records are historical references, not proof of current validity. Trusted host identity is not authentication. No automatic behavior changes. Run `node examples/offline-lessons.mjs`.

## v3.3.0-alpha.3 — Learning Validation Engine

`new LearningValidationEngine(registry).validate(agent, lessonId, {criteria, signal, maxDurationMs})` evaluates proposed latest-version lessons using trusted host callbacks (`id`, `check`). Only exact true passes. Reports persist through `registry.validationReports(agent, lessonId)`. Accepted/rejected results update lesson status transactionally with the report. Cancelled, failed, exhausted or stale attempts do not promote lessons. Evidence is rechecked before acceptance; cross-database checks are not atomic. Deadlines are cooperative. Validation does not authorize activation; trusted host code can write reports and provenance is not cryptographic. Run `node examples/offline-learning-validation.mjs` and `node --test test/learning-validation.test.js`. Next: adaptive agent profiles.

## v3.3.0-alpha.4 — Adaptive Agent Profiles

`AdaptiveProfiles(agency, lessons, {file})` stores one explicitly approved guidance set per agent. `approve(agent, {lessonIds, confirm: true})` accepts up to ten unique, currently validated latest-version lessons with available evidence and accepted validation reports. An empty set clears guidance. `get(agent)` rechecks base configuration and lesson eligibility; it fails closed on stale evidence or revisions. Base instructions, tool permissions and provider settings are not modified. No runtime application, profile history or rollback yet. Trusted host identity and database paths are assumed; cross-connection checks are not atomic. See `examples/offline-adaptive-profiles.mjs` and `test/adaptive-profiles.test.js`.

## v3.3.0-alpha.5 — Behavioral Versioning & Rollback

AdaptiveProfiles now preserves sequential profile revisions. `history(agent, {limit, beforeVersion})` returns historical snapshots, not executable guidance. `approve` accepts optional `expectedVersion` (0 for a new profile). `rollback(agent, version, {confirm: true, expectedVersion})` appends a new revision after rechecking current base configuration and lesson eligibility. Existing Alpha.4 current records are imported lazily as version 1; overwritten historical records cannot be recovered. Profile history and current record updates are transactional. Do not mix older writers with this version. Cross-database evidence checks remain non-atomic. Runtime activation is not implemented.

## 3.3.0-beta.1 — Controlled Adaptive Execution

Configure `new AgentRuntime(agency, {adaptiveProfiles: profiles})` and pass `{adaptive: true}` to `run`. Baseline execution is unchanged. The runtime pins the current approved profile, checks the base configuration, and revalidates the profile before inference, after inference, and before tool invocation. Changed or invalid profiles fail closed at these boundaries. Guidance is advisory user-prompt data, not system instructions or tool authority. Task metadata records version and lesson IDs, not guidance text. Recalled memory context is kept outside checkpoint metadata. Run `node examples/offline-adaptive-execution.mjs` for a simulated demonstration. 151 regression tests passed with recovered dependencies on Node 22.16.0. No live provider or clean dependency installation verified. In-flight operations cannot be revoked; model outputs may repeat guidance. SDK runtime only; no automatic cognitive or legacy CLI integration.

## 3.3.0-beta.2 — Learning Governance & Evaluation

`AdaptiveEvaluator(runtime, {store})` compares baseline and adaptive tasks sequentially with identical host criteria, no tools or memory, a shared cooperative deadline and equal requested step budgets. `compare(agent, objective, {criteria, maxSteps, maxDurationMs, signal, provider, model})` returns `{report, snapshotId}`. Optional SnapshotStore persists reports. Any lost passing criterion triggers a rollback recommendation, never automatic rollback. Profile changes or incomplete tasks make results inconclusive. Mock inference is not evidence of real improvement. Provider fallback, ordering effects, trusted criteria and cooperative deadlines limit comparability. 155 regression tests passed using recovered dependencies; clean installation and live providers unverified.

## 3.3.0-rc.1 — Adaptive Intelligence Validation

159 regression tests passed on Node 22.16.0 using recovered dependencies. Four additional tests cover mixed-criterion regression, cooperative evaluation deadlines, simulated Alpha.4 profile migration and rollback, and direct memory/guidance exclusion from task event metadata and final checkpoint. Existing runtime behavior is unchanged. Earlier report persistence and rollback tests remain passing. This is a release candidate, not production certification. Live providers, clean installation, statistical benchmarks and independent security review remain unverified. Model outputs can repeat sensitive context; deadlines cannot interrupt in-flight callbacks. Next planned branch: 3.4 Generative Agency, with host authorization and bounded capabilities.

## 3.4.0-alpha.1 — Agent Blueprint Generator

`BlueprintGenerator(agency, {allowedTools, store})` proposes immutable configurations using `propose(parentId, objective, {signal})`, returning `{proposal, snapshotId}`. Requested tools must be registered and within both the parent profile and explicit host ceiling (empty by default). Proposals are not authorization; the host must review and separately register them with AgentFactory. Optional SnapshotStore persists untrusted proposal text. Cancellation is cooperative; a snapshot may remain if cancellation occurs during persistence. No automatic creation, execution, cryptographic provenance or recursive generation. 163 tests passed on Node 22.16.0 with recovered dependencies; live providers and clean installation remain unverified. Run `node examples/offline-blueprint-generator.mjs` for a deterministic example.

## 3.4.0-beta.2 — Capability Composition Engine

`CapabilityRegistry(agency)` registers immutable versioned tool bundles with exact dependency references (`id@version`) and conflicts by capability ID. `compose(parentId, refs, {allowedTools})` resolves dependencies and rejects missing references, cycles, conflicting versions, declared conflicts and tools outside parent and host ceilings. `BlueprintGenerator.propose` accepts host-selected `{capabilityRegistry, capabilities}` to further restrict proposed tools and record composition references. No new authority is granted; the existing runtime and factory checks remain separate. Registry is in-memory; no automatic capability selection or persistent registry. Four new tests; 167/167 passed using recovered dependencies on Node 22.16.0. Clean install and live providers unverified. Run `node examples/offline-capabilities.mjs`.

## 3.4.0-beta.2 — Consolidated Generative Agency

`GeneratedAgents(agency, runtime, {file, allowedParents, allowedTools, maxChildren, maxSteps, maxDurationMs, capabilityRegistry, specializations, sharedBudget})` provides a trusted-host SQLite authorization ledger. Submit a proposal, explicitly create or reject it, run or evaluate active children, and retire them. `SpecializationRegistry.register({id,instructions})` defines host role guidance. See `examples/offline-generated-agents.mjs` and `test/generated-agents.test.js`.

Default-deny parent/tool policy; lifetime creation quota includes failed and retired reservations. Generated execution is tool-free through this wrapper. Ledger survives restart but child registry identities are not automatically restored. Retirement blocks wrapper calls, not direct SDK calls or in-flight work. Factory side effects and ledger commits are not atomic; interrupted reservations are not replayed. Host identity and local database are trusted; audit is not tamper-proof. Evaluation is cooperative, not a hard timeout; optional shared budget covers runtime only. No live provider or clean dependency installation validation. Seven new tests, 174 total passed using recovered dependencies.


## 3.5.0-alpha.4 — Research toolkit

Explicit generated-agent restoration (`restore(id,{confirm:true})`) revalidates current creation policy and preserves identity. `BenchmarkRegistry`, `ExperimentEngine`, `ResearchRegistry` and `researchMetrics` provide host-defined versioned suites, repeated tool-free runs, shared step/time budgets, descriptive metrics and snapshot comparisons. Run `node examples/offline-research.mjs`. Five new tests; 179 total passing. Feature classifications unchanged. No autonomy score or statistical inference; callback implementations and resolved model versions are not fingerprinted. Direct SDK execution bypasses generated-agent retirement; research snapshots are trusted plaintext. Clean install and live provider tests remain outstanding.

## 3.7.0-alpha.1 — Provider and Tool Engine

`ProviderRouter(agency)` registers host-declared routes with capability labels and optional USD rates per million tokens. `probe(id, check)` records host-supplied availability and latency; `run(agent,prompt,{required})` selects eligible routes and records normalized usage. Existing provider fallback can select a different model; `matched` identifies this and pricing is omitted. Routing is advisory, not a capability enforcement boundary. Health and usage are in memory; no automatic polling or failed-request accounting. `ToolPlugins(agency)` registers trusted host tool bundles without granting permissions. `mcpTool(client,{id,remoteName,validate})` adapts an already initialized client to a registered tool; no MCP transport, discovery, handshake or server implementation. Run `node examples/offline-provider-tools.mjs`. Five new tests, 184 total passed with recovered dependencies; live providers and real MCP interoperability unverified. Original feature classifications unchanged.

## v3.9.0-alpha.1 — Developer Toolkit and Workflows

SDK exports: `indexProject(root, {maxFiles})`, `DeveloperToolkit(runtime).analyze(agent, mode, source, options)`, `scaffoldProject(parent, name, {confirm:true})`, `WorkflowEngine(runtime, {store}).run(stages, options)`. Stages require id, agent, objective and maxSteps; optional dependsOn references earlier stages, when is success or always, approval requires a host callback returning true, retries is 0–2. Total worst-case step allocation is checked before execution. Workflows are sequential and tool-free; reports optionally use SnapshotStore. Run `node examples/offline-developer-workflows.mjs`. Indexing is metadata and declared npm dependencies only; trusted local paths, not a sandbox. Scaffolding uses one fixed template and may leave partial files on I/O failure. Developer output is advisory. No YAML, event scheduling, automatic recovery or live provider validation. 190 tests passed with recovered dependencies.


### v3.11.0-alpha.1 — Knowledge, RAG, Protocols & Skills

Initial SDK: `KnowledgeBase(file)` ingests text and retrieves cited chunks; `augmentKnowledge` prepares untrusted evidence context. Optional host embedding adapter (`dimensions`, `embed`) enables hybrid scoring. `loadAgentInstructions(root)` explicitly reads root AGENTS.md. `ProtocolRegistry` and `SkillRegistry` provide in-memory versioned definitions and reuse capability permission ceilings. See `examples/offline-knowledge.mjs` and `test/knowledge-skills.test.js`. Retrieval scans the latest 100 documents; no automatic runtime integration, vector cache, nested instruction discovery, or skill execution. Existing feature classifications retained pending audit.


## v3.13.0-alpha.1 — Security and Observability

Initial SDK controls in `src/agency/security-observability.js`: SecurityPolicy (opt-in runtime agent allowlist), ProjectReader (bounded read-only access for trusted static trees), UsageBudget (manual conservative token/microUSD reservations), TraceCollector (bounded metadata buffer), securityDiagnostics (configuration inventory). Run `node examples/offline-security.mjs` and `node --test test/security-observability.test.js`. 200 tests passed with recovered dependencies on Node 22.16.0. No OS sandbox, hard provider spending enforcement, tamper-proof tracing, or independent security review. Filesystem checks do not protect against concurrent path replacement or hardlinks; do not use for hostile trees. Existing direct SDK and legacy CLI paths are not governed by these opt-in controls. Original feature classifications unchanged.

## v3.15.0-alpha.1 — Framework integration

`createIntegratedAgency(config, {manager, onEvent, queue})` composes the existing configured runtime with a bounded in-memory `TaskQueue`. `createAgencyServer(queue,{token})` exposes authenticated loopback-only POST /tasks, GET /tasks/:id and DELETE /tasks/:id (cancellation). Tasks are tool-free; a single trusted bearer credential grants access to all jobs. Generate a random token with node:crypto. Queue capacity includes completed jobs; host `remove(id)` releases terminal entries. Cancellation is cooperative; no durable queue, remote TLS, tenant isolation or automatic recovery. TypeScript declarations cover the `@prompt-works/agency/integration` subpath only, not the entire SDK. Run `node examples/offline-framework.mjs` and `node --test test/framework-integration.test.js`. The four new tests cover integration, queue bounds, cancellation and HTTP authorization. Full 131-feature audit remains outstanding.

## 4.1.0-alpha.1 — Studio and editor integration
Run `npm run studio -- --offline`, open http://127.0.0.1:8765 and enter the session token printed locally. Studio exposes agent IDs, task submission/status/cancellation/removal, trace counters and host-supplied workflow summaries. VS Code extension source is in extensions/vscode; set agency.port to the local Studio port. No browser or VS Code host validation yet. Workflow reports require an explicit host callback; no automatic workflow discovery. Local trusted bearer session only. Feature classifications retained pending full audit.

## v4.3.0-alpha.1 — Unified Agency Foundation

`createFoundation(config, options)` composes a shared Agency, governed gateway, queue, traces, factory, teams, capabilities, protocols, skills, workflows, developer toolkit and orchestrator. Default agent allowlist: assistant, developer, reviewer; custom identities must be explicitly listed by the trusted host. `close()` rejects new gateway work, requests cancellation, closes owned HTTP servers and waits for active calls. Run `node examples/offline-foundation.mjs`.

This is opt-in composition, not a mandatory security boundary. Direct Agency calls and legacy CLI remain separate; persistent memory, generated-agent lifecycle, Studio and other engines are not yet integrated. Shutdown is cooperative and can wait indefinitely for a non-returning provider. No new feature-matrix classifications are claimed.

### v4.4.0-alpha.1 — Durable lifecycle
Opt-in `createFoundation(config, { lifecycleFile, queueFile })` initializes SQLite-backed lifecycle and task records. `services.lifecycle.create`, `transition`, `enroll`, `list` manage identities; `services.planner.propose` and `execute` separate model planning from explicit host approval. Queue `inspect` and `retry(id,{confirm:true})` create a new linked task, never resume an old action. Use one trusted process per database. Plaintext storage; no automatic replay, no OS isolation, no automatic generated-agent ledger synchronization. Existing CLI and separate Agency instances are unaffected. In-flight operations cannot be forcibly stopped. Initial feature classifications retained pending validation.

## v4.5.0-alpha.1 — Security & resource enforcement

Optional Foundation `inferenceBudget` integrates `InferenceBudget` with every Agency.run call on that instance. Trusted synchronous estimates reserve positive token counts and integer microUSD before inference; unknown or excessive reported token usage locks subsequent calls. Reservations are not refunds or actual billing limits; provider retries and fallback can exceed estimates. Concurrent in-flight requests cannot be revoked. `IsolationGateway` requires a host-supplied backend and fails closed otherwise; it does not implement or certify OS isolation. `workspaceReadTool` wraps ProjectReader for trusted static trees; registration and host/agent/task permissions remain explicit. Runtime tool calls recheck lifecycle after asynchronous validation. Direct trusted host tool calls and legacy CLI remain separate. Five new regression tests; 219 total passed using recovered dependencies. No live provider, OS sandbox, clean install or independent security verification. Feature classifications unchanged.

### Production integration (4.6.0-alpha.1)

`DatabaseTools(file,{collections})` provides scoped JSON records with parameterized get/put; writes require `{confirm:true}`. Close explicitly. `BrowserGateway(adapter,{origins})` accepts HTTPS origins and calls a trusted `readPage` adapter; the adapter must enforce network and redirect restrictions before requests. `LanguageServerGateway(request,{documents})` accepts an initialized trusted LSP transport and permits hover, definition and references for listed documents. Results may contain other document locations. No browser or language server is bundled.

`parseWorkflowYAML(source)` supports a deliberately restricted YAML sequence of stage mappings, two-space indentation, JSON values or simple plain strings; no aliases, tags, comments on values or multiline scalars. `WorkflowEvents` registers such definitions and dispatches only with explicit host confirmation. Enable `workflowEvents:true` in Foundation options to expose `services.events`. No automatic subscriptions or durable event delivery. All adapters are host-facing, not automatically registered as model tools.

Example workflow:

```yaml
- id: research
  agent: assistant
  objective: "Review architecture"
  maxSteps: 2
```

## 5.0.0-alpha.1 — Ground Zerro research composition

See `docs/GROUND-ZERRO.md` for the integrated research SDK and limitations. Feature classifications unchanged; integration is experimental.


## v5.8.0-alpha.1 — Core graph execution

`foundation.services.graph` (or `new TaskGraph(gateway, {store})`) validates bounded dependency graphs, proposes model-generated plans, and executes host-approved tool-free stages in concurrent batches (1–8). Use `run(stages, {confirm:true, maxSteps:20, concurrency:2})`; each stage has `id`, `agent`, `objective`, `maxSteps`, and optional `dependsOn`. Supply `graphStore: new SnapshotStore(directory)` to create inspection-only checkpoints. `inspect(snapshotId)` identifies uncertain running stages; no automatic replay or resumption. Graph scheduling is separate from the durable queue and delegation ledger. Planning inference is outside stage allocations. Deadlines are cooperative; snapshots contain plaintext objectives and answers. All acceptance classifications remain pending. Five new graph tests passed; full suite 239/239 using recovered dependencies.

## 5.9.0-alpha.1 — Agent directory and Studio

Eight-milestone batches replace five. AgentDirectory supports durable tool-free proposals, explicit approval/rejection, lineage, scoped host-mediated messaging, inbox execution and graph planning. parseAgentDefinition supports JSON and restricted flat YAML. Studio supports `npm run studio -- --offline --persistent` with lifecycle state and durable queue. Directory is host-owned and must be closed before Foundation shutdown; not automatically integrated with Ground Zerro. Roles are proposal metadata, not permissions. Cross-database approval is not atomic; creating/uncertain records require manual inspection. No browser UI validation or live providers; 247 regression tests passed using recovered dependencies. Feature acceptance remains pending.


### v5.10.0-alpha.1 — Provider Intelligence

`ProviderIntelligence(agency, {file})` is an opt-in host service. Register explicit routes with id, provider, model, capabilities and optional USD per million token rates. `prefer(agent, route)` sets a session preference; `probe(id, check)` records host-provided health; `run(agent, prompt, {required, fallback})` uses exact provider requests and optionally retries eligible routes on selected HTTP statuses. `metrics()` aggregates SQLite attempt records; unknown costs remain null and totals cover priced attempts only. `diagnostics()` exposes route metadata. Call `close()` after use. Studio accepts an optional `providerIntelligence` instance for read-only diagnostics. Existing runtime and CLI routing are unchanged. Route declarations and health are host assertions; preferences and health are session-local. No live provider or browser verification; eight new tests passed, 255 total. Requirements 04.08–04.11 remain pending acceptance.

## 5.11.0-alpha.1 — Tool integration
`ToolEngine(agency)` registers host-approved flat schemas and tools, invokes through existing agent permissions, discovers allowlisted MCP inventory, imports explicitly selected MCP tools, exposes transport-neutral MCP handlers, and binds read-only database/browser adapters. `objectSchema({key:"string"})` constructs a supported schema. Studio accepts optional `toolEngine` for read-only inventory. No MCP transport, plugin filesystem discovery, actual browser backend, full JSON Schema, or automatic Studio wiring is supplied. Eight new tests; 263 passing with recovered dependencies. Formal acceptance remains pending.

## 5.12.0-alpha.1 — Persistent Intelligence
`MemoryEngine(agency, teams, {directory, provider, guard, retention})` composes private and shared memory, hybrid retrieval and retention in one SQLite file. Use `forAgent(id)` or `forMember(team,id)` for guarded handles, and `search(id,{query,hybrid:true})` for optional embedding retrieval. `ollamaEmbeddings({model,dimensions})` uses the fixed local Ollama endpoint; model installation and live service are required. Shared grants remain explicit and session-local. `maintain()` previews configured retention rules; `maintain({confirm:true})` recomputes and applies them, without a background scheduler. Duplicate deletion now checks the surviving anchor inside the transaction. Ground Zerro owns the composed engine and exposes `memoryEngine` alongside existing memory, experience and adaptive services; raw trusted-host interfaces remain available. Persistent Studio automatically displays recent per-agent record counts (up to 100 records per agent), not content. Studio does not automatically record task memory. Eight new tests passed, 271 total using recovered dependencies. Live Ollama, clean installation, browser rendering and independent security review remain unverified. No formal feature acceptance changes.
