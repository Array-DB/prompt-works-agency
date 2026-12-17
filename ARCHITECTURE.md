# Architecture

Prompt Works Agency is an Agentic AI Framework & Developer Toolkit and the intended foundation for PromptWorks AGI-G0 (Ground Zerro).

The Agency Foundation provides agent identities, factory, runtime, cognition, teams, orchestration, delegation, supervision, evaluation, governance and snapshots. See src/agency and FOUNDATION.md. The original twelve subsystems remain the product requirements, tracked in FEATURE-MATRIX.md. Legacy CLI modules and the SDK coexist; integration is not assumed. Host-defined authority, bounded execution, explicit tool permissions and independent evaluation remain design principles. Persistent memory, adaptive learning and generative agent creation are future milestones, not claims of AGI.

The opt-in `createResearchStudio` composes Studio over Ground Zerro's existing Foundation and memory engine rather than creating a second runtime. The host closes the HTTP server before closing the research composition. Legacy entry points remain available.

Ground Zerro owns a persistent KnowledgeBase in knowledge.db. Explicit runWithKnowledge retrieves untrusted evidence before invoking the existing Foundation gateway. Studio exposes document counts through its authenticated overview; no document content is exposed by that endpoint.

Legacy context discovery selects PromptWorks.md, then CLAUDE.md, then a regular AGENTS.md file of at most 32000 bytes per directory. Existing traversal and precedence remain unchanged. These instructions are prompt context, not authorization policy.

## v5.15.0-alpha.1 — Workflow persistence increment
Foundation accepts optional workflowStore and workflowCheckpointStore. Ground Zerro supplies separate SnapshotStore directories for final reports and attempt checkpoints. Unexpected gateway exceptions are recorded without automatic retry. Checkpoints are diagnostic snapshots, not resumable execution state. Scheduling and automatic recovery remain outstanding.

### v5.16 Developer increment
The Foundation developer service exposes `search(root, query, options)` and `dependencies(root)` for trusted host use. These delegate to the exported `searchProject` and `analyzeDependencies` helpers. Search is bounded lexical scanning, not semantic indexing. Dependency analysis reads npm lockfile v2/v3 metadata without executing packages. Neither helper is a sandbox or exposed as a model tool.

### v5.17 Interfaces increment
The authenticated GET /tasks endpoint exposes the existing bounded queue inventory. createAgencyClient is an additive local HTTP SDK exported from the root and typed integration subpath. It restricts origins to IPv4 loopback, rejects redirects, validates task IDs and bounds request duration. The shared queue and existing authorization model are unchanged.

## v5.18.0-alpha.1 — Observability increment

Ground Zerro supplies a persistent SQLite trace file to Foundation. TraceCollector retains a bounded window of metadata, wall-clock timestamps and duration samples where the start event remains available. Studio overview exposes aggregate metrics. Candidate evidence for 12.05–12.07: test/security-observability.test.js and test/research-studio.test.js. Targeted tests 11/11; full suite 277/280 with recovered dependencies. No formal acceptance promotion. Single trusted process only; no tamper-proof audit, encryption, or billing reconciliation.

## v5.18.0-alpha.2 — Consolidated validation

Interactive chat imports are deferred until invocation. Local SDK task identifiers require UUID-shaped strings; cancelled in-memory queued objectives are discarded. Full regression suite: 281/281 using local Commander 13.1.0 and Picocolors 1.1.1, not a clean locked install. Stable gates remain open.

### v5.18.0-alpha.3 — Durable queue privacy
Terminal jobs clear stored objectives on completion or cancellation; interrupted jobs retain recovery input. Candidate evidence for 01.10 and 10 (security): test/lifecycle-foundation.test.js. No formal acceptance promotion. Logical deletion is not secure erasure.

## 5.19.0-alpha.1

Research Studio passes the same Ground Zerro knowledge store to authenticated document handlers only when explicitly enabled. Workflow summaries read the existing final snapshot directory and return IDs and states. Definitions use an append-only version key in SQLite. Host capabilities remain runtime-only. Durable retry commits parent and child before dispatch. Legacy CLI execution still requires parity review. See [docs/RELEASE-5.19.0-alpha.1.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/RELEASE-5.19.0-alpha.1.md).

## 5.20.0-alpha.1

