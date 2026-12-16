# Batch 55 — Dependency reproducibility

Added a read-only installed manifest inventory (`node ground-zerro/dependency-evidence.mjs`). It reports lock SHA-256, runtime/platform, direct preflight and all locked node_modules paths, and exits nonzero for missing required packages or mismatches. Optional absent packages are separately classified. It does not verify package bytes, signatures, or runtime compatibility.

Fresh local results: Node 22.16.0, 144/144 G0 tests passed; 213 locked package paths unavailable, evidence exit 1. No fresh installation attempted; Batch 54 offline cache failure remains historical evidence. No acceptance promotion.

On Manjaro, extract into a fresh directory, run `npm ci --no-audit --no-fund`, then `node ground-zerro/dependency-evidence.mjs > dependency-evidence.json` and `npm run g0:test`. Share the evidence JSON after reviewing it. Use `STUDIO_PORT=0 npm run g0:studio` for automatic port allocation. Existing production files and lockfile unchanged.
