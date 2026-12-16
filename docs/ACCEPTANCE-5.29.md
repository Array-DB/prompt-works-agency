# Acceptance register · 5.29.0-alpha.1

Each item requires its stated behavior, positive and applicable negative cases, integration and applicable external verification. Section gates and risks apply to every row. Each open item needs its listed gap resolved and rechecked. Candidate tests ran successfully in checks-5.29/npm-test.log but only the described scope is credited. Paths are relative to the project root. Other historical registers remain baseline records.

90 accepted · 41 open.

## Core

Exercise managed execution, cancellation, bounded concurrency and recovery without replaying ambiguous side effects.

Risk — Replay or authority escalation

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 01.01 | Agent execution loop | ACCEPTED | src/agency/execution-loop.js, src/agency/runtime.js, src/engine/turn.js, src/ui/App.js | test/shared-loop.test.js, test/headless-host.test.js, test/runtime.test.js, scripts/terminal-check.py | Shared bounded inference and dispatch for interactive, Studio and headless execution. Cancellation, authority changes, fallback limit and PTY recovery verified. In-flight legacy tool interruption remains under 01.02. | ACCEPTED |
| 01.02 | Tool calling | ACCEPTED | src/agency/tool-dispatch.js, src/agency/index.js, src/engine/turn.js, src/exec/bash.js, src/exec/pwsh.js | test/tool-dispatch.test.js, test/agent-execution.test.js, test/mcp-stdio.test.js | Shared dispatch guards, input snapshots, late permission denial, partial HTTP shutdown, concurrent search cancellation and both Bash modes tested. External host tools must cooperate. POSIX process groups do not provide isolation. | ACCEPTED |
| 01.03 | Conversation management | ACCEPTED | src/engine/context.js, src/engine/turn.js | test/session-cancellation.test.js, test/session-governance.test.js | 503 messages compacted, tool pairing preserved, invalid compaction and unsafe session IDs denied, restart verified. | ACCEPTED |
| 01.04 | Interrupted tool history repair | ACCEPTED | src/engine/turn.js | test/tool-history-repair.mjs | Portable turn repairs missing results, excludes orphan results and preserves history | ACCEPTED |
| 01.05 | Autonomous task planning | ACCEPTED | src/agency/lifecycle.js, src/agency/foundation.js | test/planner-scope.test.js, test/lifecycle-foundation.test.js | Explicit host authorization, one planning step, tool-free execution, immutable one-use proposal and rejection of over-budget or out-of-scope output. No claim about live model quality. | ACCEPTED |
| 01.06 | Multi-agent orchestration | ACCEPTED | src/agency/orchestrator.js, src/agency/foundation.js | test/planner-scope.test.js, test/orchestrator.test.js | Sequential evidence, fail-fast, budget enforcement and cancellation during shutdown verified with two runtime instances. | ACCEPTED |
| 01.07 | Task decomposition | ACCEPTED | src/agency/task-graph.js, src/providers/local-format.js, src/agency/runtime.js | test/task-graph.test.js, test/planner-scope.test.js, scripts/live-planning.mjs, docs/checks-5.29/live-planning.log | Qwen 1.5B produced a four-stage CSV plan through the governed gateway. Reviewed distinct schema, implementation and malformed-input branches, and a release decision joining both. Earlier cyclic and malformed output rejected. No automatic dispatch. | ACCEPTED |
| 01.08 | Agent delegation | ACCEPTED | src/agency/delegation.js, src/agency/foundation.js | test/delegation.test.js, test/durable-agents.test.js | Parent lifecycle rechecked through execution. Revoked, outsider and over-budget assignments denied. | ACCEPTED |
| 01.09 | Parallel and sequential execution | ACCEPTED | src/agency/task-graph.js, src/agency/workflow-journal.js, src/agency/ownership.js | test/task-graph.test.js, test/durable-agents.test.js, test/routed-studio.test.js | Bounded parallel and ordered sequential dispatch exercised. A competing Ground Zerro process is refused. | ACCEPTED |
| 01.10 | Task queues and lifecycle management | ACCEPTED | src/agency/lifecycle.js, src/agency/ownership.js | test/lifecycle-foundation.test.js, test/headless-host.test.js, test/durable-agents.test.js | Cancelled input removal, single-slot recovery, duplicate rejection and confirmed terminal pruning. | ACCEPTED |
| 01.11 | Checkpoint and resume | ACCEPTED | src/agency/task-graph.js, src/agency/workflow-journal.js | test/routed-studio.test.js, test/workflow-journal.test.js | Durable graph dispatch after restart, checkpoint failure recovery and uncertain work reconciliation. Legacy snapshots stay diagnostic. | ACCEPTED |

## Agents

Verify persistent identities, validated definitions, permission ceilings and lifecycle-aware collaboration.

