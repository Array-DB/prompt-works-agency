# PROMPTWORKS AGI-G0 — GROUND ZERRO
Batch 4 — initial experimental application on Agency 5.29.0-alpha.1.

Node 22.5+. From repository root:

```sh
npm run g0:test
npm run g0:experiment
npm ci
npm run g0:studio
```
Open the printed local URL and enter the printed session token. Refresh after running an experiment. Studio uses the existing persistent research composition with a mock provider by default. For configured real providers use the original research launcher without --offline. No autonomous source editing or automatic promotion is implemented.

The fixed text equivalence experiment contrasts literal and accent-folded matching, then evaluates a context-sensitive combination on separate illustrative fixtures. Reports retain lineage, scores, elapsed time and zero provider usage. The candidate is never approved automatically. Reports live in ground-zerro-data/experiments relative to the repository root. Keep this directory trusted. Existing Agency memory and knowledge remain in agency-data. The new report store is not integrated into Agency learning or capability registration yet. The cube is a visual layout, not an executable graph. Original design references are in design/. Gear numbering semantics remain unspecified.

Validation: isolated Node test passed; Studio JavaScript syntax checked. Full integration and regression tests blocked by unavailable npm dependencies in the build environment. Original feature acceptance register is unchanged. No claim of AGI or independent talent discovery.

## Batch 5 — Persistent Rotor runtime

Run `npm run g0:runtime -- 3 1000` for three experimental rotations with a one-second interval. Limits: 1–100 cycles per invocation, 100–60000 ms interval. Ctrl+C requests graceful stop between experiments or during waiting. The runtime persists atomic JSON snapshots and a lifetime counter in ground-zerro-data/runtime.json. Studio overview displays this checkpoint on refresh. No provider calls or automatic promotion. Each rotation repeats the fixed Batch 4 experiment; it does not learn new skills. The runtime is a separate CLI process, not the Agency scheduler. After a hard crash, verify no writer is running before manually removing runtime.lock; a report written just before a crash may not be reflected in the counter. No automatic crash recovery or daily budget enforcement. Keep data directory trusted. Five isolated tests passed on Node 22.16.0; Studio syntax checked, live integration not tested.

## Batch 6 — executable CONSTRUCT_CUBE
`npm run g0:runtime -- 3 100` executes the existing experiment and then the nine-cell Cube adapter per rotation. `ground-zerro-data/cube.json` contains the latest Cube report; Studio reads it through the existing authenticated overview. `npm run g0:test` validates the isolated runtime and Cube.

`executeCube` accepts an objective, JSON inputs for tools/agents/pipelines, and trusted host-defined process and validate functions per lane. All inputs are captured first, then processors run sequentially, then validators run. Only literal true accepts an output. Cancellation is cooperative; handlers are not sandboxed and must be trusted. Reports are snapshots, not transactions; no rollback of handler side effects is provided. The current adapter processes deterministic Rotor evidence, not live model calls or independently generated tools. No automatic promotion. Latest Cube report and runtime checkpoint are separate files, not a transactional pair. Do not pass secrets into recorded inputs. Full framework and live Studio tests remain outstanding.

## Batch 7 — Neural Capability Matrix
`executeMatrix` accepts trusted node handlers, typed edges and bounded turns (1–20). Immediate edges execute in topological order; feedback edges deliver previous-turn values. Inheritance and opposition are relationship labels, not automatic permission transfer or talent synthesis. The Rotor adapter records the existing Cube and evaluation as two graph nodes. Reports are available in `ground-zerro-data/matrix.json` and the authenticated Studio overview. No automatic promotion. Handlers are cooperative, not sandboxed. Separate Effecto Motor coordination and recursive graph composition remain future work.

## Batch 8 — Effecto Motor
Run `npm run g0:motor -- 2` for two sequential deterministic Rotor experiments. Reports in `ground-zerro-data/motor/` retain predecessor lineage and measured gain. No automatic promotion. Repeated fixtures are not independent validation. The motor is a separate CLI, not yet integrated with Studio or the runtime scheduler.

## Batch 9 — Adaptive orientation and inheritance
`npm run g0:motor -- 2` now writes `ground-zerro-data/inheritance.json`.
The registry stores parent IDs, inherited skills, candidate versions and deduplicated fixed-fixture evidence. `scoreOrientation` and `selectCapability` accept normalized caller-supplied precision/recall metrics and objective weights. They do not execute or authorize tools. The existing fixtures report accuracy, not precision/recall, so ranking is not wired to live measurements. The registry uses an exclusive writer lock and atomic rename; stale locks require manual recovery after confirming no writer is active. No Studio changes or framework-wide acceptance claims are made.

