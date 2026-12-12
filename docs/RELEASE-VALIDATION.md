# Foundation release validation

Use Node.js 22.5 or later. Run `npm ci`, `npm test`, `node examples/offline-cognitive-agent.mjs`, `node bin/prompt-works.js --version`, and `node bin/prompt-works.js doctor`. The offline example uses scripted responses and does not establish live model performance. Test live providers separately with your own credentials and explicit spending limits. Review SECURITY.md before deployment.

This candidate retains inspection-only recovery. No automatic replay or production readiness claim is made.

## v3.2.0-rc.1 — Persistent Intelligence Validation

Private memory `forget(id)` now transactionally removes associated cached vectors in the same database, preserving owner checks. Accepted experience recall rejects malformed evidence, missing task identities and duplicate or missing check IDs. Three integration tests cover cognitive execution, reopening, retrieval, deletion, rollback and evidence validation. All 126 tests passed using recovered dependencies on Node 22.16.0. No new dependencies. Separate caches, previously orphaned vectors, secure erasure, cryptographic provenance, live provider testing and clean installation remain outstanding. Maintenance requires trusted host coordination. Next experimental development phase: v3.3 Adaptive Intelligence; this RC is not a stable release.