Risk — Identity and privilege leakage

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 02.01 | Search agents | ACCEPTED | src/search/agents.js, src/commands/search.js | test/live-adapters.test.js, test/tool-dispatch.test.js, scripts/live-search.mjs, docs/checks-5.29/live-search.log | Concurrent public searches returned six ranked results across two providers. Mixed failures and cancellation checked. Individual provider availability tracked separately. | ACCEPTED |
| 02.02 | Agent Clean workflow | PARTIAL | src/protocols/clean-batch.js, src/ui/App.js | test/clean-batch.test.js, scripts/terminal-check.py | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. | Open |
| 02.03 | Agent registry | ACCEPTED | src/agency/agent-directory.js, src/agency/lifecycle.js, src/agency/definition-yaml.js | test/agent-directory.test.js, test/durable-agents.test.js, test/lifecycle-foundation.test.js | Persistent registry restore, immutable identity checks and mismatched creation receipt denial. | ACCEPTED |
| 02.04 | Custom agent creation | ACCEPTED | src/agency/agent-directory.js, src/agency/lifecycle.js, src/agency/definition-yaml.js | test/agent-directory.test.js, test/durable-agents.test.js, test/lifecycle-foundation.test.js | Host approval, duplicate denial, lost confirmation and restart reconciliation. Tool-free custom identities. | ACCEPTED |
| 02.05 | Agent teams | ACCEPTED | src/agency/teams.js, src/agency/definitions.js | test/teams.test.js, test/durable-agents.test.js | Immutable persistent teams, mismatched roster denial, atomic restoration and fresh team grants after restart. | ACCEPTED |
| 02.06 | Agent profiles and permissions | ACCEPTED | src/agency/adaptive-profiles.js, src/agency/memory.js, src/agency/shared-memory.js, src/agency/ground-zerro.js | test/ground-zerro.test.js, test/adaptive-profiles.test.js, test/factory.test.js, test/lifecycle-foundation.test.js | Enforce agent state across persistent profile reads, queue admission, mailbox, private and shared handles. Suspension during validation denies activation. Trusted hosts manage lifecycle. | ACCEPTED |
| 02.07 | Agent-to-agent communication | ACCEPTED | src/agency/agent-directory.js, src/agency/lifecycle.js, src/agency/definition-yaml.js | test/agent-directory.test.js, test/durable-agents.test.js, test/lifecycle-foundation.test.js | Active identities exchange messages across restart, recipient-only acknowledgement, suspension denial and governed inbox execution. | ACCEPTED |
| 02.08 | Supervisor agents | ACCEPTED | src/agency/supervisor.js, src/agency/foundation.js, src/agency/delegation.js | test/supervisor.test.js, test/planner-scope.test.js | Concurrent teams with shared lead and separate reports, outsider rejection, suspended sender denial, mailbox chaining and accounting checked. Trusted host selects team. | ACCEPTED |
| 02.09 | YAML and JSON agent definitions | ACCEPTED | src/agency/agent-directory.js, src/agency/lifecycle.js, src/agency/definition-yaml.js | test/agent-directory.test.js, test/durable-agents.test.js, test/lifecycle-foundation.test.js | YAML 1.2 block syntax and JSON identity round trip through approved registration. Invalid tool grants, aliases and duplicate keys denied. | ACCEPTED |

## Memory

Verify persistence, owner isolation, retrieval relevance, retention and deletion across restart.

Risk — Private data retention

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 03.01 | SQLite persistent memory | ACCEPTED | src/agency/memory.js, src/agency/memory-crypto.js, src/agency/memory-engine.js | test/memory-crypto.test.js, test/memory-foundation.test.js | SQLite reopen, explicit migration, scoped retrieval, missing and wrong keys, tamper denial and deletion. Field encryption only. | ACCEPTED |
| 03.02 | Cross-session memory | ACCEPTED | src/agency/memory-engine.js, src/agency/memory.js | test/memory-engine.test.js | Two owners, 320 records, close and reopen, stale handles denied, deletion and embedding isolation checked. | ACCEPTED |
| 03.03 | Project memory | ACCEPTED | src/engine/memory.js | test/session-governance.test.js, test/memory-e2e.mjs | Nested real project and separate Git repositories, restart, migration and symbolic link denial. | ACCEPTED |
| 03.04 | Persona engine | ACCEPTED | src/engine/persona.js, src/engine/memory.js | test/session-governance.test.js, test/memory-e2e.mjs | Persistent preset choice in isolated user data. Immutable presets and safe fallback on inherited keys. | ACCEPTED |
| 03.05 | Network memory | ACCEPTED | src/engine/network.js, src/agency/ground-zerro.js | test/ground-zerro.test.js | Passive per-agent endpoint observations survive restart, hide query strings, require confirmed removal and deny suspended owners. No global command-history import. | ACCEPTED |
| 03.06 | Learning engine | ACCEPTED | src/agency/ground-zerro.js, src/agency/learning.js, src/agency/lessons.js, src/agency/learning-validation.js, src/agency/adaptive-profiles.js | test/ground-zerro.test.js, test/learning.test.js, test/lessons.test.js, test/adaptive-profiles.test.js | Evaluated experience to single-use reviewed proposal, validation and host-approved guidance. Forged proposals, stale evidence and mid-check suspension rejected. Guidance grants no tools. | ACCEPTED |
| 03.07 | Journal system | ACCEPTED | src/engine/journalWatch.js, src/engine/journalRetention.js, src/cli.js | test/journal-retention.test.js | Local CLI scans, deduplication, reviewed retention, backups, manual notes, stale tokens, lock and link refusal tested. | ACCEPTED |
| 03.08 | Shared agent memory | ACCEPTED | src/agency/shared-memory.js, src/agency/memory-engine.js | test/durable-agents.test.js, test/memory-crypto.test.js, test/shared-memory.test.js | Team permissions, scoped search, encrypted retention and revoke/regrant while embedding. | ACCEPTED |
| 03.09 | Semantic memory | ACCEPTED | src/agency/retrieval.js, src/agency/memory-engine.js, src/agency/memory.js | test/context-ranking.test.js, test/retrieval.test.js, test/structured-memory.test.js | Offline domain-context ranking reached first place for 14/14 glossary queries across restart. Ownership, revocation and vector checks passed. Domain-specific sample only. | ACCEPTED |
| 03.10 | Vector embeddings | ACCEPTED | src/agency/minilm.js, src/agency/memory-engine.js | test/live-adapters.test.js, test/retrieval.test.js, test/context-ranking.test.js, scripts/live-embeddings.mjs, docs/checks-5.29/live-embeddings.log | Real MiniLM CPU model with pinned files, 384 normalized dimensions, windowing, cancellation and closed-provider denial. Tested across restart. Optional host runtime. | ACCEPTED |
| 03.11 | Memory search and retrieval | ACCEPTED | src/agency/retrieval.js, src/agency/memory-engine.js, src/agency/shared-memory.js | test/memory-engine.test.js, test/retrieval.test.js | Five exact queries returned the correct first record in both lexical and hybrid modes, including old records. Shared access revocation tested. Semantic-only candidates remain bounded. | ACCEPTED |
| 03.12 | Memory retention policies | ACCEPTED | src/agency/memory-governance.js, src/agency/memory-engine.js | test/memory-governance.test.js, test/memory-engine.test.js, test/memory-crypto.test.js | Private and shared expiry, confirmation, stale plan rollback, deduplication and cached vector deletion. Logical deletion. | ACCEPTED |