## Batch 10 — Governed Developer Toolkit

Run `npm run g0:developer` from the project root for a read-only JSON source inventory and original FEATURE-MATRIX classification audit. Redirect output to a file outside the source tree if desired. The baseline is historical, not the current acceptance register.

`developer-toolkit.mjs` exports `inspectSource(root)`, `auditMatrix(markdown)`, `proposeChange(snapshot, {objective,path,replacement})`, and `verifyProposal(proposal,snapshot)`. Proposals contain full replacement text and hashes; verification detects changed source or altered proposal content, not reviewer identity. No function applies changes or grants authorization. Use a fresh snapshot for verification. The scanner assumes a trusted, stable local workspace; it is not a security sandbox. No model calls, generated tests, or automatic patch application are included. Run `npm run g0:test` for isolated tests.

## Batch 11
Agency Studio now exposes read-only Motor, inheritance and historical developer audit summaries through the existing authenticated overview. Run `npm run g0:motor -- 2` then refresh Studio. No new execution or approval endpoints. Browser integration not verified.

## Batch 12

Run `npm run g0:acceptance` to reconcile the original baseline and formal register without modifying decisions. See [BATCH12-ACCEPTANCE.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/ground-zerro/BATCH12-ACCEPTANCE.md) for the open backlog.

## Batch 13 — Talent discovery foundation

Run `npm run g0:discovery` for a synthetic held-out demonstration, or import `discoverTalent` from `talent-discovery.mjs` with two trusted synchronous boolean classifiers and labeled development/validation arrays. Cases contain `a`, `b`, `context` (strict or loose), and `expected` (boolean). Four predefined composition rules compete on development accuracy; the selected rule is evaluated on validation against both parents. The default minimum absolute accuracy gain is 0.05. Precision, recall and confusion counts are reported. Normalized unordered pair/context overlap is rejected. This is not a sandbox or proof of independent provenance; classifiers must be trusted and deterministic. No registry promotion or Studio integration occurs. The fingerprint identifies validation inputs, not labels or classifier code. Existing acceptance decisions are unchanged.

## Batch 14 — Recursive capability composition

`createCompositionGraph({roots,maxDepth,maxNodes})` in `recursive-composition.mjs` creates an in-memory graph of trusted synchronous boolean classifiers. `experiment({parents,development,validation,minGain})` uses the Batch 13 discovery engine; successful candidates require `review(id,{reviewer,reason})` before reuse as parents. `list()` returns detached metadata snapshots. Previously used cases are rejected across experiments in the same graph. Rejected experiments consume their cases too. Defaults: depth 4, 128 nodes. Review is a local caller assertion, not authenticated approval. No persistence, external evidence certification, or permission inheritance. Run `npm run g0:test` for verification.

### Batch 15 — Adaptive matrix routing
`adaptiveMatrix({graph, weights, input, minCases, signal})` uses the existing matrix executor and a reviewed recursive composition graph. It ranks eligible nodes on one shared historical validation cohort (the lexically first eligible reviewed composition and its two parents), then executes the selected classifier. Weights must sum to one. No eligible cohort means rejection. This is local routing, not autonomous learning or authenticated approval. Run `node --test ground-zerro/adaptive.test.mjs`. No changes to formal acceptance.

## Batch 16 — Persistent experience

`openExperience({directory, roots, maxDepth, maxNodes})` wraps the recursive graph and adaptive matrix in a single-writer local journal. Roots must supply stable `id`, `version`, and trusted deterministic `predict` functions. Use `experiment`, `review`, `execute`, `outcome`, `list`, `history`, `summarize`, and always `await close()` in a finally block. Experiments and reviews replay on reopen, including rejected experiments and used-case tracking. Outcome labels are caller-attested, not independently verified; summaries do not change routing weights or grant approval. Run `node --test ground-zerro/experience.test.mjs` for runnable examples.

Limits: 1000 events, 16 MiB journal, one writer, replay on each mutation. Raw experimental examples are stored locally; avoid sensitive data. Atomic rename is not power-loss durability; stale locks require manual recovery after confirming no writer is active. Checksums are not signatures. Root function fingerprints cannot capture closure state or dependencies. No Studio integration or automatic learning/promotion.

### Batch 17 — Governed workforce
`runWorkforce({agents,tasks,maxExecutions,signal})` in `workforce.mjs` delegates sequentially to trusted experience sessions. Agents declare unique IDs, distinct sessions, precision/recall metrics, allowed contexts and integer capacities. Tasks declare unique IDs, input and objective weights. The queue is validated before execution; failed attempts consume budget; cancellation is cooperative. Agent metrics are caller-supplied, not independently verified. Individual successful executions persist through the experience session; the workforce report itself is in memory. No retries, arbitrary tools, permission grants, authenticated identities or automatic promotion. Run `node --test ground-zerro/workforce.test.mjs` or `npm run g0:test`.

