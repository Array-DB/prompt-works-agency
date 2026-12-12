Current decisions are in [the 5.29 register](ACCEPTANCE-5.29.md). The following is the original baseline.

# Release acceptance — 5.18.0-alpha.2

All 131 requirements remain pending formal acceptance. Historical status is not certification. New integration evidence: test/research-studio.test.js (11.07, 11.08, 03.01, 03.02 candidate evidence only). See FEATURE-MATRIX.md for historical source pointers and FEATURE-COMPLETION.md for gates.

| ID | Requirement | Baseline | Acceptance | Target |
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
| 02.01 | Search agents | I | Pending | 5.9.0 |
| 02.02 | Agent Clean workflow | I | Pending | 5.9.0 |
| 02.03 | Agent registry | A | Pending | 5.9.0 |
| 02.04 | Custom agent creation | A | Pending | 5.9.0 |
| 02.05 | Agent teams | A | Pending | 5.9.0 |
| 02.06 | Agent profiles and permissions | P | Pending | 5.9.0 |
| 02.07 | Agent-to-agent communication | P | Pending | 5.9.0 |
| 02.08 | Supervisor agents | P | Pending | 5.9.0 |
| 02.09 | YAML and JSON agent definitions | P | Pending | 5.9.0 |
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
| 09.01 | Maintain Order protocol | I | Pending | 5.14.0 |
| 09.02 | Agent Clean protocol | I | Pending | 5.14.0 |
| 09.03 | PromptWorks.md project instructions | I | Pending | 5.14.0 |
| 09.04 | CLAUDE.md fallback compatibility | I | Pending | 5.14.0 |
| 09.05 | AGENTS.md compatibility | P | Pending | 5.14.0 |
| 09.06 | Skills system | P | Pending | 5.14.0 |
| 09.07 | Custom protocol registry | P | Pending | 5.14.0 |
| 09.08 | Organization-wide policies | P | Pending | 5.14.0 |
| 09.09 | Agent operating procedures | P | Pending | 5.14.0 |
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

## Alpha.2 candidate evidence
08.07, 08.09, 08.10, 08.11: src/agency/knowledge-skills.js, src/agency/ground-zerro.js, test/knowledge-skills.test.js, test/research-studio.test.js. 11.07/11.08: authenticated knowledge inventory integration. 08.08 remains text ingestion only. No formal acceptance promotion.

Protocol candidate evidence (09.03–09.05): test/promptworks-context.test.js; two passing tests. No formal acceptance changes.

## 5.15 candidate evidence
07.04, 07.09, 12.10: test/developer-workflows.test.js and test/research-studio.test.js verify exception reporting, checkpoint writes and persistent Foundation reports. Recovery, scheduling and full acceptance remain pending.

## 5.16 candidate evidence
06.08 and 06.15: src/agency/developer-workflows.js and test/developer-workflows.test.js (bounded lexical search and npm lockfile inspection, negative input and symlink tests). No formal acceptance promotion; all 131 remain pending.

## 5.17 candidate evidence
11.06 and 11.07: test/framework-integration.test.js verifies authenticated SDK submission, listing, retrieval, cancellation response and rejection of invalid origins, IDs and credentials. TypeScript compilation and live editor/browser acceptance remain pending. No formal acceptance promotion.

## v5.18.0-alpha.1 — Observability increment

Ground Zerro supplies a persistent SQLite trace file to Foundation. TraceCollector retains a bounded window of metadata, wall-clock timestamps and duration samples where the start event remains available. Studio overview exposes aggregate metrics. Candidate evidence for 12.05–12.07: test/security-observability.test.js and test/research-studio.test.js. Targeted tests 11/11; full suite 277/280 with recovered dependencies. No formal acceptance promotion. Single trusted process only; no tamper-proof audit, encryption, or billing reconciliation.

## Consolidated validation evidence (alpha.2)

- 11.01, 11.03, 07.01, 09.01: CLI and Maintain Order regression tests now pass with local Commander 13.1.0; exact locked dependency installation remains pending.
- 11.06, 11.07: `test/framework-integration.test.js` verifies local SDK redirect rejection, timeout and malformed UUID rejection; `tsc --noEmit --strict --lib es2022,dom src/agency/integration.d.ts` passes.
- All 131 acceptance states remain pending; these are candidate evidence, not certification.

### v5.18.0-alpha.3 — Durable queue privacy
Terminal jobs clear stored objectives on completion or cancellation; interrupted jobs retain recovery input. Candidate evidence for 01.10 and 10 (security): test/lifecycle-foundation.test.js. No formal acceptance promotion. Logical deletion is not secure erasure.