## Providers

Verify real provider contracts, capability-preserving fallback, usage accounting and failure handling.

Risk — Credential exposure and overbilling

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 04.01 | Anthropic provider | EXTERNAL VERIFICATION REQUIRED | src/providers/anthropic.js | test/batch2-anthropic-stream.test.js (mock stream) | Live stream and errors | Open |
| 04.02 | ChatGPT/Codex provider | EXTERNAL VERIFICATION REQUIRED | src/providers/chatgpt-codex.js | test/chatgpt-codex-provider.test.js | Live login and stream | Open |
| 04.03 | OpenAI-compatible provider | ACCEPTED | src/providers/openai-compatible.js, src/providers/manager.js | test/provider-monitor.test.js, test/agent-execution.test.js, test/live-adapters.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Authenticated llama.cpp endpoint returned a correct answer, streamed it and rejected unauthorized completion. This verifies compatible HTTP, not hosted OpenAI access. | ACCEPTED |
| 04.04 | Google Gemini provider | EXTERNAL VERIFICATION REQUIRED | src/providers/gemini.js | test/provider-monitor.test.js | Header authentication, model listing, completion and streamed text checked on loopback. Live Gemini remains unverified. | Open |
| 04.05 | Ollama provider | EXTERNAL VERIFICATION REQUIRED | src/providers/ollama.js | test/ollama-provider.test.js | Local daemon | Open |
| 04.06 | Provider manager | ACCEPTED | src/providers/manager.js | test/startup-provider.test.js, test/live-adapters.test.js, test/provider-monitor.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Discovered two independent live model inventories and rejected absent models. Local registration excludes implicit fallback. | ACCEPTED |
| 04.07 | Automatic provider fallback | ACCEPTED | src/agency/provider-intelligence.js, src/providers/manager.js | test/routed-studio.test.js, test/provider-intelligence.test.js, test/live-adapters.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Explicit fallback transferred an unpinned task to SmolLM when Qwen stopped. No replay on ambiguous timeouts or disabled fallback. | ACCEPTED |
| 04.08 | Intelligent model routing | ACCEPTED | src/agency/provider-intelligence.js, src/agency/foundation.js | test/provider-monitor.test.js, test/provider-intelligence.test.js, test/routed-studio.test.js | Cost or latency ordering after capability filtering, preferred routes, pins, health exclusion, fallback and recovery exercised against local HTTP endpoints. Cost uses equal input/output weights. No invoice or model-output quality claim. | ACCEPTED |
| 04.09 | Per-agent model selection | ACCEPTED | src/agency/provider-intelligence.js, src/agency/foundation.js | test/routed-studio.test.js, test/provider-intelligence.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Developer and reviewer ran distinct real models. Mismatched override and unavailable pinned model refused. | ACCEPTED |
| 04.10 | Cost and performance tracking | PARTIAL | src/agency/provider-intelligence.js | test/provider-intelligence.test.js; test/batch2-accounting.test.js | Invoice reconciliation | Open |
| 04.11 | Provider health monitoring | ACCEPTED | src/providers/manager.js, src/agency/provider-intelligence.js | test/provider-monitor.test.js, test/routed-studio.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Polling observed healthy inventory, stopped server, negative health and recovery after restarting the same model. Remote vendor probes remain provider-specific. | ACCEPTED |

