# Prompt Works Agency 5.15.0-alpha.1

Development increment, not stable certification. Copyright and PromptWorks Dual License v1.0 unchanged.

## Installation
Extract, enter Prompt-Works-Agency, use Node.js >=22.5, run `npm ci`, `npm test`, then `npm run studio -- --offline --research`. Clean dependency installation not verified. Targeted tests: `node --test test/developer-workflows.test.js test/research-studio.test.js`.

## Changes
Optional workflow checkpoint store; final report and checkpoint stores wired into Ground Zerro through Foundation. Unexpected gateway exceptions produce failed reports without automatic retry. Existing stage validation, approval and budget rules retained.

## Evidence
Node 22.16.0: 8/8 targeted; 273/276 full regression, three existing CLI failures due to missing commander. See accompanying logs. No new failures. All 131 formal acceptance requirements remain pending.

## Limitations
No automatic recovery, durable scheduler, checkpoint retention, encryption, or multi-tenant isolation. Snapshots can contain sensitive model output. Checkpoints do not capture every approval/skip decision and cannot safely establish whether interrupted calls executed. Unexpected exceptions are recorded without error details. Prior security and Protocols limitations remain. No live provider or browser validation. See RELEASE-ACCEPTANCE.md and mandatory specifications.
