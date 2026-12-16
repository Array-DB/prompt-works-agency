# Batch 101 — Acceptance gap tracking

Read-only `npm run release:gaps` lists every outstanding requirement with its recorded evidence and blocker. `npm run release:gaps -- --json` includes source hashes for traceability. The targeted suite now includes acceptance reconciliation and gap reporting tests. No acceptance decision has been promoted. No runtime, authorization or UI behavior changed except the batch label.

First blocker 02.02 (also 07.02): Agent Clean requires live Manjaro verification, dependency review and wider classification. Local clean tests: seven passed, one blocked by missing commander dependency. Do not run destructive cleanup on real user files for acceptance; use isolated fixtures. Live integrations and full production checks remain outstanding.
