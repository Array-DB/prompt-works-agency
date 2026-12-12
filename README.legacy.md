<p align="center">
  <img alt="Prompt Works Agency" src="assets/agency-banner.webp" width="100%">
</p>

<h1 align="center">Prompt Works Agency v5.29.0-alpha.1</h1>

**Development prerelease.** Use Node 24, Git and GNU sed. Run `npm ci`, `npm test`, then `npm run studio -- --offline --research --documents --schedules`. Open http://127.0.0.1:8765 and enter the session token printed by Studio.

[Installation, user guide, SDK, migration and limitations](docs/RELEASE-5.29.0-alpha.1.md) · [Current acceptance register](docs/ACCEPTANCE-5.29.md)

The versioned sections below include historical behavior and release claims.


<p align="center">
  <strong>Multi-provider developer CLI with local Qwen3-4B agent mode</strong><br>
  bash tool-use · persistent shell · fetch · search · network memory · diff approval · sessions
</p>

<p align="center">
  <img alt="version"  src="https://img.shields.io/badge/version-3.0.0--alpha.2-blue">
  <img alt="node"     src="https://img.shields.io/badge/node-%E2%89%A522.5-green">
  <img alt="license"  src="https://img.shields.io/badge/license-PromptWorks%20Dual%20License%20v1.0-blue">
</p>

---


## Agency foundation

See [Agency SDK and roadmap](docs/AGENCY.md). Source-available under the PromptWorks Dual License v1.0. Created and developed by Antonio. Powered by PromptWorks AGI-G0.

## ChatGPT browser login (official Codex bridge)

Prompt Works can use a ChatGPT plan through OpenAI's official Codex CLI. This is intentionally separate from the `openai` API-key provider. Prompt Works does not scrape ChatGPT cookies or copy OAuth tokens; Codex owns login, refresh, and credential storage under `~/.codex`.

```bash
prompt-works login --provider chatgpt
prompt-works connections
prompt-works --provider chatgpt chat
```

For a headless machine or when loopback browser callbacks are inconvenient:

```bash
prompt-works login --provider chatgpt --device
```

If Codex is missing, Prompt Works installs the official Codex CLI from `https://chatgpt.com/codex/install.sh` on Linux/macOS before starting login. The ChatGPT bridge defaults to Codex's `read-only` sandbox so it cannot bypass Prompt Works' existing edit-approval policy. To explicitly allow Codex's own workspace writes, set `CHATGPT_CODEX_SANDBOX=workspace-write`.

ChatGPT/Codex logout is separate from Claude logout:

```bash
prompt-works logout --provider chatgpt
```

The `openai` provider remains available for standard OpenAI API-key use and Prompt Works-native function/tool calling.

## 🚀 Overview

A small, fork-friendly alternative to Claude Code with powerful features for developers:

- **Local Qwen3-4B agent** via Ollama with the same Bash/fetch/search/edit execution layer
- **Browser OAuth login** for Claude Pro / Max subscribers — no API key required
- **Bash tool-use** with classification-based auto-allow and per-command confirm
- **Persistent shell sessions** — `cd`, `export`, `source` carry across calls
- **`fetch` tool** for proper HTTP — structured `{ status, headers, body }`
- **Per-hunk diff approval** for file edits
- **Pinned-input Ink UI** — transcript scrolls above, input stays at bottom
- **PromptWorks.md context** auto-loaded from `cwd` and `~/.prompt-works/`
- **Network state memory** — tracks every ssh/curl target
- **Journal auto-stamper** — cross-session continuity
- **Sessions** auto-saved every turn; resume with `--resume <id>`
- **`/undo [N]`** rolls back file edits
- **Auto-compact** at ~50K tokens
- **Full Anthropic REST API** mapped as commands
- **Search agents** for DuckDuckGo, Brave, Google, Reddit, GitHub, Hugging Face

## 📦 Install

**One command** (recommended) — installs nvm + Node 22 if needed:

```bash
unzip Prompt-works-cli_v2.4.5.zip -d prompt-works
cd prompt-works
bash install.sh
```

For a private CPU-only local agent (recommended on 16 GB laptops):

```bash
prompt-works local install
prompt-works --provider ollama --model qwen3:4b-instruct-2507-q4_K_M chat
```

