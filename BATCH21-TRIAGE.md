# Batch 21 — dependency recovery and regression triage

Node 22.16.0 / npm 10.9.2. Offline npm ci failed ENOTCACHED for zod-to-json-schema 3.25.2; online attempt timed out after 12 seconds. No dependency versions or existing implementation changed. Partial node_modules excluded from archive.

Run `node ground-zerro/regression-triage.mjs` for direct dependency version preflight and historical TAP failure inventory. Exit 1 indicates preflight not ready. This is not a transitive integrity check. Historical Batch 20: 215 tests, 139 passed, 76 failed; missing package mentions are not unique failures. Full suite not rerun without complete installation.

Recovery on a network-enabled host: run `npm ci`, then the preflight, `npm run g0:test`, `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run acceptance`, and `npm run release:check`. Investigate remaining failures using fresh logs; do not promote acceptance without evidence. Historical acceptance remains 90/131. Stable release blocked.
