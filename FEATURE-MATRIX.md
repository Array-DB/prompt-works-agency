Current decisions are in [the 5.29 register](docs/ACCEPTANCE-5.29.md). The following is the original baseline.

# Master Feature Matrix

Baseline: v4.2.0-alpha.1 Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

Original specification: 131 requirements across 12 subsystems. Counts: 52 inherited, 20 initial Agency implementation, 59 partial, 0 outstanding. These are preliminary classifications carried forward from the audit, conservatively adjusted for host-mediated behavior; not functional certification.

I = inherited; A = initial Agency implementation; P = partial; O = outstanding. No status implies production readiness. Related source and tests are subsystem-level pointers; exact feature-level evidence remains to be mapped. Historical audit baseline: 205 regression tests passed.

## 1. Agency Core
Candidate evidence for this subsystem: `src/engine/turn.js; src/history/store.js`; `src/agency/runtime.js`; related Agency modules: `cognition.js; orchestrator.js; delegation.js; persistence.js` (relative to src/agency). Related regression file: `test/runtime.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 01.01 | Agent execution loop | A | `test/runtime.test.js` related; feature coverage unverified | Validation review |
| 01.02 | Tool calling | A | `test/runtime.test.js` related; feature coverage unverified | Validation review |
| 01.03 | Conversation management | I | Subsystem pointers above; feature test not mapped | Integration review |
| 01.04 | Interrupted tool history repair | I | Subsystem pointers above; feature test not mapped | Integration review |
| 01.05 | Autonomous task planning | P | Subsystem pointers above; feature test not mapped | 3.15 |
| 01.06 | Multi-agent orchestration | A | `test/runtime.test.js` related; feature coverage unverified | Validation review |
| 01.07 | Task decomposition | P | Subsystem pointers above; feature test not mapped | 3.15 |
| 01.08 | Agent delegation | A | `test/runtime.test.js` related; feature coverage unverified | Validation review |
| 01.09 | Parallel and sequential execution | P | Bounded concurrent queue and sequential workflows; test/framework-integration.test.js | 3.15 |
| 01.10 | Task queues and lifecycle management | P | In-memory queue, cooperative cancellation; test/framework-integration.test.js | 3.15 |
| 01.11 | Checkpoint and resume | P | Subsystem pointers above; feature test not mapped | 3.15 |

## 2. Agency Agents
Candidate evidence for this subsystem: `src/search/agents.js; src/protocols/agent-clean.md`; `src/agency/factory.js`; related Agency modules: `teams.js; supervisor.js; index.js` (relative to src/agency). Related regression file: `test/factory.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 02.01 | Search agents | I | Subsystem pointers above; feature test not mapped | Integration review |
| 02.02 | Agent Clean workflow | I | Subsystem pointers above; feature test not mapped | Integration review |
| 02.03 | Agent registry | A | `test/factory.test.js`, `test/blueprint-generator.test.js`; host-reviewed proposals | Validation review |
| 02.04 | Custom agent creation | A | `test/factory.test.js`, `test/blueprint-generator.test.js`; host-reviewed proposals | Validation review |
| 02.05 | Agent teams | A | `test/factory.test.js`, `test/blueprint-generator.test.js`; host-reviewed proposals | Validation review |
| 02.06 | Agent profiles and permissions | P | Subsystem pointers above; feature test not mapped | 3.4 |
| 02.07 | Agent-to-agent communication | P | Subsystem pointers above; feature test not mapped | 3.4 |
| 02.08 | Supervisor agents | P | Subsystem pointers above; feature test not mapped | 3.4 |
| 02.09 | YAML and JSON agent definitions | P | Subsystem pointers above; feature test not mapped | 3.4 |

