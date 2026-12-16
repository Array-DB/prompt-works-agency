# Batch 67 — Acceptance gap register

Baseline: Batch 66. Historical evidence only; no acceptance promotion.

Priority 0: obtain Manjaro installation and framework logs before any release decision.
Priority 1: defensive data protection, credential handling, audit and read-only UI review.
Priority 2: other requirements remain deferred pending explicit scope and independent review.

## Requirement-by-requirement inventory

### 02.02 — Agent Clean workflow
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/protocols/clean-batch.js, src/ui/App.js
- Recorded tests: test/clean-batch.test.js, scripts/terminal-check.py
- Historical gap: Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 04.01 — Anthropic provider
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/providers/anthropic.js
- Recorded tests: test/batch2-anthropic-stream.test.js (mock stream)
- Historical gap: Live stream and errors
- Decision: open; require fresh evidence and independent review against the original requirement.

### 04.02 — ChatGPT/Codex provider
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/providers/chatgpt-codex.js
- Recorded tests: test/chatgpt-codex-provider.test.js
- Historical gap: Live login and stream
- Decision: open; require fresh evidence and independent review against the original requirement.

### 04.04 — Google Gemini provider
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/providers/gemini.js
- Recorded tests: test/provider-monitor.test.js
- Historical gap: Header authentication, model listing, completion and streamed text checked on loopback. Live Gemini remains unverified.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 04.05 — Ollama provider
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/providers/ollama.js
- Recorded tests: test/ollama-provider.test.js
- Historical gap: Local daemon
- Decision: open; require fresh evidence and independent review against the original requirement.

### 04.10 — Cost and performance tracking
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/provider-intelligence.js
- Recorded tests: test/provider-intelligence.test.js; test/batch2-accounting.test.js
- Historical gap: Invoice reconciliation
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.01 — Bash execution
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/exec/bash.js
- Recorded tests: test/tool-dispatch.test.js, test/batch1-shell-plugin.test.js
- Historical gap: Private output artifacts tested; OS containment open
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.02 — PowerShell module
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/exec/pwsh.js
- Recorded tests: test/batch2-final.test.js
- Historical gap: Bash spawn failure tested; native PowerShell and Windows run outstanding
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.03 — HTTP requests
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/exec/fetch.js
- Recorded tests: test/tool-dispatch.test.js, test/batch1-http.test.js
- Historical gap: Bounded response reading and HTTP URL validation tested; network policy remains open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.05 — File editing
- Historical status: INTEGRATION VERIFIED
- Priority: 2 — deferred
- Recorded source: src/engine/turn.js, src/edit/apply.js
- Recorded tests: test/session-governance.test.js, test/agent-execution.test.js
- Historical gap: Explicit confirmation, disabled execution and changed-file rejection through the portable loop. Shell-wide control remains open. Atomic read identity and text validation regression: test/batch1-edit-policy.test.js.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.09 — Custom tool plugins
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/provider-tools.js
- Recorded tests: test/provider-tools.test.js, test/batch1-shell-plugin.test.js
- Historical gap: Strict custom validation tested; plugin isolation open
- Decision: open; require fresh evidence and independent review against the original requirement.

### 05.10 — Database tools
- Historical status: TESTED
- Priority: 2 — deferred
- Recorded source: src/agency/production.js
- Recorded tests: test/production.test.js
- Historical gap: Sparse collection validation and initialization cleanup added; external database and regression validation outstanding
- Decision: open; require fresh evidence and independent review against the original requirement.

### 07.01 — Maintain Order workflow
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/commands/maintain-order.js
- Recorded tests: scripts/maintenance-check.py, test/clean-batch.test.js
- Historical gap: Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js).
- Decision: open; require fresh evidence and independent review against the original requirement.

### 07.02 — Agent Clean workflow
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/protocols/clean-batch.js, src/ui/App.js
- Recorded tests: test/clean-batch.test.js, scripts/terminal-check.py
- Historical gap: Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 07.03 — Systemd scheduling
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/commands/maintain-order.js
- Recorded tests: scripts/maintenance-check.py, test/clean-batch.test.js
- Historical gap: Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js).
- Decision: open; require fresh evidence and independent review against the original requirement.

