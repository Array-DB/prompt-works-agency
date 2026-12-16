# Batch 53 — Acceptance Gap Reconciliation

Fresh local G0 regression: 144 passed, 0 failed (Node 22.16.0). Formal inventory: 90 accepted, 41 open; stable gate exit 1. Historical decisions retained.

## Outstanding formal requirements

| ID | Requirement | Status | Recorded gap |
|---|---|---|---|
| 02.02 | Agent Clean workflow | PARTIAL | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. |
| 04.01 | Anthropic provider | EXTERNAL VERIFICATION REQUIRED | Live stream and errors |
| 04.02 | ChatGPT/Codex provider | EXTERNAL VERIFICATION REQUIRED | Live login and stream |
| 04.04 | Google Gemini provider | EXTERNAL VERIFICATION REQUIRED | Header authentication, model listing, completion and streamed text checked on loopback. Live Gemini remains unverified. |
| 04.05 | Ollama provider | EXTERNAL VERIFICATION REQUIRED | Local daemon |
| 04.10 | Cost and performance tracking | PARTIAL | Invoice reconciliation |
| 05.01 | Bash execution | PARTIAL | Private output artifacts tested; OS containment open |
| 05.02 | PowerShell module | PARTIAL | Bash spawn failure tested; native PowerShell and Windows run outstanding |
| 05.03 | HTTP requests | PARTIAL | Bounded response reading and HTTP URL validation tested; network policy remains open. |
| 05.05 | File editing | INTEGRATION VERIFIED | Explicit confirmation, disabled execution and changed-file rejection through the portable loop. Shell-wide control remains open. Atomic read identity and text validation regression: test/batch1-edit-policy.test.js. |
| 05.09 | Custom tool plugins | PARTIAL | Strict custom validation tested; plugin isolation open |
| 05.10 | Database tools | TESTED | Sparse collection validation and initialization cleanup added; external database and regression validation outstanding |
| 07.01 | Maintain Order workflow | PARTIAL | Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). |
| 07.02 | Agent Clean workflow | PARTIAL | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. |
| 07.03 | Systemd scheduling | PARTIAL | Calendar and two direct ExecStart runs passed. Unit verification and live timer firing still required. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). |
| 08.01 | DuckDuckGo search | EXTERNAL VERIFICATION REQUIRED | Challenge detection verified. No valid live result set |
| 08.02 | Brave search | EXTERNAL VERIFICATION REQUIRED | Live query |
| 08.03 | Google search | EXTERNAL VERIFICATION REQUIRED | Live query |
| 08.04 | Reddit search | EXTERNAL VERIFICATION REQUIRED | Public query returned HTTP 403. Authorized live results pending |
| 09.01 | Maintain Order protocol | PARTIAL | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. |
| 09.02 | Agent Clean protocol | PARTIAL | Local preview, explicit approval, collision and rollback checks. Live Manjaro, dependency review and wider classification remain open. Private bounded state reads and receipt permission regression tests passed (test/batch3-clean-state.test.js); acceptance remains open. |
| 09.08 | Organization-wide policies | PARTIAL | Shared SQLite denials across local processes. Remote policy distribution and independent review remain open. Batch 3 checkpoint 2: targeted state/directory protection tests passed (test/batch3-schedule-policy.test.js). |
| 10.01 | OAuth authentication | EXTERNAL VERIFICATION REQUIRED | Mock state and token validation; live OAuth outstanding |
| 10.02 | Credential management | INTEGRATION VERIFIED | OAuth migration, authenticated encryption, key rotation, tamper rejection and refresh/logout races checked. Config API keys and credentials managed outside this store remain open. Checkpoint 4: unsafe writer lock rejection tested. |
| 10.03 | Command confirmations | INTEGRATION VERIFIED | Malformed, missing, failed and cancelled confirmation denied by targeted helper tests. Independent security review and unified execution remain open. |
| 10.04 | File change approvals | INTEGRATION VERIFIED | Stale and malformed approvals denied. Independent review outstanding. Atomic stale-content and symlink rejection regression: test/batch1-edit-policy.test.js. |
| 10.05 | Sandboxed execution | PARTIAL | Gateway rejects malformed and cancelled requests; OS sandbox absent |
| 10.06 | Agent permission policies | TESTED | All entry points Sparse and empty tool identifier rejection regression: test/batch1-edit-policy.test.js. |
| 10.07 | Filesystem access boundaries | TESTED | Parent directory races Checkpoint 4: hard-linked file rejection tested. |
| 10.08 | Secret management | INTEGRATION VERIFIED | Memory field encryption verified. Other stores, key rotation and independent review remain open. Checkpoint 4: secret deletion revokes grants; recreation tested. |
| 10.09 | Audit logging | INTEGRATION VERIFIED | Metadata-only authenticated task chain detects changes and truncation against an external checkpoint. Host must retain checkpoints. Independent integrity review outstanding. Checkpoint 3 rejects unsafe writer lock files (test/batch1-observability.test.js). |
| 10.10 | Prompt injection defenses | PARTIAL | Knowledge-assisted runs explicitly tool-free; adversarial integration review remains open |
| 10.11 | Execution and spending limits | PARTIAL | Provider billing caps |
| 11.02 | Terminal user interface | INTEGRATION VERIFIED | Keyboard commands, streaming and resize in Linux PTY. Workstation-specific verification remains open. Invalid geometry regression passed. |
| 11.03 | GNOME desktop launcher | EXTERNAL VERIFICATION REQUIRED | GNOME launch Atomic icon replacement regression passed on Linux. |
| 11.06 | JavaScript and TypeScript SDK | INTEGRATION VERIFIED | Authenticated loopback plus browser smoke. Queue correlationId typing corrected; whole runtime typings |
| 11.08 | Web dashboard (Agency Studio) | INTEGRATION VERIFIED | Browser and SDK schedule and cancel verified. Full platform UI incomplete. Token and asset preflight before allocation; integration test blocked. |
| 11.09 | VS Code extension | EXTERNAL VERIFICATION REQUIRED | Extension host Mock extension UUID and request timeout regression passed. |
| 12.01 | Token usage commands | PARTIAL | Billing comparison |
| 12.05 | Structured event logging | TESTED | Checkpoint 3 validates scalar metadata and refreshes retained events on write (test/batch1-observability.test.js). All service events remain open. |
| 12.08 | Cost monitoring | PARTIAL | Billing comparison |

## Journals evidence reconciliation

The separate provisional Batch 50 inventory remains 12 locally tested, 4 pending, 4 outstanding. Batch 50.1 adds structured inspection but not editing or approval (J19). Batch 51 adds six simulated recovery tests supporting J03/J07/J20; actual process termination and power loss remain unverified. Batch 52 adds four defensive tests supporting J03/J11 and authorization isolation; independent assessment remains pending. J13/J14/J15 remain pending; J16–J19 remain outstanding. No automatic promotion.

## Release blockers and next steps

Prioritize dependency installation and full-framework checks, local authenticated browser checks, original specification reconciliation, independent review and recovery verification. Do not equate local regression success with release certification. No production code or permissions changed. Startup already defaults to port 0; use STUDIO_PORT=0 npm run g0:studio and the printed URL. No live startup or dependency installation attempted.

Evidence: ground-zerro/verification/g053-{tests,acceptance,release}.log and g053-register.json.