`local install` uses Docker by default, creates a persistent Ollama volume, pulls Qwen only when missing, and configures `restart: unless-stopped`. On Manjaro/Arch it can install Docker and enables the Docker systemd service so the Ollama container returns after reboot.
Inside interactive chat, `/connect ollama` performs the same setup/health-check flow, verifies the configured Qwen model is actually installed, and selects it as the active provider. `/help` opens the styled Command Center view.

For Claude instead, authenticate with:

```bash
prompt-works login          # Pro/Max subscription via browser OAuth
```

or set `ANTHROPIC_API_KEY` in your shell/`.env`.

---

## 🎯 Quick Start

```bash
# Start a chat
prompt-works

# Resume a previous session
prompt-works --resume <session-id>

# Check authentication status
prompt-works status

# View network memory
prompt-works network list

# View journal entries
prompt-works journal list
```

## ✨ Key Features

### 🔐 Authentication
- OAuth browser login for Claude Pro/Max subscribers
- API key support
- Secure credential storage in `~/.prompt-works/`

### 🛠️ Tool Use
- **Bash commands** with persistent sessions (64 KB output, 60s timeout, up to 4 MB / 600s)
- **HTTP requests** via `fetch` tool with structured responses
- **Diff approval** for `cat <<EOF`, `echo >`, and `sed -i` edits
- **Auto-allow** for safe, read-only commands

### 💾 Memory & Context
- **Network state tracking** — every ssh/curl target recorded
- **Journal auto-stamper** — session summaries with `(auto)` tag
- **PromptWorks.md context** — auto-loaded from project and home directory
- **Session persistence** — resume any previous conversation

### 🔍 Search Integration
Built-in agents for:
- DuckDuckGo
- Brave
- Google
- Reddit
- GitHub
- Hugging Face

### 📊 API Access
Full Anthropic REST API:
- Messages API
- Batches API
- Files API
- Models API
- Admin API

## 📚 Documentation

- [CHANGES.md](CHANGES.md) - Full changelog
- [PromptWorks.md](PromptWorks.md) - Prompt Works context documentation
- [INSTALL_AND_VIEW_GRAPHICS.md](INSTALL_AND_VIEW_GRAPHICS.md) - Graphics installation guide
- [MULTI_PROVIDER_CHANGES.md](MULTI_PROVIDER_CHANGES.md) - Multi-provider support
- [docs/CLAUDE_SEARCH_TOOL.md](docs/CLAUDE_SEARCH_TOOL.md) - Search tool documentation

## 🔧 Requirements

- Node.js ≥ 22.5
- Local mode: Docker (installed automatically on Manjaro/Arch when `prompt-works local install` is explicitly run)
- Cloud mode: credentials for the provider you choose; Claude OAuth/API credentials are optional when using Qwen locally

## 📋 Commands

### Chat Commands
- `/clear` - Clear conversation
- `/compact` - Compact conversation history
- `/undo [N]` - Undo last N file edits
- `/exit` - Exit chat

### CLI Commands
```bash
prompt-works login          # OAuth login
prompt-works logout         # Logout
prompt-works status         # Check auth status
prompt-works whoami         # Show current user
prompt-works network list   # View network memory
prompt-works journal list   # View journal entries
prompt-works count          # Token usage stats
prompt-works local install  # Docker + Ollama + Qwen3-4B, persistent across reboot
prompt-works local status   # Show container/model/restart state
```

## 🏗️ Project Structure

```
Prompt-works-cli_v2.4.5/
├── bin/
│   └── prompt-works.js      # CLI entry point
├── src/
│   ├── api/                 # Anthropic API wrappers
│   ├── auth/                # OAuth & credential management
│   ├── commands/            # CLI commands
│   ├── engine/              # Core chat engine
│   ├── exec/                # Tool execution (bash, fetch)
│   ├── providers/           # Multi-provider support
│   ├── search/              # Search agents
│   └── ui/                  # Ink-based UI components
├── assets/                  # Images & graphics
├── docs/                    # Documentation
└── test/                    # Tests
```

## 🤝 Contributing

This is a fork-friendly project! Feel free to:
- Report issues
- Submit pull requests
- Fork and customize
- Suggest features

## 📄 License

PromptWorks Dual License v1.0 - see [LICENSE](LICENSE). Community use is non-commercial; commercial use requires a separate PromptWorks Commercial License. Third-party dependencies retain their respective licenses.

