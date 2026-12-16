# Batch 1 — partial implementation

Acceptance remains 90/131. No requirement was promoted.

05.03: HTTP response reading now limits decoded bytes before buffering, including JSON and binary responses. Non-HTTP URLs and embedded URL credentials are rejected. Local regression tests passed (2/2). Network destination policy, redirect policy and OS containment remain open. The `bytes` field now reports retained decoded bytes rather than the total size of a truncated response.

Validation: Node 22.16.0; offline npm ci failed because dependencies were not cached. Full npm test attempted with incomplete dependencies: 59 passed, 76 failed (135 reported test entries, not comparable to the original 409). Acceptance inventory check passed (90 accepted, 41 open). Full release validation remains outstanding.

Other 14 selected requirements were not changed. This is a partial checkpoint, not a release or completed batch.

## Checkpoint 2
05.05 / 10.04: atomic edit reads now open without following final-component symlinks, verify opened file identity, and reject non-text writes before mutation. Sed dry-run explicitly rejects spawn errors. This is not protection against arbitrary concurrent directory replacement or shell writes.
10.06: governance rejects sparse arrays and empty tool identifiers at construction and authorization.
Validation: `node --test test/batch1-edit-policy.test.js test/batch1-http.test.js test/edit-recovery.test.js` passed 8/8 on Node 22.16.0. Inventory remains 90 accepted, 41 open. Full dependency-backed suite not rerun; dependencies remain incomplete. No formal acceptance promotion.

## Checkpoint 3
10.09: reject non-regular or hard-linked audit writer lock files before SQLite opens them. This is not race-proof against hostile directory mutation.
12.05: reject malformed or oversized scalar trace metadata; refresh persistent collector's retained snapshot after each successful write, including other cooperating writers' events. Idle collectors do not automatically refresh; all-service event coverage remains open.
Validation: `node --test test/batch1-observability.test.js test/batch1-edit-policy.test.js test/batch1-http.test.js test/edit-recovery.test.js` passed 11/11 on Node 22.16.0. `npm run acceptance` passed inventory check (90 accepted, 41 open). Full dependency-backed suite not rerun. No formal acceptance promotion.

## Checkpoint 4
10.02: OAuth writer lock must be a regular, single-link file with private permissions and current ownership on POSIX. SQLite still reopens the path; hostile directory races are not resolved.
10.07: ProjectReader rejects hard-linked files, including through ScopedWorkspace. Legitimate hard-linked files are now also denied; parent-directory races remain open.
10.08: SecretBroker.delete(name) removes the secret and its grants. Recreating the name requires a new grant. Previously disclosed values cannot be recalled; this is not secure memory erasure.
Validation: `node --test test/batch1-*.test.js test/edit-recovery.test.js` passed 14/14 on Node 22.16.0. Acceptance inventory passed (90 accepted, 41 open). Full dependency-backed suite remains unverified. Command confirmations were not modified. No formal acceptance promotion.

## Checkpoint 5
05.01: temporary shell output artifacts now use unique private directories and exclusive private files. Output remains bounded; cleanup remains caller responsibility. No OS isolation.
05.09: custom plugin validation requires literal true with or without a schema; trusted host plugins remain unsandboxed.
11.06: integration Runtime.run options now declare the correlationId actually passed by TaskQueue. Whole runtime typings remain open.
Validation: 16/16 targeted tests passed; npm run typecheck and npm run acceptance passed on Node 22.16.0. Full dependency-backed suite not rerun. No acceptance promotion.

## Checkpoint 6
10.03: fail closed on missing, failed, malformed or cancelled command confirmation; reject invalid execution modes before edit dispatch. Helper tested; full turn integration not rerun.
10.05: isolation gateway rejects malformed and pre-cancelled requests; no OS sandbox supplied or certified.
10.10: knowledge-assisted runs explicitly tool-free, including non-strict citation mode. This deliberately removes tool-enabled knowledge runs; syntax checked, integration tests not rerun. Not a complete prompt injection defense.
Validation: 18/18 targeted tests passed; typecheck and acceptance inventory passed (90 accepted, 41 open). All 15 selected areas modified, none formally promoted. Full dependency-backed suite remains unverified.
