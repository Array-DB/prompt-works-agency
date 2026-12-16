# Batch 46 — Journals lifecycle verification

Two integration tests exercise a temporary benign notebook project through journal parsing, registry intake, continuity registration and checkpoint, Obsidian snapshot publication, reopening storage and Studio report generation. A second test verifies source revision changes invalidate old continuity in both reports and snapshots.

Node 22.16.0: npm run g0:test — 134 passed, 0 failed. See ground-zerro/verification/g046-tests.log.

No production code, UI, dependencies or authorization changes. Tests call the report function directly, not HTTP or a browser. Live Obsidian, full framework, power-loss recovery and release acceptance remain unverified. Header remains Batch 45.