Powered by PromptWorks AGI-G0.

---

<p align="center">
  <img alt="prompt-works mascot" src="assets/mascot.png" width="120">
</p>

<p align="center">
  <strong>prompt-works</strong> — A fork-friendly Claude CLI<br>
  Built for developers who love the terminal
</p>

<p align="center">
  <a href="https://github.com/Array-DB/Prompt-works-cli_v2.3.3">⭐ Star on GitHub</a>
</p>

## SQLite cross-session memory (v2.2.0)

Prompt Works stores durable memory in `~/.prompt-works/prompt-works.db`. Global preferences/persona and project facts survive process restarts and CLI upgrades. Existing `memory.json` files are imported once and retained; they are not deleted. The installer treats the SQLite database as user data, backs it up before upgrades, and never replaces it with packaged content.

This release requires Node.js 22.5+ because it uses Node's built-in `node:sqlite` module.

Existing `CLAUDE.md` context files remain supported as a fallback when `PromptWorks.md` is absent in the same directory.

## Maintain Order Protocol

Run `/maintain Order` in chat, or use these commands from your Manjaro terminal:

```sh
prompt-works maintain-order run
prompt-works maintain-order prompt
prompt-works maintain-order schedule
prompt-works maintain-order schedule-status
```

The inventory runs locally without a model provider and saves its latest
report to `~/.prompt-works/maintain-order/latest.json`. It identifies project
markers, archive files outside protected folders, media and document intake,
and exact duplicate candidates among supported document and media formats.
In chat, the scan opens a local preview. Use `/maintain Order review` for the
saved report. Check every proposed file and its references before entering
`/maintain Order apply` immediately afterward. Confirm at the separate prompt.
Execution must be enabled. Use `/maintain Order prompt` for the checklist or
`/maintain Order advice` for model advice with execution disabled.

The standalone `run` command and the scheduled scan only update the report.

Run `schedule` once from your Manjaro user session after installing the CLI at
a stable path. The systemd user timer runs at 09:00 local time daily, with
catch-up after a missed firing when the user service manager becomes available.
Use `prompt-works maintain-order unschedule` to disable the timer. If you move
the installation or change the Node executable, remove the old user units
after disabling the timer, then run `schedule` again from the new installation.

## GNOME application launcher

When you run `bash install.sh` as your regular user on Manjaro, the installer
adds **PromptWorks** to the GNOME app grid using the bundled artwork. Search
for PromptWorks in Activities. The launcher opens CLI chat in a terminal
from your home directory.

If you install manually with `npm ci`, run `npm run install:launcher` from the
installed folder. Each installation refreshes the same app entry to open that
installation directly, even if an older `prompt-works` is earlier on your PATH.
Keep the installed folder in place.


## Agent Clean

Run `/maintain Order` first. Use `/agent-clean` to review the seven inventory
areas and up to three eligible local moves. Verify purpose and dependencies
manually. Enter `/agent-clean apply` as the next message and confirm separately.
Use `agency maintain-order rollback <batchId> --confirm` for unchanged completed
moves. See the release guide for exclusions and interrupted receipts.
Use `/agent-clean prompt` for the checklist or `/agent-clean advice` for model advice.

## Development checks

From the project directory, run `npm test` for the Node.js test suite and `npm run smoke-test` for the CLI help smoke check. These commands are defined in package.json.


### Beta integration
Use `new SnapshotStore(directory)` with `factory.saveBlueprints(store)` and `factory.restoreBlueprints(store, id)` to persist host-defined blueprints. Restore revalidates current permissions and rejects duplicate versions. Pass `{store}` as the third argument to `new CognitiveEngine(agency, runtime, {store})` to persist reports. Snapshots contain potentially sensitive task data; use a trusted private directory. No automatic task replay or recovery is implemented.

### RC.3 project configuration

Use `examples/agency.config.json` with `agency agents task assistant "Explain the scientific method" --config examples/agency.config.json`. See `docs/AGENCY.md` for SDK configuration and trust boundaries.

See [security boundaries](SECURITY.md) and [release validation](docs/RELEASE-VALIDATION.md).

Delegation Engine: see docs/AGENCY.md.

### Shared resource governance

The SDK supports opt-in shared step reservations and cooperative deadlines across runtime, orchestration and delegation. See [Agency SDK documentation](docs/AGENCY.md).

