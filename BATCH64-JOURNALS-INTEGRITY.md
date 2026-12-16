# Batch 64 — Journals Data Integrity

Baseline: Batch 63. Node v22.16.0.

Two isolated lifecycle regression tests extend existing coverage: conflicting journal entries preserve committed registry bytes, existing snapshot bytes and source text; revised projects preserve historical snapshot bytes and original revision text, while stale checkpoint notes are excluded from the new snapshot and progress is withheld from Studio. No production changes.

Verification: dedicated lifecycle suite 4/4; G0 suite 150/150. Logs in ground-zerro/verification/g064-lifecycle.log and g064-tests.log.

Limitations: fixture-based evidence only; no live Obsidian, HTTP, browser, full-framework or power-loss verification. Historical snapshots intentionally retain checkpoint notes. No acceptance promotion. Keep STUDIO_PORT=0. Batch 63 is the rollback baseline.
