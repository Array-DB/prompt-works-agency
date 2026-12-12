# Prompt Works Agency 5.27.0-alpha.1

Development prerelease. [Engineering register](ACCEPTANCE-5.27.md) · [Verification logs](checks-5.27/) · [Earlier installation and migration notes](RELEASE-5.26.0-alpha.1.md)

## Install and start

Extract to a new directory. Use Node 24, npm 11, Git and GNU sed. From Prompt-Works-Agency run

```sh
npm ci
npm test
npm run acceptance
npm run studio -- --offline --research --documents --schedules
```

Open http://127.0.0.1:8765 and enter the printed session token. Keep it private.
Offline mode exercises the local interface without a model credential. Stop
with Ctrl+C. Back up prior state before migration. Keep the prior installation
and its databases together for rollback.

## Journal retention

Run `agency journal scan` and `agency journal list`. Preview with
`agency journal retain --keep 20`. Inspect the journal and count, then repeat
with `--confirm` followed by the returned token. Changing the count or file
invalidates approval. Keep zero archives all matching entries. Only complete
auto-formatted blocks are eligible. Text matching that format is treated as
generated. The private backup contains the entire prior journal, so retention
is not erasure. To restore, stop writers, preserve any newer notes and copy
the backup over journal.md. The session index remains intact. A stale
journal.lock after interruption needs manual inspection before removal.
Use a trusted private home. The lock coordinates Agency writers only.
Scanning skips unreadable or unsafe sessions. Journal and state writes are
separate, so interruption between them can leave duplicate entries.

## Git inspection

On a trusted local repository root, call `await host.services.developer.gitHistory(root,{limit:5})`
or `await host.services.developer.gitDiff(root,{staged:true,path:'README.md'})`.
Omit staged to inspect tracked working changes. Results are untrusted text.
No commits or staging occur. A missing HEAD, time over five seconds or
output above 1 MiB can fail inspection. See test/edit-repository.test.js.

## Cleanup

In CLI chat use `/maintain Order` to scan or `/agent-clean` to reuse the report.
Local moves require the actual Manjaro home. Review covers seven areas. Only
up to three eligible loose documents, images or videos from Home or Downloads
can move to existing standard folders. The review examines at most 200 intake
entries and limits each file to 16 MiB. Check links, referencing projects and
backups yourself. Use the matching apply command immediately and answer the
separate confirmation within ten minutes. Execution off blocks changes.
Reports and receipts contain private names and hashes. For a completed batch
use `agency maintain-order rollback <batchId> --confirm` with its printed ID.
Changed files and collisions are refused. See [security notes](../SECURITY.md)
for interruptions. Music, repository changes, deletion and automatic dependency
verification are outside this batch.

## Host API

Import OrganizationPolicy and createFoundation from src/agency/index.js.
Pass organizationPolicy and registryFile to createFoundation. Rebind the exact
capability versions and handlers after restart. Register protocols, then skills,
then procedures with explicit agent, skill version and step count per stage.
Run `node --test test/procedures.test.js test/studio.test.js` for executable
examples including a separate process publishing a denial. Procedure runs
require confirm, an allowedTools ceiling and bounded steps. Close the host
before closing its policy. Denials are append-only and shared only by hosts
using the same local database. Studio exposes summaries without an execution
endpoint. Start a new server instance after closing one.

## Verification and continuation

390 tests passed with no skips. Build, lint, typecheck, smoke, pack dry run,
two Ink terminal checks and Chromium 158 UI and browser-tool checks passed.
npm audit reported zero known vulnerabilities. Independent security review,
production isolation, live provider behavior and scheduled execution remain
unverified. Do not promote this release.

1. Reproduce the first stable gate with `npm run release:check` (exit 1,
   01.07). Run `node --test test/planner-scope.test.js test/task-graph.test.js test/routed-studio.test.js`.
   Inspect src/agency/task-graph.js. The probe `curl http://127.0.0.1:11434/api/tags`
   failed with connection refused. On a configured model host record the model
   and actual plan for a multi-branch task. Run
   `node scripts/verify-planning.mjs "$OLLAMA_MODEL"` with the exact installed
   model name from the tags endpoint. This check calls only loopback, asks
   for a new plan without supplying the graph, and never executes the plan.
   Inspect parser behavior, malformed-input coverage and the release decision
   manually. The fixture proves structural checks only. The live inventory
   probe returned ECONNREFUSED (see checks-5.27/live-planning.log). Verify assignments, dependencies,
   scope, missing deliverables and joins against the fixture criteria before
   crediting live quality.
2. Run `python scripts/maintenance-check.py` on a disposable Manjaro user session.
   Two direct ExecStart runs and calendar parsing passed here. systemctl --user
   is-system-running returned offline. systemd-analyze --user verify failed to
   set up its working directory. Verify both generated units and observe real
   timer activation and journal output. Exercise approved moves and rollback
   on disposable data only.
3. Recheck sandbox isolation on a namespace-capable host. Prior bubblewrap
   loopback setup was denied NETLINK_ROUTE. Retain fail-closed behavior.
   Follow each remaining register row and rerun the full suite and stable gate.
