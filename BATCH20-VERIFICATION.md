# Batch 20 — Verification and acceptance

Node.js v22.16.0. Batch 19 source preserved; this checkpoint adds evidence only.

| Check | Result |
|---|---|
| Ground Zerro suite | 47 passed, 0 failed |
| Offline dependency installation | Failed: ENOTCACHED |
| Online dependency installation | Timed out; no successful installation established |
| Full node test run with incomplete dependencies | 139 passed, 76 failed, 215 total |
| Studio server/client syntax | Passed |
| Acceptance inventory integrity | Passed |
| Stable release gate | Blocked: 41 open requirements, first 02.02 |
| Browser and authenticated integration | Not run |
| Security review | Not completed |

Full test results are diagnostic, not a clean dependency-installed regression. Missing packages including yaml were observed; other failures have not been independently triaged. No formal acceptance decisions changed: 90 accepted, 41 open. No production or AGI readiness claim.

## Reproduction
Run `npm ci` in an environment with registry access, then `npm test`, `npm run g0:test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run acceptance`, and `npm run release:check`. Review failures and perform authenticated browser testing before changing acceptance decisions. Logs and reconciliation JSON are under `ground-zerro/verification/`. The online install log may be empty because the attempt timed out.
