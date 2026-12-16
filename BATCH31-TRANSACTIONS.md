# Batch 31 — Transaction journal foundation

A standalone trusted-host journal records unique operation IDs and explicit prepared, running, uncertain and committed states. Reopening converts running to uncertain; uncertain and committed IDs cannot be started again. Writes use exclusive temporary files, file sync and atomic rename. The journal is bounded and single-writer.

This is not a cross-subsystem transaction implementation. Scheduler and governance are unchanged; their existing retry semantics remain. No automatic reconciliation, directory fsync, stale-lock recovery, authenticated recovery or exactly-once guarantee. The caller must record transitions correctly. No new formal acceptance decisions.

Run `node --test ground-zerro/transaction-journal.test.mjs` or `npm run g0:test`.
