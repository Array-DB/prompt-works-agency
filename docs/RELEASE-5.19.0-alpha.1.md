# Prompt Works Agency 5.19.0-alpha.1

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

[Acceptance decisions](ACCEPTANCE-5.19.md) supersede earlier pending totals. Six locally scoped requirements passed. Production certification is withheld. The baseline ZIP SHA-256 was 832d7077feff8d8ec6b7c25eee3c2fa5219b4d60fb541239ffa0cc06be84d7fe.

![Agency research](../assets/agency-research.webp)

## Installation and user guide

Use Node 24, npm 11, Git and GNU sed on Linux. Extract the directory and run these commands inside it.

```sh
npm ci
npm test
npm run studio -- --offline --research --documents
```

Open http://127.0.0.1:8765 and enter the newly printed session token. Connect, add a source and document, then search a term. Each result identifies its source, document UUID and character offset. Delete removes the entire document after confirmation. Submit an objective, refresh and select View. Offline mode uses a fixture answer. Document search runs locally and does not inject hits into queued tasks. The trusted host can explicitly call Ground Zerro runWithKnowledge for retrieval before inference. Omit --documents to keep the overview count-only. Ctrl+C shuts down the example. For CLI options run npm start -- --help.

## SDK and REST

The local server uses one trusted bearer, HTTP on IPv4 loopback, JSON and a 65536-byte body limit. GET /overview contains shallow report summaries. GET /tasks lists jobs. POST /tasks accepts agent and objective. GET or DELETE /tasks/{uuid} reads or cancels a job. With explicit knowledgeAccess true in createResearchStudio, POST /documents accepts source and content, POST /documents/search accepts query (256 characters and 12 words maximum) and DELETE /documents/{uuid} deletes a document. Disabled routes return 404 after authentication. Search considers the latest 100 documents with up to five chunks. Client timeouts do not cancel committed writes. Check state before resubmitting.

Run the following as a .mjs file inside the project with STUDIO_TOKEN supplied privately in the process environment.

```js
import {createAgencyClient} from '@prompt-works/agency/integration';
const api=createAgencyClient({baseUrl:'http://127.0.0.1:8765',token:process.env.STUDIO_TOKEN});
const {id}=await api.ingest('manual','quartz');
try { console.log(await api.search('quartz')); }
finally { await api.removeDocument(id); }
```

## Developer guide and changes

Native ESM needs no transpilation. npm run build checks exports, distribution paths and release versions. npm run typecheck compiles the strict integration consumer. npm run lint checks selected correctness rules. npm run smoke-test checks the CLI. npm pack --dry-run checks distribution selection. Use npm test for regressions. For browser verification install Python Playwright, supply chromium on PATH and run python scripts/browser-check.py with port 8765 free. The script starts a fresh offline instance in temporary storage.

Foundation services.developer.gitStatus(root) reads a trusted local Git worktree with bounded output. Atomic text edits use exclusive temporary files and preserve existing permission bits. Undo refuses changed targets. GNU sed sandbox mode is required for previews. Platforms without it fail closed. Project instruction aliases no longer follow symlinks. The Claude connection alias can now normalize its argument. Supplied graphics appear in README, Studio and this guide.

## Migration and rollback

Stop all writers. Back up agency-data, existing memory directories and private user configuration with restricted permissions. Open a copy first and compare identity, memory and document counts before using the original. No memory schema conversion is introduced. Existing terminal durable job objectives are cleared on opening the queue. This is irreversible without a backup. Interrupted inputs remain available. Host queue.retry(id,{confirm:true}) creates one linked child and transitions the original to retried in one SQLite transaction. Existing retries predating migration cannot prove side-effect safety. Reconcile external effects before confirming. Results and snapshots may still contain private text.

Ground Zerro creates definitions.db for protocol and skill versions. Capability permissions must be registered by the host after restart. Legacy in-memory definitions require explicit registration. Roll back with the original package and matching pre-upgrade backup while stopped. Never replay a restored queue automatically. Migration testing covers synthetic queue rows and restart fixtures, not a production database fleet.

## Threat assessment

| Threat | Control exercised | Residual risk |
|---|---|---|
| Untrusted instructions or documents | Regular-file checks, text rendering, explicit capability lookup | Prompt injection, parent symlinks and filesystem races remain possible |
| Local API misuse | Bearer rejection, same-origin page policy, disabled document routes by default | A bearer grants full enabled operations. No tenant isolation or TLS |
| Interrupted work | Atomic retry claim and restart denial test | Provider side effects can occur before acknowledgment. Workflow checkpoints remain diagnostic |
| Data disclosure | Terminal cleanup, restrictive new undo files, bounded trace metadata | Plaintext documents, results, definitions, snapshots and backups. No secure erasure |
| Untrusted tools | Profile checks, restricted sed previews and approved host operations | No verified OS sandbox. Use trusted local repositories only |
| Resource exhaustion | Request bounds and queue limits | Cooperative cancellation, unbounded report directory scan and finite queue history capacity |

No external security review or live provider billing reconciliation. No claim of tamper resistance. Do not expose Studio through a public proxy.

## Validation and dependency report

Linux x64, Node 24.24.0, npm 11.21.3. Baseline npm ci --fetch-retries=0 --no-audit installed 44 packages and npm test passed 282. Commander 12.1.0 and yoga-layout 3.2.1 were available as locked. No production dependency substitution. Development dependencies added for ESLint 10.17.0, TypeScript 5.9.3, typescript-language-server 4.3.4 and vscode-jsonrpc 8.2.1. Use Node 24 for development because ESLint has a narrower engine range than the runtime. Only Linux Node 24 was validated.

See checks/ for command logs. Full suite passed 288 with zero skipped. Includes actual TypeScript language server over stdio, Git worktrees, loopback HTTP, SQLite restarts and deterministic model fixtures. Chromium 158 used an external test executable supplied through PATH. Browser checks cover two widths and a single offline session. npm audit returned zero known vulnerabilities at test time. Dry-run metadata is a pre-archive snapshot.

Initial direct lifecycle run failed with ENOENT on missing /tmp. Re-run with TMPDIR set to a writable temporary directory passed 7/7. Initial lint reported a constant assignment in src/ui/App.js, fixed and rechecked. System Chromium wrapper lacked its executable. A separately installed Chromium binary ran the browser suite. No live OAuth, provider, editor host, GNOME, systemd or external MCP certification. Historical logs and older release notes describe prior environments only.

## Continuation

First open requirement 01.01. Follow src/agency/runtime.js, foundation.js, src/engine/turn.js and src/agency/commands.js. Run node --test test/runtime.test.js test/framework-integration.test.js test/research-studio.test.js and compare cancellation and tool-denial behavior across the legacy CLI and governed gateway. Add parity tests for shared lifecycle checks before redirecting legacy paths. For 07.09, interrupt a workflow after dispatch and before acknowledgment in an isolated fixture. Persist a stage claim, require reconciliation and fresh approval before any retry. Current snapshots cannot authorize recovery. See the register for every other gap.