## 3. Agency Memory
Candidate evidence for this subsystem: `src/engine/memory.js; src/engine/context.js; src/engine/persona.js; src/engine/network.js; src/engine/learn.js; src/engine/journalWatch.js`; `src/agency/persistence.js`; related Agency modules: `../engine/memory.js` (relative to src/agency). Related regression file: `test/integration.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 03.01 | SQLite persistent memory | A | `src/agency/memory.js`, `test/memory-foundation.test.js`: Persistent SQLite agent store; reopening test | Integration review |
| 03.02 | Cross-session memory | A | `src/agency/memory.js`, `test/memory-foundation.test.js`: Stable registered owner reopening test | Integration review |
| 03.03 | Project memory | I | Subsystem pointers above; feature test not mapped | Integration review |
| 03.04 | Persona engine | I | Subsystem pointers above; feature test not mapped | Integration review |
| 03.05 | Network memory | I | Subsystem pointers above; feature test not mapped | Integration review |
| 03.06 | Learning engine | I | `learning.js`, `lessons.js`; `test/learning.test.js`, `test/lessons.test.js`, `test/learning-validation.test.js`; `adaptive-profiles.js`, `test/adaptive-profiles.test.js`; version history and rollback tested; adaptive opt-in execution tested in test/adaptive-profiles.test.js | Integration review |
| 03.07 | Journal system | I | Subsystem pointers above; feature test not mapped | Integration review |
| 03.08 | Shared agent memory | P | Team-scoped SQLite records, host grants and revocation; runtime integration pending. `src/agency/shared-memory.js`, `test/shared-memory.test.js` | 3.2 |
| 03.09 | Semantic memory | P | `src/agency/memory.js`: structured unverified facts; `test/structured-memory.test.js` | 3.2 |
| 03.10 | Vector embeddings | P | `src/agency/retrieval.js`, `test/retrieval.test.js`: host adapter, persistent vectors and cosine ranking | 3.2 |
| 03.11 | Memory search and retrieval | P | `src/agency/memory.js`, `test/memory-foundation.test.js`: Literal search, kind filters and bounded results test; `test/memory-lifecycle.test.js`: opt-in bounded owner-scoped recall; `test/retrieval.test.js`: hybrid ranking and shared permission checks; `test/experience.test.js`: accepted experience recall | 3.2 |
| 03.12 | Memory retention policies | P | `src/agency/memory-governance.js`; `test/memory-governance.test.js`; explicit host maintenance only | 3.2 |

## 4. Agency Providers
Candidate evidence for this subsystem: `src/providers/`; `src/agency/diagnostics.js`; related Agency modules: `index.js; ../providers/manager.js` (relative to src/agency). Related regression file: `test/startup-provider.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 04.01 | Anthropic provider | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.02 | ChatGPT/Codex provider | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.03 | OpenAI-compatible provider | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.04 | Google Gemini provider | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.05 | Ollama provider | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.06 | Provider manager | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.07 | Automatic provider fallback | I | Subsystem pointers above; feature test not mapped | Integration review |
| 04.08 | Intelligent model routing | P | Subsystem pointers above; feature test not mapped | 3.6 |
| 04.09 | Per-agent model selection | A | `test/startup-provider.test.js` related; feature coverage unverified | Validation review |
| 04.10 | Cost and performance tracking | P | Subsystem pointers above; feature test not mapped | 3.6 |
| 04.11 | Provider health monitoring | P | Subsystem pointers above; feature test not mapped | 3.6 |

