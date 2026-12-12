Current decisions are in [the 5.29 register](ACCEPTANCE-5.29.md). The following is the original baseline.

# Mandatory feature completion program

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

Baseline: v5.0.0-alpha.1. All 131 original requirements are mandatory. Ground Zerro research is additive. No feature is accepted solely on the basis of an adapter, mock, documentation or inherited classification.

Baseline regression: 229 passed, 0 failed (Node.js v22.16.0, recovered dependencies). Clean installation and live integration remain unverified.

## Release gates

Each requirement needs exact source references, positive and negative acceptance tests where applicable, documented integration and real-environment verification where applicable. All acceptance states begin pending; existing tests are evidence candidates, not certification. Security controls must fail closed. No unrestricted automatic replay or permission expansion.

## Proposed completion workstreams

| Release | Subsystem | Requirements | Partial |
|---|---|---:|---:|
| 5.7.0 | Agency Security | 11 | 5 |
| 5.8.0 | Agency Core | 11 | 5 |
| 5.9.0 | Agency Agents | 9 | 4 |
| 5.10.0 | Agency Providers | 11 | 3 |
| 5.11.0 | Agency Tools | 12 | 4 |
| 5.12.0 | Agency Memory | 12 | 5 |
| 5.13.0 | Agency Knowledge | 11 | 5 |
| 5.14.0 | Agency Protocols | 9 | 5 |
| 5.15.0 | Agency Workflows | 10 | 7 |
| 5.16.0 | Agency Developer | 15 | 10 |
| 5.17.0 | Agency Interfaces | 10 | 4 |
| 5.18.0 | Agency Observability | 10 | 2 |

Versions are proposed workstream labels, not delivery guarantees. Security work is continuous; unresolved security gates block stable release. Research 5.1–5.6 may proceed only without displacing mandatory completion work.

## Requirement acceptance register

### 1. Agency Core

Exercise managed execution, cancellation, bounded concurrency and recovery without replaying ambiguous side effects.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 01.01 | Agent execution loop | A | Pending | 5.8.0 |
| 01.02 | Tool calling | A | Pending | 5.8.0 |
| 01.03 | Conversation management | I | Pending | 5.8.0 |
| 01.04 | Interrupted tool history repair | I | Pending | 5.8.0 |
| 01.05 | Autonomous task planning | P | Pending | 5.8.0 |
| 01.06 | Multi-agent orchestration | A | Pending | 5.8.0 |
| 01.07 | Task decomposition | P | Pending | 5.8.0 |
| 01.08 | Agent delegation | A | Pending | 5.8.0 |
| 01.09 | Parallel and sequential execution | P | Pending | 5.8.0 |
| 01.10 | Task queues and lifecycle management | P | Pending | 5.8.0 |
| 01.11 | Checkpoint and resume | P | Pending | 5.8.0 |

### 2. Agency Agents

Verify persistent identities, validated definitions, permission ceilings and lifecycle-aware collaboration.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 02.01 | Search agents | I | Pending | 5.9.0 |
| 02.02 | Agent Clean workflow | I | Pending | 5.9.0 |
| 02.03 | Agent registry | A | Pending | 5.9.0 |
| 02.04 | Custom agent creation | A | Pending | 5.9.0 |
| 02.05 | Agent teams | A | Pending | 5.9.0 |
| 02.06 | Agent profiles and permissions | P | Pending | 5.9.0 |
| 02.07 | Agent-to-agent communication | P | Pending | 5.9.0 |
| 02.08 | Supervisor agents | P | Pending | 5.9.0 |
| 02.09 | YAML and JSON agent definitions | P | Pending | 5.9.0 |

### 3. Agency Memory

Verify persistence, owner isolation, retrieval relevance, retention and deletion across restart.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 03.01 | SQLite persistent memory | A | Pending | 5.12.0 |
| 03.02 | Cross-session memory | A | Pending | 5.12.0 |
| 03.03 | Project memory | I | Pending | 5.12.0 |
| 03.04 | Persona engine | I | Pending | 5.12.0 |
| 03.05 | Network memory | I | Pending | 5.12.0 |
| 03.06 | Learning engine | I | Pending | 5.12.0 |
| 03.07 | Journal system | I | Pending | 5.12.0 |
| 03.08 | Shared agent memory | P | Pending | 5.12.0 |
| 03.09 | Semantic memory | P | Pending | 5.12.0 |
| 03.10 | Vector embeddings | P | Pending | 5.12.0 |
| 03.11 | Memory search and retrieval | P | Pending | 5.12.0 |
| 03.12 | Memory retention policies | P | Pending | 5.12.0 |

### 4. Agency Providers