## Tools

Verify registered tool invocation, input validation, approval, isolation and actual adapter interoperability.

Risk — Untrusted side effects

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 05.01 | Bash execution | PARTIAL | src/exec/bash.js | test/tool-dispatch.test.js, test/batch1-shell-plugin.test.js | Private output artifacts tested; OS containment open | Open |
| 05.02 | PowerShell module | PARTIAL | src/exec/pwsh.js | test/batch2-final.test.js | Bash spawn failure tested; native PowerShell and Windows run outstanding | Open |
| 05.03 | HTTP requests | PARTIAL | src/exec/fetch.js | test/tool-dispatch.test.js, test/batch1-http.test.js | Bounded response reading and HTTP URL validation tested; network policy remains open. | Open |
| 05.04 | Search tools | ACCEPTED | src/agency/tool-engine.js, src/search/agents.js, src/engine/turn.js | test/tool-dispatch.test.js, test/live-adapters.test.js, scripts/live-search.mjs, docs/checks-5.29/live-search.log | Governed tool issued live searches using fixed host scope and returned ranked untrusted results. Extra fields and unauthorized callers denied before network access. | ACCEPTED |
| 05.05 | File editing | INTEGRATION VERIFIED | src/engine/turn.js, src/edit/apply.js | test/session-governance.test.js, test/agent-execution.test.js | Explicit confirmation, disabled execution and changed-file rejection through the portable loop. Shell-wide control remains open. Atomic read identity and text validation regression: test/batch1-edit-policy.test.js. | Open |
| 05.06 | Persistent shell sessions | ACCEPTED | src/exec/pwsh.js, src/engine/turn.js, src/ui/App.js | test/tool-dispatch.test.js | Two scoped chats retain independent state with identical names. Cancellation, busy rejection, cleanup and restart tested on Linux Bash. Host code must provide a distinct scope per chat. | ACCEPTED |
| 05.07 | Tool registry | ACCEPTED | src/agency/tool-engine.js, src/agency/index.js | test/tool-engine.test.js, test/mcp-stdio.test.js | Discovery intersects exposure, profile and host permissions. Active identity revocation, strict validation, immutable inventory and MCP calls verified. Registration remains host-only. | ACCEPTED |
| 05.08 | MCP client and server support | ACCEPTED | src/agency/tool-engine.js | test/mcp-stdio.test.js, test/tool-engine.test.js | Official SDK stdio handshake with examples/mcp-server.mjs, discovery, valid invocation, malformed payload and denied identities. Local stdio scope. | ACCEPTED |
| 05.09 | Custom tool plugins | PARTIAL | src/agency/provider-tools.js | test/provider-tools.test.js, test/batch1-shell-plugin.test.js | Strict custom validation tested; plugin isolation open | Open |
| 05.10 | Database tools | TESTED | src/agency/production.js | test/production.test.js | Sparse collection validation and initialization cleanup added; external database and regression validation outstanding | Open |
| 05.11 | Browser automation | ACCEPTED | src/agency/browser-reader.js, src/agency/tool-engine.js, src/agency/production.js | scripts/browser-tool-check.mjs, test/tool-engine.test.js, test/production.test.js | Chromium rendered approved fixture HTML. Denied origins, redirects, oversized content, unauthorized agent and cancellation tested. Read-only, no external traffic. | ACCEPTED |
| 05.12 | Structured tool validation | ACCEPTED | src/agency/tool-engine.js, src/agency/provider-tools.js | test/tool-engine.test.js, test/provider-tools.test.js | Nested closed objects and bounded arrays, sparse input, malformed schemas, extra keys, mutation and custom validation verified. Restricted schema subset. | ACCEPTED |

## Developer

Exercise on temporary repositories; verify generated changes, diffs, undo and real language-server interoperability.

