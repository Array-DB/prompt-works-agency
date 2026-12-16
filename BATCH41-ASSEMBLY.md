# Batch 41 — Development Assembly Lines

Run `node examples/plan-assembly.mjs REGISTRY_DIRECTORY` to generate JSON planning proposals from registered project revisions. The planner recomputes workforce selection, generates category-specific design tasks, orders scope review before design and verification before final review, and reports unassigned tasks and capability gaps. The SHA-256 plan digest is a reproducibility fingerprint, not a signature. All tasks remain unauthorized. Acceptance criteria are planning-level templates, not verified project-specific tests. No persistence, scheduling, provider calls or execution is introduced. Studio assets are unchanged.

Verification: `npm run g0:test`, 114 passed, 0 failed on Node 22.16.0. Full framework and browser verification not performed.