### 08.01 — DuckDuckGo search
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/search/agents.js
- Recorded tests: Mock response validation: test/batch2-search.test.js
- Historical gap: Challenge detection verified. No valid live result set
- Decision: open; require fresh evidence and independent review against the original requirement.

### 08.02 — Brave search
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/search/agents.js
- Recorded tests: Mock response validation: test/batch2-search.test.js
- Historical gap: Live query
- Decision: open; require fresh evidence and independent review against the original requirement.

### 08.03 — Google search
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/search/agents.js
- Recorded tests: Mock response validation: test/batch2-search.test.js
- Historical gap: Live query
- Decision: open; require fresh evidence and independent review against the original requirement.

### 08.04 — Reddit search
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/search/agents.js
- Recorded tests: Mock response validation: test/batch2-search.test.js
- Historical gap: Public query returned HTTP 403. Authorized live results pending
- Decision: open; require fresh evidence and independent review against the original requirement.

### 09.01 — Maintain Order protocol
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/protocols/clean-batch.js, src/ui/App.js
- Recorded tests: test/clean-batch.test.js, scripts/terminal-check.py
- Historical gap: Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 09.02 — Agent Clean protocol
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/protocols/clean-batch.js, src/ui/App.js
- Recorded tests: test/clean-batch.test.js, scripts/terminal-check.py
- Historical gap: Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 09.08 — Organization-wide policies
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/procedures.js, src/agency/knowledge-skills.js, src/agency/capabilities.js
- Recorded tests: test/procedures.test.js, test/knowledge-skills.test.js, test/studio.test.js
- Historical gap: Shared SQLite denials across local processes. Remote policy distribution and independent review remain open. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js).
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.01 — OAuth authentication
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: src/auth/oauth.js
- Recorded tests: test/batch2-final.test.js
- Historical gap: Mock state and token validation; live OAuth outstanding
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.02 — Credential management
- Historical status: INTEGRATION VERIFIED
- Priority: 1 — defensive review
- Recorded source: src/auth/store.js, src/client.js, src/cli.js, src/config.js
- Recorded tests: test/oauth-storage.test.js
- Historical gap: OAuth migration, authenticated encryption, key rotation, tamper rejection and refresh/logout races checked. Config API keys and credentials managed outside this store remain open. Checkpoint 4: unsafe writer lock rejection tested.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.03 — Command confirmations
- Historical status: INTEGRATION VERIFIED
- Priority: 2 — deferred
- Recorded source: src/engine/turn.js
- Recorded tests: test/session-governance.test.js, test/agent-execution.test.js
- Historical gap: Malformed, missing, failed and cancelled confirmation denied by targeted helper tests. Independent security review and unified execution remain open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.04 — File change approvals
- Historical status: INTEGRATION VERIFIED
- Priority: 1 — defensive review
- Recorded source: src/engine/turn.js, src/agency/project-editor.js
- Recorded tests: test/session-governance.test.js, test/project-editor.test.js
- Historical gap: Stale and malformed approvals denied. Independent review outstanding. Atomic stale-content and symlink rejection regression: test/batch1-edit-policy.test.js.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.05 — Sandboxed execution
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/enforcement.js
- Recorded tests: test/enforcement.test.js
- Historical gap: Gateway rejects malformed and cancelled requests; OS sandbox absent
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.06 — Agent permission policies
- Historical status: TESTED
- Priority: 2 — deferred
- Recorded source: src/agency/governance.js
- Recorded tests: test/security-completion.test.js
- Historical gap: All entry points Sparse and empty tool identifier rejection regression: test/batch1-edit-policy.test.js.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.07 — Filesystem access boundaries
- Historical status: TESTED
- Priority: 1 — defensive review
- Recorded source: src/agency/security-controls.js
- Recorded tests: test/security-observability.test.js
- Historical gap: Parent directory races Checkpoint 4: hard-linked file rejection tested.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.08 — Secret management
- Historical status: INTEGRATION VERIFIED
- Priority: 1 — defensive review
- Recorded source: src/agency/memory-crypto.js, src/agency/security-controls.js
- Recorded tests: test/memory-crypto.test.js, test/security-completion.test.js
- Historical gap: Memory field encryption verified. Other stores, key rotation and independent review remain open. Checkpoint 4: secret deletion revokes grants; recreation tested.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.09 — Audit logging
- Historical status: INTEGRATION VERIFIED
- Priority: 1 — defensive review
- Recorded source: src/agency/audit-log.js, src/agency/foundation.js
- Recorded tests: test/audit-integrity.test.js, test/governance.test.js
- Historical gap: Metadata-only authenticated task chain detects changes and truncation against an external checkpoint. Host must retain checkpoints. Independent integrity review outstanding. Checkpoint 3 rejects unsafe writer lock files (test/batch1-observability.test.js).
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.10 — Prompt injection defenses
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/knowledge-skills.js
- Recorded tests: test/research-studio.test.js
- Historical gap: Knowledge-assisted runs explicitly tool-free; adversarial integration review remains open
- Decision: open; require fresh evidence and independent review against the original requirement.