Risk — Unapproved repository changes

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 06.01 | Code editing | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Host preview, immutable authorization, apply, stale rejection and undo in temporary Git worktree. | ACCEPTED |
| 06.02 | Diff previews | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Multi-hunk preview and real Git diff, unchanged and stale cases. | ACCEPTED |
| 06.03 | Atomic file writes | ACCEPTED | src/edit/apply.js | test/edit-recovery.test.js, test/edit-repository.test.js | Process exit before and after atomic rename recovered on Linux. Permission and conflict tests passed. No hardware power failure simulation. | ACCEPTED |
| 06.04 | Undo functionality | ACCEPTED | src/edit/apply.js, src/agency/project-editor.js | test/edit-recovery.test.js, test/project-editor.test.js, test/edit-repository.test.js | Eight cooperating CLI processes unwound in reverse publication order. Interrupted undo, legacy history and conflicts verified. Editor history remains per instance. | ACCEPTED |
| 06.05 | Project context | ACCEPTED | src/engine/context.js | test/promptworks-context.test.js | Nested Git worktree boundary, directory alias, instruction precedence and unsafe file fallback rejection checked. Trusted local directory tree assumed. | ACCEPTED |
| 06.06 | Git integration | ACCEPTED | src/agency/git-inspection.js, src/agency/developer-workflows.js | test/edit-repository.test.js | Temporary real repository verified status, history, diffs and approved single-file staging. Reject stale or foreign reviews. Preserve HEAD, other staged work and working files. Trusted repositories only. | ACCEPTED |
| 06.07 | GitHub integration | ACCEPTED | src/agency/github-read.js, src/agency/developer-workflows.js | test/live-adapters.test.js, test/edit-repository.test.js, scripts/live-search.mjs, docs/checks-5.29/live-search.log | Public GitHub metadata and latest commit retrieved from nodejs/node, branch and SHA recorded. Paths, owner, visibility and commit shape validated. Read-only integration. No remote writes. | ACCEPTED |
| 06.08 | Codebase indexing | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Incremental hash and exported function index tested across edit, deletion and refresh. Bounded JS/TS scope. | ACCEPTED |
| 06.09 | Code review | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Compiler diagnostics and repair previews in Git fixture with corrected file recheck. Single-file JS/TS analysis. | ACCEPTED |
| 06.10 | Automated debugging | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Compiler identifies a misspelling, applies approved fix and verifies repair. No arbitrary execution. | ACCEPTED |
| 06.11 | Test generation | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Generated tests execute in a child Node process, reject a deliberate regression and pass after undo. Host supplies cases. | ACCEPTED |
| 06.12 | Project scaffolding | ACCEPTED | src/agency/developer-workflows.js | test/developer-workflows.test.js | Node and Python sample projects executed, Python regression detected, unknown template and existing directory denied. | ACCEPTED |
| 06.13 | Documentation generation | ACCEPTED | src/agency/project-editor.js, src/agency/developer-workflows.js, src/edit/diff.js, src/edit/apply.js | test/project-editor.test.js, test/edit-repository.test.js | Generated Markdown from real exported declarations with source line references, approved writing and reversible file controls. | ACCEPTED |
| 06.14 | LSP integration | ACCEPTED | src/agency/production.js | test/language-server.test.js | Live TypeScript stdio in Git fixture, three scoped reads and denial. Also test/production.test.js | ACCEPTED |
| 06.15 | Dependency analysis | ACCEPTED | src/agency/developer-workflows.js | test/developer-workflows.test.js | npm and Composer direct declarations, unresolved requirements, version inventory and malformed metadata tested. No package installation or version-range solving. | ACCEPTED |

## Workflows

Exercise validated definitions, triggers, scheduling, dependency conditions, approvals and recovery.

Risk — Duplicate side effects

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 07.01 | Maintain Order workflow | PARTIAL | src/commands/maintain-order.js | scripts/maintenance-check.py, test/clean-batch.test.js | Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). | Open |
| 07.02 | Agent Clean workflow | PARTIAL | src/protocols/clean-batch.js, src/ui/App.js | test/clean-batch.test.js, scripts/terminal-check.py | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. | Open |
| 07.03 | Systemd scheduling | PARTIAL | src/commands/maintain-order.js | scripts/maintenance-check.py, test/clean-batch.test.js | Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). | Open |
| 07.04 | Workflow engine | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | Real Foundation workflow execution, persistent checkpoints and restart with budget enforcement. | ACCEPTED |
| 07.05 | YAML workflow definitions | ACCEPTED | src/agency/definition-yaml.js, src/agency/production.js, src/agency/developer-workflows.js | test/production.test.js, test/durable-agents.test.js | YAML 1.2 nested dependencies and block text execute under Foundation. Aliases, duplicate fields, extra directives and invalid dependencies rejected. | ACCEPTED |
| 07.06 | Conditional execution | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | Denied and skipped branches persist through restart. Always branch dispatched once. | ACCEPTED |
| 07.07 | Event triggers | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | Persistent one-shot host events across restart. Concurrent dispatch and mismatched events tested. | ACCEPTED |
| 07.08 | Scheduled agent tasks | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | One-shot due scheduling, abort, cancellation, restart, duplicate denial, SDK and Chromium controls. Host must stay running. | ACCEPTED |
| 07.09 | Retry and recovery policies | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | Confirmed recovery after hard process exit, ambiguous claim abandonment, bounded retries and duplicate report prevention. Trusted single host. | ACCEPTED |
| 07.10 | Human approval checkpoints | ACCEPTED | src/agency/workflow-journal.js, src/agency/foundation.js | test/workflow-journal.test.js | Human checkpoint mode verifies an Ed25519 signature bound to actor, workflow, plan, nonce and expiry. Replays, unsigned decisions, wrong actors and keyset downgrade denied. Operator controls signing device. | ACCEPTED |

## Knowledge

Verify ingestion, retrieval, source provenance and citation validity with representative documents and search providers.