## 5. Agency Tools
Candidate evidence for this subsystem: `src/exec/; src/search/agents.js; src/edit/`; `src/agency/index.js`; related Agency modules: `runtime.js` (relative to src/agency). Related regression file: `test/agency.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 05.01 | Bash execution | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.02 | PowerShell module | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.03 | HTTP requests | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.04 | Search tools | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.05 | File editing | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.06 | Persistent shell sessions | I | Subsystem pointers above; feature test not mapped | Integration review |
| 05.07 | Tool registry | A | `test/agency.test.js` related; feature coverage unverified | Validation review |
| 05.08 | MCP client and server support | P | MCP adapter only; transport, discovery and server missing; `src/agency/index.js, src/agency/provider-tools.js; test/agency.test.js, test/provider-tools.test.js` (candidate pointers) | 4.3–4.6 |
| 05.09 | Custom tool plugins | P | Subsystem pointers above; feature test not mapped | 3.7 |
| 05.10 | Database tools | P | Scoped SQLite JSON records; production.js / production.test.js | 3.7 |
| 05.11 | Browser automation | P | Trusted browser adapter, no bundled browser; production.js / production.test.js | 3.7 |
| 05.12 | Structured tool validation | A | `test/agency.test.js` related; feature coverage unverified | Validation review |

## 6. Agency Developer
Candidate evidence for this subsystem: `src/edit/; src/engine/context.js`; `src/agency/index.js`; related Agency modules: `../edit/; ../search/agents.js` (relative to src/agency). Related regression file: `test/agency.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 06.01 | Code editing | I | Subsystem pointers above; feature test not mapped | Integration review |
| 06.02 | Diff previews | I | Subsystem pointers above; feature test not mapped | Integration review |
| 06.03 | Atomic file writes | I | Subsystem pointers above; feature test not mapped | Integration review |
| 06.04 | Undo functionality | I | Subsystem pointers above; feature test not mapped | Integration review |
| 06.05 | Project context | I | Subsystem pointers above; feature test not mapped | Integration review |
| 06.06 | Git integration | P | Subsystem pointers above; feature test not mapped | 3.8 |
| 06.07 | GitHub integration | P | Subsystem pointers above; feature test not mapped | 3.8 |
| 06.08 | Codebase indexing | P | Bounded file inventory; no semantic index; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 06.09 | Code review | P | Subsystem pointers above; feature test not mapped | 3.8 |
| 06.10 | Automated debugging | P | Debug suggestions only; no automated repair loop; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 06.11 | Test generation | P | Test suggestions only; no verified generated tests; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 06.12 | Project scaffolding | P | Fixed Node template; no template registry; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 06.13 | Documentation generation | P | Documentation suggestions only; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 06.14 | LSP integration | P | Read-only LSP transport adapter; production.js / production.test.js | 3.8 |
| 06.15 | Dependency analysis | P | Declared npm dependencies only; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |

## 7. Agency Workflows
Candidate evidence for this subsystem: `src/protocols/; src/commands/maintain-order.js`; `src/agency/orchestrator.js`; related Agency modules: `supervisor.js; governance.js` (relative to src/agency). Related regression file: `test/orchestrator.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 07.01 | Maintain Order workflow | I | Subsystem pointers above; feature test not mapped | Integration review |
| 07.02 | Agent Clean workflow | I | Subsystem pointers above; feature test not mapped | Integration review |
| 07.03 | Systemd scheduling | I | Subsystem pointers above; feature test not mapped | Integration review |
| 07.04 | Workflow engine | P | Subsystem pointers above; feature test not mapped | 3.9 |
| 07.05 | YAML workflow definitions | P | Restricted YAML subset; production.js / production.test.js | 3.9 |
| 07.06 | Conditional execution | P | Success-based stage conditions only; `src/agency/developer-workflows.js; test/developer-workflows.test.js` (candidate pointers) | 4.3–4.6 |
| 07.07 | Event triggers | P | Explicit host event dispatch; production.js / production.test.js | 3.9 |
| 07.08 | Scheduled agent tasks | P | Subsystem pointers above; feature test not mapped | 3.9 |
| 07.09 | Retry and recovery policies | P | Subsystem pointers above; feature test not mapped | 3.9 |
| 07.10 | Human approval checkpoints | P | Subsystem pointers above; feature test not mapped | 3.9 |

## 8. Agency Knowledge
Candidate evidence for this subsystem: `src/search/agents.js`; `src/agency/index.js`; related Agency modules: `../search/agents.js` (relative to src/agency). Related regression file: `test/agency.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 08.01 | DuckDuckGo search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.02 | Brave search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.03 | Google search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.04 | Reddit search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.05 | GitHub search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.06 | Hugging Face search | I | Subsystem pointers above; feature test not mapped | Integration review |
| 08.07 | RAG pipeline | P | Explicit context preparation; no automatic runtime retrieval; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 08.08 | Document indexing | P | Text ingestion and chunking; no general file parser; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 08.09 | Knowledge bases | P | Persistent SQLite text store; host scoped; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 08.10 | Source citations | P | Subsystem pointers above; feature test not mapped | 3.10 |
| 08.11 | Semantic document retrieval | P | Host embedding adapter; no persistent knowledge vector index; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |

## 9. Agency Protocols
Candidate evidence for this subsystem: `src/protocols/; src/engine/context.js`; `src/agency/governance.js`; related Agency modules: `factory.js` (relative to src/agency). Related regression file: `test/governance.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 09.01 | Maintain Order protocol | I | Subsystem pointers above; feature test not mapped | Integration review |
| 09.02 | Agent Clean protocol | I | Subsystem pointers above; feature test not mapped | Integration review |
| 09.03 | PromptWorks.md project instructions | I | Subsystem pointers above; feature test not mapped | Integration review |
| 09.04 | CLAUDE.md fallback compatibility | I | Subsystem pointers above; feature test not mapped | Integration review |
| 09.05 | AGENTS.md compatibility | P | Explicit root AGENTS.md loader; no automatic discovery; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 09.06 | Skills system | P | Versioned in-memory skill resolution; no automatic execution; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 09.07 | Custom protocol registry | P | In-memory versioned protocol registry; `src/agency/knowledge-skills.js; test/knowledge-skills.test.js` (candidate pointers) | 4.3–4.6 |
| 09.08 | Organization-wide policies | P | Subsystem pointers above; feature test not mapped | 3.11 |
| 09.09 | Agent operating procedures | P | Subsystem pointers above; feature test not mapped | 3.11 |

## 10. Agency Security
Candidate evidence for this subsystem: `src/auth/; src/ui/`; `src/agency/governance.js`; related Agency modules: `runtime.js; configuration.js` (relative to src/agency). Related regression file: `test/governance.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 10.01 | OAuth authentication | I | Subsystem pointers above; feature test not mapped | Integration review |
| 10.02 | Credential management | I | Subsystem pointers above; feature test not mapped | Integration review |
| 10.03 | Command confirmations | I | Subsystem pointers above; feature test not mapped | Integration review |
| 10.04 | File change approvals | I | Subsystem pointers above; feature test not mapped | Integration review |
| 10.05 | Sandboxed execution | P | Subsystem pointers above; feature test not mapped | 3.12 |
| 10.06 | Agent permission policies | A | `test/governance.test.js` related; feature coverage unverified | Validation review |
| 10.07 | Filesystem access boundaries | P | Read-only ProjectReader; no universal filesystem boundary; `src/agency/security-observability.js, src/agency/governance.js; test/security-observability.test.js, test/governance.test.js` (candidate pointers) | 4.3–4.6 |
| 10.08 | Secret management | P | Subsystem pointers above; feature test not mapped | 3.12 |
| 10.09 | Audit logging | A | `test/governance.test.js` related; feature coverage unverified | Validation review |
| 10.10 | Prompt injection defenses | P | Subsystem pointers above; feature test not mapped | 3.12 |
| 10.11 | Execution and spending limits | P | Subsystem pointers above; feature test not mapped | 3.12 |

