# Batch 73 — Manjaro Environment Evidence

Baseline Batch 72; retain v5.29.0-alpha.1. Added examples/collect-manjaro-evidence.sh, a local evidence collector that does not install dependencies or launch Studio. It creates a unique private temporary evidence directory, records environment and lockfile hashes, runs independent checks and skips full framework checks when dependency inspection fails. It exits nonzero for any blocked or failed gate. Framework build/test commands may create local artifacts; run in an isolated checkout. Share only summary.tsv after review.

Fresh collector run on Linux, Node 22.16.0 (not verified Manjaro): dependencies exit 1; G0 tests 153 passed, zero failed (1827.162068 ms); acceptance inventory exit 0; stable gate exit 1; test/lint/typecheck/build blocked; lockfile unchanged. Bash syntax check passed. Actual Manjaro evidence not supplied. No fresh installation, production changes, permission changes, artwork changes or formal acceptance promotions. Batch 72 remains rollback baseline.

On Manjaro in an isolated checkout: npm ci --no-audit --no-fund, then bash examples/collect-manjaro-evidence.sh. Review summary.tsv in the printed directory. Studio remains separate: STUDIO_PORT=0 npm run g0:studio.
