# Batch 32 — Credential lifecycle foundation

Optional principal fields: `expiresAt` (positive safe integer Unix epoch milliseconds), `revoked` (boolean). Existing configurations remain compatible. The trusted host may call `await governance.revoke(id)` to disable a principal in the current instance; the change is applied before audit writing. Authorization rechecks expiry and revocation after the asynchronous audit. No new role permissions are granted.

Revocation is in-memory only; the host must persist revoked configuration separately before restart. No cancellation of already authorized work, authenticated administrative endpoint, credential rotation, rate limiting, tamper-evident audit or process isolation is provided. Audit failure during revocation leaves the principal revoked. An allowed audit entry may precede a denial caused by concurrent revocation or expiry. Raw subsystem APIs remain trusted-host only. No formal acceptance changes.

Verification: `npm run g0:test` — 69 passed, 0 failed. Full framework regression not run; dependency recovery remains outstanding.