## 11. Agency Interfaces
Candidate evidence for this subsystem: `src/cli.js; src/ui/; scripts/`; `src/agency/commands.js`; related Agency modules: `index.js; ../cli.js` (relative to src/agency). Related regression file: `test/release.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 11.01 | Interactive CLI | I | Subsystem pointers above; feature test not mapped | Integration review |
| 11.02 | Terminal user interface | I | Subsystem pointers above; feature test not mapped | Integration review |
| 11.03 | GNOME desktop launcher | I | Subsystem pointers above; feature test not mapped | Integration review |
| 11.04 | Responsive terminal layout | I | Subsystem pointers above; feature test not mapped | Integration review |
| 11.05 | Thinking indicators and tool trails | I | Subsystem pointers above; feature test not mapped | Integration review |
| 11.06 | JavaScript and TypeScript SDK | P | Typed integration subpath only; src/agency/integration.d.ts | 3.14 |
| 11.07 | REST API server | P | Loopback authenticated task endpoints; test/framework-integration.test.js | 3.14 |
| 11.08 | Web dashboard (Agency Studio) | P | Local Studio HTTP UI; browser interaction unverified; `src/agency/integration.js, src/agency/studio.js; test/framework-integration.test.js, test/studio.test.js` (candidate pointers) | 4.3–4.6 |
| 11.09 | VS Code extension | P | Extension source; extension host unverified; `src/agency/integration.js, src/agency/studio.js; test/framework-integration.test.js, test/studio.test.js` (candidate pointers) | 4.3–4.6 |
| 11.10 | Headless execution mode | A | `test/release.test.js` related; feature coverage unverified | Validation review |

## 12. Agency Observability
Candidate evidence for this subsystem: `src/history/; src/ui/; src/commands/count.js`; `src/agency/evaluation.js`; related Agency modules: `runtime.js; governance.js; supervisor.js` (relative to src/agency). Related regression file: `test/evaluation.test.js`. These are navigation pointers, not individual proof of coverage.

| ID | Original requirement | Status | Evidence / test reference | Target |
|---|---|---|---|---|
| 12.01 | Token usage commands | I | Subsystem pointers above; feature test not mapped | Integration review |
| 12.02 | Session history | I | Subsystem pointers above; feature test not mapped | Integration review |
| 12.03 | Tool execution trails | I | Subsystem pointers above; feature test not mapped | Integration review |
| 12.04 | Automated tests | A | `test/evaluation.test.js` related; feature coverage unverified | Validation review |
| 12.05 | Structured event logging | A | `test/evaluation.test.js` related; feature coverage unverified | Validation review |
| 12.06 | Agent execution traces | A | `test/evaluation.test.js` related; feature coverage unverified | Validation review |
| 12.07 | Performance metrics | P | Subsystem pointers above; feature test not mapped | 3.13 |
| 12.08 | Cost monitoring | P | In-memory estimated provider costs; no billing reconciliation; `src/agency/security-observability.js, src/agency/evaluation.js, src/agency/provider-tools.js; test/security-observability.test.js, test/evaluation.test.js, test/provider-tools.test.js` (candidate pointers) | 4.3–4.6 |
| 12.09 | Agent evaluation framework | A | `test/evaluation.test.js` related; feature coverage unverified | Validation review |
| 12.10 | Workflow execution reports | A | `test/evaluation.test.js` related; feature coverage unverified | Validation review |

Additional Ground Zerro requirement: evaluated experience storage and recall — initial implementation in `src/agency/experience.js`, tested in `test/experience.test.js`. No original requirement status promoted in beta.1.

### Persistent Intelligence RC validation
`test/persistent-release.test.js` covers evaluated experience persistence, retrieval, owner-scoped deletion, same-database vector cleanup and rollback, and malformed evidence rejection (03.01, 03.02, 03.10, 03.11, 03.12). Classifications unchanged.

Adaptive learning evidence: `src/agency/learning.js`, `test/learning.test.js`. Host-mediated unverified proposals only; original classifications unchanged.

Beta.2: `src/agency/adaptive-evaluation.js` and `test/adaptive-profiles.test.js` extend 03.06 with paired evaluation; classifications unchanged.

## 3.3.0-rc.1 — Adaptive Intelligence Validation

159 regression tests passed on Node 22.16.0 using recovered dependencies. Four additional tests cover mixed-criterion regression, cooperative evaluation deadlines, simulated Alpha.4 profile migration and rollback, and direct memory/guidance exclusion from task event metadata and final checkpoint. Existing runtime behavior is unchanged. Earlier report persistence and rollback tests remain passing. This is a release candidate, not production certification. Live providers, clean installation, statistical benchmarks and independent security review remain unverified. Model outputs can repeat sensitive context; deadlines cannot interrupt in-flight callbacks. Next planned branch: 3.4 Generative Agency, with host authorization and bounded capabilities.

## 3.4.0-alpha.1 — Agent Blueprint Generator

`BlueprintGenerator(agency, {allowedTools, store})` proposes immutable configurations using `propose(parentId, objective, {signal})`, returning `{proposal, snapshotId}`. Requested tools must be registered and within both the parent profile and explicit host ceiling (empty by default). Proposals are not authorization; the host must review and separately register them with AgentFactory. Optional SnapshotStore persists untrusted proposal text. Cancellation is cooperative; a snapshot may remain if cancellation occurs during persistence. No automatic creation, execution, cryptographic provenance or recursive generation. 167 tests passed on Node 22.16.0 with recovered dependencies; live providers and clean installation remain unverified. Run `node examples/offline-blueprint-generator.mjs` for a deterministic example.

## 3.4.0-alpha.2 — Capability Composition Engine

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

4.6 inventory: five outstanding entries moved to partial; 52 inherited, 20 initial, 59 partial, 0 outstanding. This is coverage, not completion.

## 5.0.0-alpha.1 — Ground Zerro research composition

See `docs/GROUND-ZERRO.md` for the integrated research SDK and limitations. Feature classifications unchanged; integration is experimental.

## Acceptance register

See [mandatory completion program](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/FEATURE-COMPLETION.md) for all 131 pending acceptance decisions and proposed completion workstreams. Existing classifications are unchanged.

## 5.12.0-alpha.1 — Persistent Intelligence
`MemoryEngine(agency, teams, {directory, provider, guard, retention})` composes private and shared memory, hybrid retrieval and retention in one SQLite file. Use `forAgent(id)` or `forMember(team,id)` for guarded handles, and `search(id,{query,hybrid:true})` for optional embedding retrieval. `ollamaEmbeddings({model,dimensions})` uses the fixed local Ollama endpoint; model installation and live service are required. Shared grants remain explicit and session-local. `maintain()` previews configured retention rules; `maintain({confirm:true})` recomputes and applies them, without a background scheduler. Duplicate deletion now checks the surviving anchor inside the transaction. Ground Zerro owns the composed engine and exposes `memoryEngine` alongside existing memory, experience and adaptive services; raw trusted-host interfaces remain available. Persistent Studio automatically displays recent per-agent record counts (up to 100 records per agent), not content. Studio does not automatically record task memory. Eight new tests passed, 271 total using recovered dependencies. Live Ollama, clean installation, browser rendering and independent security review remain unverified. No formal feature acceptance changes.

## 5.30.0-alpha.19 — Application Runtime Manager (Batch 112)

Release-local features A19.01–A19.08 with exact source and test evidence are mapped in [ALPHA19-APPLICATION-RUNTIME.md](ALPHA19-APPLICATION-RUNTIME.md#feature-acceptance-evidence). Candidate evidence for 03.07 (journal sync), 10.03 (explicit confirmation), 10.07 (runtime copy boundaries, **not** OS isolation), 11.07 (authenticated loopback API), 11.08 (Mission Control), and 12.04 (automated regression). Existing formal classifications and all acceptance decisions remain unchanged. Live desktop/browser and production verification remain open.