### 10.11 — Execution and spending limits
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/enforcement.js
- Recorded tests: test/security-completion.test.js; test/batch2-accounting.test.js
- Historical gap: Provider billing caps
- Decision: open; require fresh evidence and independent review against the original requirement.

### 11.02 — Terminal user interface
- Historical status: INTEGRATION VERIFIED
- Priority: 2 — deferred
- Recorded source: src/ui/App.js, src/ui/SmartInput.js
- Recorded tests: scripts/terminal-check.py, test/responsive-layout.test.js
- Historical gap: Keyboard commands, streaming and resize in Linux PTY. Workstation-specific verification remains open. Invalid geometry regression passed.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 11.03 — GNOME desktop launcher
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: scripts/install-launcher.js
- Recorded tests: test/launcher.test.js
- Historical gap: GNOME launch Atomic icon replacement regression passed on Linux.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 11.06 — JavaScript and TypeScript SDK
- Historical status: INTEGRATION VERIFIED
- Priority: 2 — deferred
- Recorded source: src/agency/integration.js
- Recorded tests: test/framework-integration.test.js
- Historical gap: Authenticated loopback plus browser smoke. Queue correlationId typing corrected; whole runtime typings
- Decision: open; require fresh evidence and independent review against the original requirement.

### 11.08 — Web dashboard (Agency Studio)
- Historical status: INTEGRATION VERIFIED
- Priority: 1 — defensive review
- Recorded source: src/agency/studio.js, src/agency/integration.js
- Recorded tests: test/research-studio.test.js
- Historical gap: Browser and SDK schedule and cancel verified. Full platform UI incomplete. Token and asset preflight before allocation; integration test blocked.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 11.09 — VS Code extension
- Historical status: EXTERNAL VERIFICATION REQUIRED
- Priority: 2 — deferred
- Recorded source: extensions/vscode/extension.cjs
- Recorded tests: No direct evidence
- Historical gap: Extension host Mock extension UUID and request timeout regression passed.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 12.01 — Token usage commands
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/ui/App.js
- Recorded tests: No direct evidence
- Historical gap: Billing comparison
- Decision: open; require fresh evidence and independent review against the original requirement.

### 12.05 — Structured event logging
- Historical status: TESTED
- Priority: 1 — defensive review
- Recorded source: src/agency/security-observability.js
- Recorded tests: test/security-observability.test.js
- Historical gap: Checkpoint 3 validates scalar metadata and refreshes retained events on write (test/batch1-observability.test.js). All service events remain open.
- Decision: open; require fresh evidence and independent review against the original requirement.

### 12.08 — Cost monitoring
- Historical status: PARTIAL
- Priority: 2 — deferred
- Recorded source: src/agency/provider-intelligence.js
- Recorded tests: test/provider-intelligence.test.js; test/batch2-accounting.test.js
- Historical gap: Billing comparison
- Decision: open; require fresh evidence and independent review against the original requirement.

## Limitations
No fresh full-framework, Manjaro, browser or external provider verification. Historical references are not fresh evidence. No production changes. Later Journals specification remains separately tracked in Batch 58 and Batch 64. Alpha retained.
