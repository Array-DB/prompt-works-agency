# Prompt Works Agency 5.20.0-alpha.1

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

**Development prerelease.** [Current register](ACCEPTANCE-5.20.md) covers 131 original requirements. Engineering acceptance is 18 of 131 under the listed scopes. 113 remain open. No independent certification.

## Installation and first run

Use Node.js 24, npm 11, Git and GNU sed. From the extracted project root run

```sh
npm ci
npm test
npm run build
npm run lint
npm run typecheck
npm run acceptance
node examples/journal.mjs
npm run studio -- --offline --research --documents --schedules
```

Open http://127.0.0.1:8765 and enter the token shown by the process. Use Connect / refresh. Enter an objective and select a future local time to schedule one tool-free step. Refresh to see the current state or cancel before dispatch. The example runs the scheduler every second. Restarting with --schedules also runs overdue Studio tasks. Omit that switch to keep scheduling disabled. Pending tasks remain stored. A stopped process executes nothing. Offline mode uses deterministic answers. Stop with Ctrl+C.

Use Add document and Search for local documents. Omit --documents to disable document routes. Search now covers older documents as well. Text indexing is transactional, with paged scanning for short terms, semantic searches and installations without FTS5. Evidence remains untrusted.

## API and developer guide

See [existing task and document contracts](RELEASE-5.19.0-alpha.1.md#sdk-and-rest). The former 100-document cutoff no longer applies. Bearer authentication, local IPv4 loopback and the JSON request size limit remain. POST /schedules accepts a client-generated lowercase UUID key, registered agent, objective up to 8000 characters, integer due time in epoch milliseconds and confirm set to true. A duplicate key fails. DELETE /schedules/{uuid} requests cancellation of a Studio job. The SDK exposes schedule(task) and cancelSchedule(id). GET /overview includes up to 100 recent workflow states without objectives. Use a single trusted operator. Schedule identifiers and event names should contain no secrets.

Host integrations use groundZerro.foundation.services.journal. Use schedule(yaml,options) with a stable key, actor and explicit confirm. Call dispatch with the same event name for a one-shot event or start with an interval and an onError callback. The reserved event studio-once is for the local Studio example. Each tick claims at most 20 jobs sequentially. Inspect with inspect(id). Stage approvals use a host callback that must return true. An absent approval is a denial. The audit actor is host-asserted. A timer stops on dispatch error. No system daemon is installed.

For interrupted work, inspect the attempt key and reconcile the provider's actual outcome first. resume(id,{actor,confirm:true}) reuses committed outcomes within the original deadline. A pending attempt requires an additional reconcile object with its exact key and decision set to abandon. This cancels that attempt without dispatching it again. Success-only dependents skip it. Explicit always branches can still run. Do not start a second host against the same directory. The journal cannot guarantee exactly-once execution outside the process. Ordinary workflows.run calls do not opt into durable scheduling.

Ground Zerro runWithKnowledge accepts requireCitations true. A completed answer then needs references in the form [doc:UUID@offset]. Each must match live retrieved content. This validates attribution, not truth. The default retains legacy response behavior.

Run node examples/mcp-server.mjs under an MCP stdio client after the development install. The included server exposes word-count only. The official SDK is a development dependency. Runtime integrations can bind their own client or server to ToolEngine. Abort signals propagate to supported adapters. Cancellation cannot reverse committed side effects.

## Migration, security and rollback

1. Stop every writer and back up the entire research directory and private user data. Check restoration on a copy.
2. Opening Ground Zerro creates workflows.db and backfills the knowledge index as needed. Legacy diagnostic snapshots do not authorize replay. Earlier durable queue cleanup still applies. Session filenames now include a UUID suffix while ordinary legacy IDs remain readable.
3. For optional memory encryption pass a 32-byte Uint8Array as memoryKey to createGroundZerro or MemoryEngine. Obtain it from a trusted host secret store. For existing plaintext rows also pass migrateMemory true once after backup. The private and shared tables migrate in the same SQLite transaction. Standard Studio CLI startup does not supply a key. Use createResearchStudio with the same options for encrypted stores.
4. Reopen using the original key, compare counts and sample searches, then verify private and team denial paths. Do not lose the key. No key recovery or automatic rotation is provided. Restore the matching offline backup and old version to roll back. Never reopen an encrypted database in an older application.

| Threat | Exercised control | Remaining exposure |
|---|---|---|
| Lost response or process crash | Write-ahead attempt claim, confirmed recovery and immutable report publication | External reconciliation still required |
| Unauthorized memory reads | AES-256-GCM field protection, owner binding and wrong-key denial | IDs, timestamps, embeddings, knowledge, workflow inputs, snapshots, logs and other stores can remain readable |
| Old data remnants | Explicit migration and scoped logical deletion | SQLite pages, temporary files and backups may retain plaintext |
| Local API misuse | Authentication, disabled-by-default scheduling, bounded one-step tasks | Single bearer, no tenant separation, actor identity supplied by trusted host |
| Malicious tools and retrieved content | Profile checks, cancellation, live citation matching | No comprehensive OS sandbox or prompt-injection guarantee |
| Service overload | Queue and attempt limits, paginated retrieval, cancellation | Large collections still require bounded deployment resources. Approval callbacks may ignore cancellation |

Production security review remains outstanding. Do not expose the server publicly.

## Validation and release blockers

Linux x64 with Node 24.24.0 and npm 11.21.3. See [test execution log](checks-5.20/npm-test.log) and adjacent command logs. Clean installation added 211 packages. Production dependency ranges are unchanged. Added @modelcontextprotocol/sdk 1.32.2 as a locked development dependency. npm audit reported no known vulnerabilities. Build checks native ESM packaging. Lint checks the selected correctness rules. TypeScript compiles the integration consumer. Browser verification uses Python Playwright and Chromium 158 on PATH. Run python scripts/browser-check.py with port 8765 free. The earlier failed citation test was caused by an omitted option binding and passed after correction.

The 304 tests include actual SQLite, Git, TypeScript language server, stdio MCP peer, local HTTP cancellation, deliberate child-process termination and deterministic provider fixtures. Chromium checks are separate. No live hosted model credentials were available. VS Code extension host, GNOME, real provider billing, live search and production migrations remain unverified. systemctl --user is-system-running returned offline. The local MCP round trip does not certify third-party services. The register check verifies IDs, titles and evidence paths. npm run release:check intentionally exits 1 while requirements remain open. Passing that inventory check alone could never certify every external gate.

## Continuation

First open item 01.01. Run node --test test/runtime.test.js test/session-cancellation.test.js test/framework-integration.test.js. Compare src/engine/turn.js and src/agency/commands.js with src/agency/runtime.js and src/agency/foundation.js. Add legacy CLI parity tests for governance and cancellation before unifying dispatch. For 07.10 replace host-asserted actor identity with authenticated operator binding. For 10.05 independently exercise OS-level isolation. The register lists remaining work per requirement.
