# Batch 71 — Journals protection verification

Baseline: Batch 70. Version unchanged: v5.29.0-alpha.1.

Added one isolated regression test in ground-zerro/journals-report.test.mjs. Mutating a returned report's authorization flags and revision history does not change committed registry bytes or subsequent reports. Full suite: 153 passed, zero failed (1848.037218 ms). Dedicated report suite: 4 passed, zero failed (98.236292 ms). See ground-zerro/verification/g071-tests.log and g071-report.log.

No production files or dependencies changed. This tests returned-object isolation, not HTTP authentication, filesystem confinement or live browser behavior. Titles remain visible in reports; historical snapshots may contain checkpoint notes. No acceptance promotion. Live Manjaro, full framework and browser verification remain outstanding. Batch 70 is rollback baseline.