Risk — Untrusted documents and disclosure

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 08.01 | DuckDuckGo search | EXTERNAL VERIFICATION REQUIRED | src/search/agents.js | Mock response validation: test/batch2-search.test.js | Challenge detection verified. No valid live result set | Open |
| 08.02 | Brave search | EXTERNAL VERIFICATION REQUIRED | src/search/agents.js | Mock response validation: test/batch2-search.test.js | Live query | Open |
| 08.03 | Google search | EXTERNAL VERIFICATION REQUIRED | src/search/agents.js | Mock response validation: test/batch2-search.test.js | Live query | Open |
| 08.04 | Reddit search | EXTERNAL VERIFICATION REQUIRED | src/search/agents.js | Mock response validation: test/batch2-search.test.js | Public query returned HTTP 403. Authorized live results pending | Open |
| 08.05 | GitHub search | ACCEPTED | src/search/agents.js | test/live-adapters.test.js, scripts/live-search.mjs, docs/checks-5.29/live-search.log | Three public repository results from GitHub with rank and URL. Malformed results, redirects and oversize responses rejected. | ACCEPTED |
| 08.06 | Hugging Face search | ACCEPTED | src/search/agents.js | test/live-adapters.test.js, scripts/live-search.mjs, docs/checks-5.29/live-search.log | Three real Hub model results returned with provenance. Invalid identifiers and payload shapes rejected. | ACCEPTED |
| 08.07 | RAG pipeline | ACCEPTED | src/agency/ground-zerro.js, src/agency/knowledge-skills.js, src/providers/local-format.js | test/knowledge-skills.test.js, test/research-studio.test.js, test/live-adapters.test.js, scripts/live-rag.mjs, docs/checks-5.29/live-rag.log | SDK ingested two documents into Studio. Routed Qwen selected the matching source and locker number. Citation checked against persisted content and rejected after deletion. Strict mode blocks tool grants, missing evidence and suspended identities. Small factual example only. | ACCEPTED |
| 08.08 | Document indexing | ACCEPTED | src/agency/knowledge-skills.js | test/knowledge-skills.test.js, test/research-studio.test.js | Legacy corpus backfill, FTS5 index, short terms, over 100 documents, deletion and cancellation. | ACCEPTED |
| 08.09 | Knowledge bases | ACCEPTED | src/agency/ground-zerro.js, src/agency/knowledge-skills.js, src/agency/data-api.js | test/ground-zerro.test.js, test/knowledge-skills.test.js, test/context-ranking.test.js | Per-agent persistent document databases tested through real HTTP with source attribution, separate tokens, read-only access, deletion, restart and isolation from shared Studio documents. Local host owns directories. | ACCEPTED |
| 08.10 | Source citations | ACCEPTED | src/agency/knowledge-skills.js, src/agency/ground-zerro.js | test/knowledge-skills.test.js | Strict retrieval mode validates IDs, source, offset and live content. Missing, invented and deleted references denied. No semantic entailment check. | ACCEPTED |
| 08.11 | Semantic document retrieval | ACCEPTED | src/agency/knowledge-skills.js, src/agency/minilm.js | test/knowledge-skills.test.js, test/context-ranking.test.js, scripts/live-embeddings.mjs, docs/checks-5.29/live-embeddings.log | MiniLM returned the correct first passage for 12 of 12 authored paraphrases before and after reopening. Limited English corpus. | ACCEPTED |

## Protocols

Verify instruction discovery, precedence, versioning and policy enforcement without permission escalation.

Risk — Instruction privilege escalation

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 09.01 | Maintain Order protocol | PARTIAL | src/protocols/clean-batch.js, src/ui/App.js | test/clean-batch.test.js, scripts/terminal-check.py | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. | Open |
| 09.02 | Agent Clean protocol | PARTIAL | src/protocols/clean-batch.js, src/ui/App.js | test/clean-batch.test.js, scripts/terminal-check.py | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. | Open |
| 09.03 | PromptWorks.md project instructions | ACCEPTED | src/engine/context.js | test/promptworks-context.test.js | Real project fixtures, precedence, no symlink redirects, rendering via contextsFromPromptWorksMd. Used by src/ui/App.js | ACCEPTED |
| 09.04 | CLAUDE.md fallback compatibility | ACCEPTED | src/engine/context.js | test/promptworks-context.test.js | Real project fixtures, precedence, no symlink redirects, rendering via contextsFromPromptWorksMd. Used by src/ui/App.js | ACCEPTED |
| 09.05 | AGENTS.md compatibility | ACCEPTED | src/engine/context.js | test/promptworks-context.test.js | Real project fixtures, precedence, no symlink redirects, rendering via contextsFromPromptWorksMd. Used by src/ui/App.js | ACCEPTED |
| 09.06 | Skills system | ACCEPTED | src/agency/procedures.js, src/agency/knowledge-skills.js, src/agency/capabilities.js | test/procedures.test.js, test/knowledge-skills.test.js, test/studio.test.js | Local skill versions require exact capability rebinding and live tool authorization after restart. | ACCEPTED |
| 09.07 | Custom protocol registry | ACCEPTED | src/agency/procedures.js, src/agency/knowledge-skills.js, src/agency/capabilities.js | test/procedures.test.js, test/knowledge-skills.test.js, test/studio.test.js | Persistent custom protocols retain pinned versions and honor host denials during validation. | ACCEPTED |
| 09.08 | Organization-wide policies | PARTIAL | src/agency/procedures.js, src/agency/knowledge-skills.js, src/agency/capabilities.js | test/procedures.test.js, test/knowledge-skills.test.js, test/studio.test.js | Shared SQLite denials across local processes. Remote policy distribution and independent review remain open. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). | Open |
| 09.09 | Agent operating procedures | ACCEPTED | src/agency/procedures.js, src/agency/knowledge-skills.js, src/agency/capabilities.js | test/procedures.test.js, test/knowledge-skills.test.js, test/studio.test.js | Local approved sequential procedures enforce pinned skills, preflight all stages and enforce host limits. | ACCEPTED |