Ground Zerro passes workflowFile to Foundation. The optional journal schedules validated YAML through the existing WorkflowEngine, using a SQLite row to persist attempt outcomes before acknowledging completion. Claims, approval decisions and final snapshot publication are separate durability boundaries. Journal recovery requires explicit host confirmation. Direct workflows.run remains the compatible non-journaled entry point. Queue jobs and workflow attempts supply UUID correlation IDs to runtime traces.

Private and shared memory stores register SQLite functions on each connection. AES-GCM authenticates record ID, owner or team, kind or author and field name. Maintenance retains original ciphertext for stale-plan checks and uses the decoded content for deduplication and vector invalidation. The independent KnowledgeBase uses an FTS5 trigram index when available, paginated scanning otherwise, and optional source validation before returning a research answer. See [docs/RELEASE-5.20.0-alpha.1.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/RELEASE-5.20.0-alpha.1.md) for limitations.

## 5.21 runtime boundaries

Studio and headless tasks share Foundation. Interactive chat still enters engine/turn.js separately. Ground Zerro holds an exclusive SQLite writer transaction in ownership.db during host ownership. Agent provisioning spans two stores, so recovery verifies creation receipts before acknowledging a proposal. Team definitions persist independently of grants. Graph scheduling serializes dependent stages through the journal. Provider attempts persist separately from workflow decisions.

## 5.22 shared loop

Agency tasks and both interactive stream adapters use agency/execution-loop.js. Each inference spends a step before dispatch. Fallback retains the original budget. Authorization and cancellation are checked again after inference. The interactive adapters share batch validation and history updates. Tool policies remain host-specific.

## 5.23 tool dispatch and planning

Interactive handlers and Agency.invokeTool use agency/tool-dispatch.js. The trusted host supplies policy, validation and execution. Policy is checked before and after asynchronous validation and after execution. Each request uses a snapshot. Shell cancellation targets its dedicated POSIX process group. Foundation shares its registered teams with services.supervisor. LifecyclePlanner binds a reviewed proposal to a single planner instance and consumes it before dispatch.

## 5.24 recovery and isolation

Agent plans can carry host-defined deliverables. Proposals must satisfy their direct dependencies before review. Memory retrieval first admits scoped literal hits then fills the candidate budget with recent records. Each asynchronous embedding is guarded by current record visibility. Shell sessions use a host object as an identity boundary. CLI undo uses a SQLite writer lock plus a pending record to reconcile filesystem state after a process exit.

## 5.25 runtime changes

ProviderIntelligence supports a host-started monitor with bounded health requests and a latency or cost preference. ProviderManager.checkRoute fetches fresh model inventory. Only the trusted host selects destinations. A monitor does not issue inference requests. Studio reports bounded trace statistics. Foundation accepts auditKey and auditCheckpoint as host-only options. Signed task logging uses a SQLite writer lock around JSONL verification and append. In-process evaluation checks receive a cooperative AbortSignal.

## 5.26 execution paths

Studio uses the foundation when a host policy is supplied. Queue admission and
execution check identity. ProcedureRegistry resolves pinned skills and delegates
bounded stages to the gateway. Studio shows references and stage counts only.
CleanBatch runs independently of provider inference. It consumes an in-memory
review and writes a local receipt before attempting each move.

## 5.28 service boundaries

Ground Zerro owns agent-specific network observation files, document databases
and a separate exchange memory database. Its data listeners bind an identity
at creation. Identity checks also run on retained memory handles. Learning
uses evaluated evidence, reviewed proposals, validation and explicit profile
activation. Optional signed approval challenges bind the complete workflow
plan to a fresh nonce and a pinned operator keyset. Worker criteria load a
host-selected module outside the main event loop.

## 5.29 integration paths

ToolEngine.registerSearch binds a host-defined provider list to a query-only
tool. All requests use bounded reads, then return ranked, untrusted results.
DeveloperToolkit.githubSnapshot reads public repository metadata and a commit.

ProviderManager.registerLocal binds private OpenAI-compatible endpoints.
Foundation selects explicit routes through ProviderIntelligence. The runtime
passes the request mode to the selected adapter only for tool-free operations.
The adapter supplies a JSON schema for local planning or citation selection.
TaskGraph independently checks the resulting assignments, dependencies and
budget. Strict retrieval validates citations against current document rows.
The optional MiniLM adapter shares its embedding interface with memory and
document retrieval. No schema migration or startup download is required.