Verify real provider contracts, capability-preserving fallback, usage accounting and failure handling.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 04.01 | Anthropic provider | I | Pending | 5.10.0 |
| 04.02 | ChatGPT/Codex provider | I | Pending | 5.10.0 |
| 04.03 | OpenAI-compatible provider | I | Pending | 5.10.0 |
| 04.04 | Google Gemini provider | I | Pending | 5.10.0 |
| 04.05 | Ollama provider | I | Pending | 5.10.0 |
| 04.06 | Provider manager | I | Pending | 5.10.0 |
| 04.07 | Automatic provider fallback | I | Pending | 5.10.0 |
| 04.08 | Intelligent model routing | P | Pending | 5.10.0 |
| 04.09 | Per-agent model selection | A | Pending | 5.10.0 |
| 04.10 | Cost and performance tracking | P | Pending | 5.10.0 |
| 04.11 | Provider health monitoring | P | Pending | 5.10.0 |

### 5. Agency Tools

Verify registered tool invocation, input validation, approval, isolation and actual adapter interoperability.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 05.01 | Bash execution | I | Pending | 5.11.0 |
| 05.02 | PowerShell module | I | Pending | 5.11.0 |
| 05.03 | HTTP requests | I | Pending | 5.11.0 |
| 05.04 | Search tools | I | Pending | 5.11.0 |
| 05.05 | File editing | I | Pending | 5.11.0 |
| 05.06 | Persistent shell sessions | I | Pending | 5.11.0 |
| 05.07 | Tool registry | A | Pending | 5.11.0 |
| 05.08 | MCP client and server support | P | Pending | 5.11.0 |
| 05.09 | Custom tool plugins | P | Pending | 5.11.0 |
| 05.10 | Database tools | P | Pending | 5.11.0 |
| 05.11 | Browser automation | P | Pending | 5.11.0 |
| 05.12 | Structured tool validation | A | Pending | 5.11.0 |

### 6. Agency Developer

Exercise on temporary repositories; verify generated changes, diffs, undo and real language-server interoperability.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 06.01 | Code editing | I | Pending | 5.16.0 |
| 06.02 | Diff previews | I | Pending | 5.16.0 |
| 06.03 | Atomic file writes | I | Pending | 5.16.0 |
| 06.04 | Undo functionality | I | Pending | 5.16.0 |
| 06.05 | Project context | I | Pending | 5.16.0 |
| 06.06 | Git integration | P | Pending | 5.16.0 |
| 06.07 | GitHub integration | P | Pending | 5.16.0 |
| 06.08 | Codebase indexing | P | Pending | 5.16.0 |
| 06.09 | Code review | P | Pending | 5.16.0 |
| 06.10 | Automated debugging | P | Pending | 5.16.0 |
| 06.11 | Test generation | P | Pending | 5.16.0 |
| 06.12 | Project scaffolding | P | Pending | 5.16.0 |
| 06.13 | Documentation generation | P | Pending | 5.16.0 |
| 06.14 | LSP integration | P | Pending | 5.16.0 |
| 06.15 | Dependency analysis | P | Pending | 5.16.0 |

### 7. Agency Workflows

Exercise validated definitions, triggers, scheduling, dependency conditions, approvals and recovery.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 07.01 | Maintain Order workflow | I | Pending | 5.15.0 |
| 07.02 | Agent Clean workflow | I | Pending | 5.15.0 |
| 07.03 | Systemd scheduling | I | Pending | 5.15.0 |
| 07.04 | Workflow engine | P | Pending | 5.15.0 |
| 07.05 | YAML workflow definitions | P | Pending | 5.15.0 |
| 07.06 | Conditional execution | P | Pending | 5.15.0 |
| 07.07 | Event triggers | P | Pending | 5.15.0 |
| 07.08 | Scheduled agent tasks | P | Pending | 5.15.0 |
| 07.09 | Retry and recovery policies | P | Pending | 5.15.0 |
| 07.10 | Human approval checkpoints | P | Pending | 5.15.0 |

### 8. Agency Knowledge

Verify ingestion, retrieval, source provenance and citation validity with representative documents and search providers.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 08.01 | DuckDuckGo search | I | Pending | 5.13.0 |
| 08.02 | Brave search | I | Pending | 5.13.0 |
| 08.03 | Google search | I | Pending | 5.13.0 |
| 08.04 | Reddit search | I | Pending | 5.13.0 |
| 08.05 | GitHub search | I | Pending | 5.13.0 |
| 08.06 | Hugging Face search | I | Pending | 5.13.0 |
| 08.07 | RAG pipeline | P | Pending | 5.13.0 |
| 08.08 | Document indexing | P | Pending | 5.13.0 |
| 08.09 | Knowledge bases | P | Pending | 5.13.0 |
| 08.10 | Source citations | P | Pending | 5.13.0 |
| 08.11 | Semantic document retrieval | P | Pending | 5.13.0 |

### 9. Agency Protocols