Collaborative Integration: see [Agency SDK](docs/AGENCY.md) and `node examples/offline-team.mjs`.

Collaborative evaluation: see [Agency SDK](docs/AGENCY.md).

## Master specification

See [FEATURE-MATRIX.md](FEATURE-MATRIX.md), [ROADMAP.md](ROADMAP.md) and [ARCHITECTURE.md](ARCHITECTURE.md). Documentation revision 1 retains the RC.1 runtime version.

### Persistent Intelligence — 3.2.0-alpha.2

AgentMemoryStore adds host-managed SQLite working and episodic records, owner-scoped retrieval and deletion. Run `node examples/offline-memory.mjs`. See [Agency SDK documentation](docs/AGENCY.md) and [Master Feature Matrix](FEATURE-MATRIX.md).

Alpha.2: opt-in runtime memory via `AgentRuntime(agency, {memoryStore})` and `run(agent, objective, {memory:true})`. See `examples/offline-memory-lifecycle.mjs` and `docs/AGENCY.md`.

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

## v3.3.0-beta.1 — Behavioral Versioning & Rollback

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


## 4.2.0-alpha.1 — Audit baseline

See `docs/FEATURE-AUDIT-4.2.md` and `docs/INTEGRATION-AUDIT-4.2.md`. Targeted source reassessment and completion gates; no runtime changes.

## v4.3.0-alpha.1 — Unified Agency Foundation

`createFoundation(config, options)` composes a shared Agency, governed gateway, queue, traces, factory, teams, capabilities, protocols, skills, workflows, developer toolkit and orchestrator. Default agent allowlist: assistant, developer, reviewer; custom identities must be explicitly listed by the trusted host. `close()` rejects new gateway work, requests cancellation, closes owned HTTP servers and waits for active calls. Run `node examples/offline-foundation.mjs`.

This is opt-in composition, not a mandatory security boundary. Direct Agency calls and legacy CLI remain separate; persistent memory, generated-agent lifecycle, Studio and other engines are not yet integrated. Shutdown is cooperative and can wait indefinitely for a non-returning provider. No new feature-matrix classifications are claimed.

### v4.4.0-alpha.1 — Durable lifecycle
Opt-in `createFoundation(config, { lifecycleFile, queueFile })` initializes SQLite-backed lifecycle and task records. `services.lifecycle.create`, `transition`, `enroll`, `list` manage identities; `services.planner.propose` and `execute` separate model planning from explicit host approval. Queue `inspect` and `retry(id,{confirm:true})` create a new linked task, never resume an old action. Use one trusted process per database. Plaintext storage; no automatic replay, no OS isolation, no automatic generated-agent ledger synchronization. Existing CLI and separate Agency instances are unaffected. In-flight operations cannot be forcibly stopped. Initial feature classifications retained pending validation.

## v4.5.0-alpha.1 — Security & resource enforcement

Optional Foundation `inferenceBudget` integrates `InferenceBudget` with every Agency.run call on that instance. Trusted synchronous estimates reserve positive token counts and integer microUSD before inference; unknown or excessive reported token usage locks subsequent calls. Reservations are not refunds or actual billing limits; provider retries and fallback can exceed estimates. Concurrent in-flight requests cannot be revoked. `IsolationGateway` requires a host-supplied backend and fails closed otherwise; it does not implement or certify OS isolation. `workspaceReadTool` wraps ProjectReader for trusted static trees; registration and host/agent/task permissions remain explicit. Runtime tool calls recheck lifecycle after asynchronous validation. Direct trusted host tool calls and legacy CLI remain separate. Five new regression tests; 219 total passed using recovered dependencies. No live provider, OS sandbox, clean install or independent security verification. Feature classifications unchanged.


### 4.6.0-alpha.1
Initial database records, browser/LSP adapters, restricted YAML and host-dispatched workflow events. See docs/AGENCY.md. Full browser/LSP integration and general YAML remain outstanding.

## 5.0.0-alpha.1 — Ground Zerro research composition

See `docs/GROUND-ZERRO.md` for the integrated research SDK and limitations. Feature classifications unchanged; integration is experimental.

### Security completion increment

See `docs/FEATURE-COMPLETION.md` and `SECURITY.md` for v5.7.0-alpha.1 evidence and remaining gates.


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
