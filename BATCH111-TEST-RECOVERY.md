# Batch 111 — Dependency and test recovery

Run `npm ci` on a network-enabled development machine, then `npm run release:targeted` and `npm run --silent release:recovery > test-recovery.json`.
The recovery runner executes seven stages independently, records exit status and TAP totals, and fails closed. It does not install dependencies or run a vulnerability audit. Build and tests may write local outputs; run in a disposable source checkout. Each stage has a five-minute timeout. Full logs are not exported by design; rerun failed stages individually for details.

Verification: 78 targeted tests passed. Offline npm ci failed because zod-to-json-schema 3.25.2 was not cached; online attempt returned npm's Exit handler never called error. The full recovery invocation exceeded the available execution window; no complete report was obtained. No dependency versions or acceptance decisions were changed. Production remains blocked. Run npm audit --audit-level=high separately with network access.