Verify instruction discovery, precedence, versioning and policy enforcement without permission escalation.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 09.01 | Maintain Order protocol | I | Pending | 5.14.0 |
| 09.02 | Agent Clean protocol | I | Pending | 5.14.0 |
| 09.03 | PromptWorks.md project instructions | I | Pending | 5.14.0 |
| 09.04 | CLAUDE.md fallback compatibility | I | Pending | 5.14.0 |
| 09.05 | AGENTS.md compatibility | P | Pending | 5.14.0 |
| 09.06 | Skills system | P | Pending | 5.14.0 |
| 09.07 | Custom protocol registry | P | Pending | 5.14.0 |
| 09.08 | Organization-wide policies | P | Pending | 5.14.0 |
| 09.09 | Agent operating procedures | P | Pending | 5.14.0 |

### 10. Agency Security

Verify denial paths, actual isolation, credential handling, audit and resource enforcement; require independent review.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 10.01 | OAuth authentication | I | Pending | 5.7.0 |
| 10.02 | Credential management | I | Pending | 5.7.0 |
| 10.03 | Command confirmations | I | Pending | 5.7.0 |
| 10.04 | File change approvals | I | Pending | 5.7.0 |
| 10.05 | Sandboxed execution | P | Pending | 5.7.0 |
| 10.06 | Agent permission policies | A | Pending | 5.7.0 |
| 10.07 | Filesystem access boundaries | P | Pending | 5.7.0 |
| 10.08 | Secret management | P | Pending | 5.7.0 |
| 10.09 | Audit logging | A | Pending | 5.7.0 |
| 10.10 | Prompt injection defenses | P | Pending | 5.7.0 |
| 10.11 | Execution and spending limits | P | Pending | 5.7.0 |

### 11. Agency Interfaces

Exercise actual CLI, TUI, browser, editor and typed SDK interfaces against shared governed execution.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 11.01 | Interactive CLI | I | Pending | 5.17.0 |
| 11.02 | Terminal user interface | I | Pending | 5.17.0 |
| 11.03 | GNOME desktop launcher | I | Pending | 5.17.0 |
| 11.04 | Responsive terminal layout | I | Pending | 5.17.0 |
| 11.05 | Thinking indicators and tool trails | I | Pending | 5.17.0 |
| 11.06 | JavaScript and TypeScript SDK | P | Pending | 5.17.0 |
| 11.07 | REST API server | P | Pending | 5.17.0 |
| 11.08 | Web dashboard (Agency Studio) | P | Pending | 5.17.0 |
| 11.09 | VS Code extension | P | Pending | 5.17.0 |
| 11.10 | Headless execution mode | A | Pending | 5.17.0 |

### 12. Agency Observability

Verify trace correlation, redaction, persistence, measured usage, evaluations and report consistency.

| ID | Mandatory requirement | Baseline | Acceptance | Target |
|---|---|---|---|---|
| 12.01 | Token usage commands | I | Pending | 5.18.0 |
| 12.02 | Session history | I | Pending | 5.18.0 |
| 12.03 | Tool execution trails | I | Pending | 5.18.0 |
| 12.04 | Automated tests | A | Pending | 5.18.0 |
| 12.05 | Structured event logging | A | Pending | 5.18.0 |
| 12.06 | Agent execution traces | A | Pending | 5.18.0 |
| 12.07 | Performance metrics | P | Pending | 5.18.0 |
| 12.08 | Cost monitoring | P | Pending | 5.18.0 |
| 12.09 | Agent evaluation framework | A | Pending | 5.18.0 |
| 12.10 | Workflow execution reports | A | Pending | 5.18.0 |

## Final release gate

All 131 requirements accepted with traceable evidence; no unresolved critical security findings; clean install, live provider and external integration checks; original license and legacy compatibility preserved. No AGI claim.

### 5.7.0-alpha.1 security evidence update

Acceptance remains pending for all 131 requirements. New evidence: `test/security-completion.test.js` (five tests); 234 regression tests passed on Node 22.16.0 with recovered dependencies.

| Requirement | Evidence and remaining gate |
|---|---|
| 10.05 | Existing fail-closed IsolationGateway; no actual backend verified. |
| 10.06 | Foundation requires explicit tool profiles; legacy SDK profiles without tools retain prior behavior unless requireToolProfiles() is called. Trusted host invocation without agent remains available. |
| 10.07 | ScopedWorkspace exact path grants; trusted static trees only, not OS enforcement. |
| 10.08 | SecretBroker in-memory host service grants and revocation; no encrypted vault or provider integration. |
| 10.10 | Explicit profile grants reduce unauthorized tool use; no comprehensive injection resistance claim. |
| 10.11 | Failed inference locks budget; reservation identity checked; no provider billing cap. |

Other security requirements retain their prior evidence and pending acceptance. No feature classification changes.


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

## v5.18.0-alpha.1 — Observability increment

Ground Zerro supplies a persistent SQLite trace file to Foundation. TraceCollector retains a bounded window of metadata, wall-clock timestamps and duration samples where the start event remains available. Studio overview exposes aggregate metrics. Candidate evidence for 12.05–12.07: test/security-observability.test.js and test/research-studio.test.js. Targeted tests 11/11; full suite 277/280 with recovered dependencies. No formal acceptance promotion. Single trusted process only; no tamper-proof audit, encryption, or billing reconciliation.
