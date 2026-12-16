# Batch 65 — Controlled Recovery Verification

Baseline: Batch 64. Node.js 22.16.0, Linux.

Two isolated child-process tests commit a project or continuity record, signal readiness, and are terminated with SIGKILL. The parent verifies unchanged committed bytes, unchanged lock bytes, rejection of reopening while locked, and successful reopening after removing only the confirmed-dead fixture child's lock.

Dedicated suite: 2 passed, 0 failed (237.282391 ms). G0 suite: 152 passed, 0 failed (1646.292207 ms). See verification/g065 logs under ground-zerro.

Run `node --test ground-zerro/process-recovery.test.mjs` or `npm run g0:test`.

Limitations: interruption occurs after commit, not during a write. No power-loss, checkpoint-specific, cross-registry transaction, snapshot recovery, live HTTP/browser or dependency installation verification. No automatic stale-lock removal is implemented. No production changes or acceptance promotions. Beta remains blocked. Use STUDIO_PORT=0 for local Studio.