### Batch 18 — Integrated Developer Workflows
`developerWorkflow({root,changes,agents,signal})` creates pending-review proposals from caller-supplied replacements, delegates strict base-hash comparisons through the workforce, and checks source snapshots again. No source writes or approval are performed. Agent agreement is not semantic review; trusted sessions can have side effects. Snapshot checks are not filesystem locks. Maximum 32 unique existing paths per run. Run `node --test ground-zerro/developer-workflow.test.mjs`.

## Batch 19 — Studio matrix draft editor
Inspect recorded nodes, add/remove typed pathways, validate immediate acyclicity, reset and export local JSON drafts. Refresh or token changes discard drafts. No server writes, execution or approval. Browser interaction not verified.

## Batch 20
See [verification report](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH20-VERIFICATION.md). Stable release remains blocked.

## Batch 21 — regression triage
Run `node ground-zerro/regression-triage.mjs` for read-only dependency preflight and historical failure inventory. See [BATCH21-TRIAGE.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH21-TRIAGE.md). Dependency recovery remains blocked; no acceptance promotion.

## Batch 22 — Cross-subsystem integration

`integrate({directory,agents,tasks,rotors,maxExecutions,signal})` in `integration.mjs` opens existing versioned experience journals under `directory/agents/<id>`, requires reviewed evidence for each agent, runs the Effecto Motor, delegates tasks through the workforce and writes a uniquely named report under `directory/integration`. Sessions are closed on success or failure. Rotor candidates are not imported or promoted into agent graphs. Agent metrics remain caller supplied; reviews are not authenticated. Sequential execution, cooperative cancellation and nontransactional persistence remain limitations. Use `node --test ground-zerro/integration.test.mjs` for a complete temporary-directory example. Fixed graph initialization lock leak in experience.mjs. Full framework dependency recovery remains outstanding; no acceptance changes.

## Batch 23 — Governance
`createGovernance({directory, principals})` provides trusted-host wrappers for integration execution and capability review. Principals have unique IDs, roles (`operator` or `reviewer`) and SHA-256 token hashes. Provision random 32-byte tokens externally; never commit plaintext credentials. `run(credentials, options)` fixes the execution directory beneath the configured governance directory; `review(credentials, session, id, reason)` binds reviewer identity to the authenticated principal. Audit decisions precede dispatch and completion records follow it. Raw engines remain callable by trusted code; this is not a network authentication service or sandbox. Audit files are not tamper-proof; a completion audit failure cannot roll back prior effects. No automatic promotion or acceptance changes. Run `npm run g0:test`.

## Batch 24
Persistent single-writer scheduler: see [../BATCH24-SCHEDULER.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH24-SCHEDULER.md).

## Batch 25
Evidence-derived workforce ranking is opt-in via `metricSource: "history"`. See [Batch 25 evaluation](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH25-EVALUATION.md).

Batch 26: read-only operational summaries in authenticated Studio overview. Default scheduler path ground-zerro-data/scheduler; governance path ground-zerro-data/governance. No dispatch controls. Journal evaluation is descriptive, not independently verified.

## Batch 27

See [hardening notes](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH27-HARDENING.md). Bounded storage reads, queue validation and journal evidence consistency checks; no new dependencies.

## Batch 28
Release-readiness evidence and reproduction instructions: [../BATCH28-RELEASE.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH28-RELEASE.md). Stable release remains blocked.

## Batch 29
See [../BATCH29-INSTALL.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH29-INSTALL.md) and run `node ground-zerro/verify-install.mjs` for gated verification.

## Batch 30
Real authenticated lifecycle regression: see [../BATCH30-AUTHENTICATED-INTEGRATION.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH30-AUTHENTICATED-INTEGRATION.md).

Batch 31: standalone transaction journal foundation; see [../BATCH31-TRANSACTIONS.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH31-TRANSACTIONS.md).

Batch 31.1: scheduler journal integration and explicit uncertain retry acknowledgment; see [BATCH31.1-RECOVERY.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH31.1-RECOVERY.md).

## Batch 32
Optional credential expiration and trusted-host in-memory revocation. See [../BATCH32-GOVERNANCE.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH32-GOVERNANCE.md) for limitations.

## Batch 33
See [evidence provenance foundation](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH33-EVIDENCE.md). Optional offline evidence commitments and comparative evaluation; independence remains unverified.

## Batch 34
Reference-led Agency Studio dashboard and read-only transaction inspection. See [BATCH34-STUDIO.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/BATCH34-STUDIO.md).
