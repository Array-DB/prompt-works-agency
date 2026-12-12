# Integration and security audit — 4.2.0-alpha.1

Scope: source inventory, targeted review of recent modules and existing regression suite. No independent penetration test or live provider validation.

| Priority | Finding | Evidence | Completion gate |
|---|---|---|---|
| P0 | Generated-agent retirement is wrapper-only | generated-agents.js retire/run; index.js direct run | Central lifecycle authorization across all execution paths |
| P0 | No OS sandbox; ProjectReader is not a universal boundary | security-observability.js | Isolated worker and adversarial filesystem tests |
| P0 | Usage reservations not enforced at provider boundary | security-observability.js UsageBudget; provider-tools.js | Provider-aware limits and accounting, fail closed when unknown |
| P0 | Legacy CLI and SDK have distinct execution paths | engine/turn.js; agency/runtime.js | Shared authorization contract and compatibility tests |
| P1 | Provider fallback may violate requested capabilities | provider-tools.js ProviderRouter; providers/manager.js | Capability-preserving fallback test |
| P1 | Queue is in-memory, cancellation cooperative | integration.js TaskQueue | Durable lifecycle and explicit recovery without replay |
| P1 | Unified initializer only constructs configured runtime and queue | integration.js createIntegratedAgency | Explicit subsystem ownership, initialization and shutdown |
| P1 | RAG and skill resolution require host integration | knowledge-skills.js | Opt-in runtime integration with provenance and permission tests |
| P1 | Studio has single bearer credential and no tenant isolation | integration.js createAgencyServer | Keep loopback-only until separate deployment security review |
| P2 | Type declarations cover integration subpath only | integration.d.ts | Compile public SDK examples and verify exports |
| P2 | Workflow report display requires host callback | studio.js | Connect persistent report inventory |
| P2 | Extension host and browser interaction unverified | extensions/vscode; studio.test.js | Actual editor and browser integration tests |

## Completion sequence
4.3: unified initialization, explicit ownership, shared policy and compatibility tests.
4.4: lifecycle authorization, durable queue, bounded delegation and recovery inspection.
4.5: isolated execution, provider resource enforcement, filesystem and credential boundaries.
4.6: complete SDK contracts, MCP interoperability, live provider and UI verification, remaining feature gaps.
5.0: candidate only after acceptance gates and independent security review.

Remaining unmapped requirements in the feature matrix require dedicated implementation plans. No automatic replay, unrestricted autonomy or production certification is implied.
