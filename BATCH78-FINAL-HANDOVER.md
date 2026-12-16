# Batch 78 — Final Alpha handover

Version: v5.29.0-alpha.1. Baseline: Batch 77. This closes the planned batch sequence, not formal product acceptance.

## Fresh evidence
Node 22.16.0: G0 tests 156 passed, zero failed, 2041.076558 ms. Acceptance inventory exit 0; stable release exit 1 (first outstanding 02.02); dependency inspection exit 1. Raw evidence is in ground-zerro/verification/g078-*. No fresh dependency installation or live browser/HTTP/Obsidian verification was performed.

## Release decision
Alpha handover only. Historical register: 90 accepted, 41 open, 131 total. No acceptance promotions. Full framework checks, local Manjaro evidence, live integration and independent security assessment remain pending. Project titles are visible in reports; generated snapshots can contain checkpoint notes. No production changes or permission expansion.

## Local handover
Extract into a new directory, enter the project root, run `npm ci --no-audit --no-fund`, then `bash examples/collect-manjaro-evidence.sh`. Review the summary and logs. A blocked stable gate is expected until outstanding requirements are accepted. To inspect the Alpha separately after installation, run `STUDIO_PORT=0 npm run g0:studio` and open the printed URL. Use only disposable test data until local verification is complete. Keep tokens and private journal contents out of shared logs. Existing registry paths should only be configured deliberately. Keep Batch 77 as rollback baseline.

No further numbered batch is scheduled without new evidence or a new requested feature.
