# Batch 48 — Full-Framework Verification

Baseline: Batch 47. Node.js v22.16.0, Linux.

## Observed results

- `npm ci --offline --no-audit --no-fund`: exit 1, ENOTCACHED for zod-to-json-schema 3.25.2.
- `node ground-zerro/verify-install.mjs`: exit 1.
- G0 regression: 134 passed, zero failed, 2760.979325 ms.
- Full tests, lint, typecheck and build: blocked by direct dependency preflight.
- Stable release check: failed; historical acceptance not promoted.
- Lockfile unchanged during verification.

Evidence: `ground-zerro/verification/g048-ci.log` and `g048-verify.log`.

## Reproduce on a connected development machine

Run `npm ci --no-audit --no-fund` from the extracted project root. If successful, run `node ground-zerro/verify-install.mjs`. A nonzero exit is expected until all gates pass, including stable acceptance. Preserve the output for review. Do not treat blocked checks as passed.

## Scope and limitations

No production code, UI, dependencies or acceptance decisions changed. Offline installation was attempted; online installation, full-framework execution, browser and live Obsidian verification were not performed. This is a blocked verification checkpoint, not a release certification.
