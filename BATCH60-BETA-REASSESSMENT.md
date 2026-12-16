# Batch 60 — Beta release reassessment

Decision: NO-GO; retain v5.29.0-alpha.1 under the proposed conservative Batch 54 policy.

| Gate | Result | Evidence |
|---|---|---|
| G0 regression | Pass | g060-tests.log: 147 passed, 0 failed, 2543.636717 ms, Node 22.16.0 |
| Formal acceptance | Open | g060-release.log: exit 1, 90 accepted, 41 open, first 02.02 |
| Dependency reproducibility | Blocked | g060-dependencies.json: exit 1, 213 unavailable paths |
| Full framework | Incomplete | Batch 56 historical: 236/312 passed; lint unavailable, global typecheck provisional, build failed |
| Authenticated Studio/browser | Pending | Batch 57 disconnected smoke checks prepared; startup failed missing yaml |
| Journals | Partial | Batch 58 section-level review, not exhaustive acceptance |
| Persistence | Partial | Batch 59 fixture recovery and lock tests, actual crash/power loss unverified |
| Security/governance | Partial | Batch 59 defensive tests; independent review outstanding |

Fresh evidence is in ground-zerro/verification/g060-*. No fresh npm installation, full framework rerun, browser run or independent security review. No production changes, new tests, dependency changes or acceptance promotions. No claim of production readiness. Next priority: collect clean Manjaro installation and complete framework evidence using the existing verification scripts; then resolve demonstrated failures and review authenticated UI and recovery boundaries. Use STUDIO_PORT=0 and the actual printed URL; never share session tokens. Keep real project data separate from verification fixtures.
