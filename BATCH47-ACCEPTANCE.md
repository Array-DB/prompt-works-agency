# Batch 47 — Integrated release acceptance

Version remains 5.29.0-alpha.1. This is an evidence-only checkpoint, not a stable release.

Fresh Node v22.16.0 Linux verification: 134/134 G0 tests passed, zero failures, skips or cancellations (g047-tests.log). Existing install verifier reran the suite successfully, found 12 unavailable direct dependencies, blocked full test/lint/typecheck/build, and failed the stable gate with exit 1. Lockfile unchanged (g047-install.log). No dependency installation attempted.

The original 131 requirements reconcile with the historical register: 90 accepted, 41 open. No individual requirement promoted; first open requirement 02.02. Full requirement evidence and gaps: g047-register.json. The Journals lifecycle tests provide local function-level evidence, not browser, HTTP, live Obsidian or independent security certification. The original register is not a comprehensive inventory of the later Journals specification.

No production code, UI, permissions or dependencies changed. Header remains Batch 45. Stable release blocked. Next checkpoint: clean dependency installation and full-framework verification on Manjaro, then authorized browser and Obsidian checks, recovery and independent review, and requirement-by-requirement reconciliation. Do not equate regression success with formal acceptance.
