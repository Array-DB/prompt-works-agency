# Batch 27 — Reliability and security hardening

- Shared bounded regular-file reader checks ancestor directories, rejects symlinks, handles short reads and checks size/mtime after reading.
- Scheduler validates persisted task IDs, dependencies, attempt budgets, states, inputs and orientation weights on load and save; null dispatch results become interrupted.
- Experience journal reads are bounded to 16 MiB; empty files and inconsistent execution/outcome records are rejected even when the checksum is recomputed.
- Studio operational reports use the shared reader and check directory paths before listing.
- Three regression tests added; see ground-zerro/verification/g027-tests.log.

Trusted local storage only: path checks are not race-proof against concurrent directory replacement, hard links or hostile host users. Directory creation precedes checks in existing engines. Checksums are not signatures. No fsync, stale-lock recovery, production authorization audit, performance benchmark, full framework regression or browser test was performed. Existing symlink-based storage paths may now be rejected. Formal acceptance unchanged.