## Security

Verify denial paths, actual isolation, credential handling, audit and resource enforcement; require independent review.

Risk — Loss of confidentiality or control

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 10.01 | OAuth authentication | EXTERNAL VERIFICATION REQUIRED | src/auth/oauth.js | test/batch2-final.test.js | Mock state and token validation; live OAuth outstanding | Open |
| 10.02 | Credential management | INTEGRATION VERIFIED | src/auth/store.js, src/client.js, src/cli.js, src/config.js | test/oauth-storage.test.js | OAuth migration, authenticated encryption, key rotation, tamper rejection and refresh/logout races checked. Config API keys and credentials managed outside this store remain open. Checkpoint 4: unsafe writer lock rejection tested. | Open |
| 10.03 | Command confirmations | INTEGRATION VERIFIED | src/engine/turn.js | test/session-governance.test.js, test/agent-execution.test.js | Malformed, missing, failed and cancelled confirmation denied by targeted helper tests. Independent security review and unified execution remain open. | Open |
| 10.04 | File change approvals | INTEGRATION VERIFIED | src/engine/turn.js, src/agency/project-editor.js | test/session-governance.test.js, test/project-editor.test.js | Stale and malformed approvals denied. Independent review outstanding. Atomic stale-content and symlink rejection regression: test/batch1-edit-policy.test.js. | Open |
| 10.05 | Sandboxed execution | PARTIAL | src/agency/enforcement.js | test/enforcement.test.js | Gateway rejects malformed and cancelled requests; OS sandbox absent | Open |
| 10.06 | Agent permission policies | TESTED | src/agency/governance.js | test/security-completion.test.js | All entry points Sparse and empty tool identifier rejection regression: test/batch1-edit-policy.test.js. | Open |
| 10.07 | Filesystem access boundaries | TESTED | src/agency/security-controls.js | test/security-observability.test.js | Parent directory races Checkpoint 4: hard-linked file rejection tested. | Open |
| 10.08 | Secret management | INTEGRATION VERIFIED | src/agency/memory-crypto.js, src/agency/security-controls.js | test/memory-crypto.test.js, test/security-completion.test.js | Memory field encryption verified. Other stores, key rotation and independent review remain open. Checkpoint 4: secret deletion revokes grants; recreation tested. | Open |
| 10.09 | Audit logging | INTEGRATION VERIFIED | src/agency/audit-log.js, src/agency/foundation.js | test/audit-integrity.test.js, test/governance.test.js | Metadata-only authenticated task chain detects changes and truncation against an external checkpoint. Host must retain checkpoints. Independent integrity review outstanding. Checkpoint 3 rejects unsafe writer lock files (test/batch1-observability.test.js). | Open |
| 10.10 | Prompt injection defenses | PARTIAL | src/agency/knowledge-skills.js | test/research-studio.test.js | Knowledge-assisted runs explicitly tool-free; adversarial integration review remains open | Open |
| 10.11 | Execution and spending limits | PARTIAL | src/agency/enforcement.js | test/security-completion.test.js; test/batch2-accounting.test.js | Provider billing caps | Open |

## Interfaces

Exercise actual CLI, TUI, browser, editor and typed SDK interfaces against shared governed execution.

Risk — Bearer leakage and unauthorized operations

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 11.01 | Interactive CLI | ACCEPTED | src/cli.js, src/ui/App.js | scripts/terminal-check.py, test/headless-host.test.js | PTY interactive help, streamed response, save and exit with local protocol fixture. Denial and cancellation checked in CLI subprocess. | ACCEPTED |
| 11.02 | Terminal user interface | INTEGRATION VERIFIED | src/ui/App.js, src/ui/SmartInput.js | scripts/terminal-check.py, test/responsive-layout.test.js | Keyboard commands, streaming and resize in Linux PTY. Workstation-specific verification remains open. Invalid geometry regression passed. | Open |
| 11.03 | GNOME desktop launcher | EXTERNAL VERIFICATION REQUIRED | scripts/install-launcher.js | test/launcher.test.js | GNOME launch Atomic icon replacement regression passed on Linux. | Open |
| 11.04 | Responsive terminal layout | ACCEPTED | src/ui/layout.js, src/ui/App.js | scripts/terminal-check.py, test/responsive-layout.test.js | Live resize through 120, 72, 40 and 120 columns, continued input and layout budget tests. | ACCEPTED |
| 11.05 | Thinking indicators and tool trails | ACCEPTED | src/ui/ToolTrail.js, src/ui/ThinkingIndicator.js, src/ui/App.js | test/trail-load.test.js, scripts/terminal-trail-check.py | Ink animation, status updates, success, failure and unfinished calls verified under 10000 completed calls. Latest 12 steps rendered. Original transcript retained. Real approval and cancellation in PTY. | ACCEPTED |
| 11.06 | JavaScript and TypeScript SDK | INTEGRATION VERIFIED | src/agency/integration.js | test/framework-integration.test.js | Authenticated loopback plus browser smoke. Queue correlationId typing corrected; whole runtime typings | Open |
| 11.07 | REST API server | ACCEPTED | src/agency/integration.js, src/agency/data-api.js, src/agency/foundation.js | test/framework-integration.test.js, test/studio.test.js, test/ground-zerro.test.js | Loopback HTTP authorization, malformed bodies, read-only and data-only scopes, shutdown, restart and client operations verified. No remote exposure. | ACCEPTED |
| 11.08 | Web dashboard (Agency Studio) | INTEGRATION VERIFIED | src/agency/studio.js, src/agency/integration.js | test/research-studio.test.js | Browser and SDK schedule and cancel verified. Full platform UI incomplete. Token and asset preflight before allocation; integration test blocked. | Open |
| 11.09 | VS Code extension | EXTERNAL VERIFICATION REQUIRED | extensions/vscode/extension.cjs | No direct evidence | Extension host Mock extension UUID and request timeout regression passed. | Open |
| 11.10 | Headless execution mode | ACCEPTED | src/agency/commands.js, src/agency/foundation.js, src/providers/local-format.js | test/headless-host.test.js, test/live-adapters.test.js, test/session-cancellation.test.js, scripts/live-providers.mjs, docs/checks-5.29/live-providers.log | Real CLI child executed Qwen with local JSON and persisted the exact completed task. Separate tests check cancellation, denial and remote origin refusal. No fallback from private mode. | ACCEPTED |

## Observability

Verify trace correlation, redaction, persistence, measured usage, evaluations and report consistency.

Risk — Sensitive telemetry and inaccurate billing

| ID | Original requirement | Status | Source or nearest implementation | Executed test or candidate | Integration evidence or outstanding check | Decision |
|---|---|---|---|---|---|---|
| 12.01 | Token usage commands | PARTIAL | src/ui/App.js | No direct evidence | Billing comparison | Open |
| 12.02 | Session history | ACCEPTED | src/history/store.js, src/engine/context.js | test/session-governance.test.js, test/session-cancellation.test.js, scripts/terminal-check.py | History capped at 1000, deduplication, slash-command exclusion, private writes and restored sessions. | ACCEPTED |
| 12.03 | Tool execution trails | ACCEPTED | src/ui/ToolTrail.js, src/ui/App.js, src/engine/turn.js | scripts/terminal-trail-check.py, test/tool-dispatch.test.js | Real Ink PTY against local HTTP fixture rendered approved, denied and cancelled commands. Correlated failed result verified. See checks-5.29/trail.log. | ACCEPTED |
| 12.04 | Automated tests | ACCEPTED | package.json | test/ · 321 passed | Clean locked install and real regression execution including rejection paths | ACCEPTED |
| 12.05 | Structured event logging | TESTED | src/agency/security-observability.js | test/security-observability.test.js | Checkpoint 3 validates scalar metadata and refreshes retained events on write (test/batch1-observability.test.js). All service events remain open. | Open |
| 12.06 | Agent execution traces | ACCEPTED | src/agency/runtime.js, src/agency/lifecycle.js, src/agency/security-observability.js | test/session-cancellation.test.js, test/security-observability.test.js, test/workflow-journal.test.js | SDK to queue to inference cancellation and workflow trace correlation survive restart. Bounded metadata excludes objective. | ACCEPTED |
| 12.07 | Performance metrics | ACCEPTED | src/agency/security-observability.js, src/agency/studio.js | test/audit-integrity.test.js, test/security-observability.test.js, test/research-studio.test.js | 1,000 in-process managed tasks, batches of 25, 2,000 trace events. Verified nearest-rank percentiles and missing sample counts. No external service latency claim. | ACCEPTED |
| 12.08 | Cost monitoring | PARTIAL | src/agency/provider-intelligence.js | test/provider-intelligence.test.js; test/batch2-accounting.test.js | Billing comparison | Open |
| 12.09 | Agent evaluation framework | ACCEPTED | src/agency/evaluation.js, src/agency/check-worker.js | test/evaluation.test.js, test/adaptive-profiles.test.js | Independent module checks in disposable Node workers correctly accepted and rejected arithmetic, interrupted CPU-bound work and recovered. Callback mode remains cooperative. Modules must be trusted. | ACCEPTED |
| 12.10 | Workflow execution reports | ACCEPTED | src/agency/workflow-journal.js, src/agency/developer-workflows.js, src/agency/persistence.js | test/workflow-journal.test.js, test/developer-workflows.test.js, test/research-studio.test.js | Report persisted exactly once across lost acknowledgement, redacted Studio summaries and approval failures. | ACCEPTED |

### Batch 2 checkpoint 1 evidence

04.04 and 04.05: shared stream reader and Ollama completion hardening; three targeted tests passed (`test/batch2-provider-stream.test.js`). Live verification remains outstanding; statuses unchanged.
