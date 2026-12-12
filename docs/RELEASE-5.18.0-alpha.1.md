# Prompt Works Agency 5.18.0-alpha.1

Copyright (c) PromptWorks — PromptWorks Dual License v1.0.

## Installation
Extract the complete archive. From Prompt-Works-Agency, use Node.js >=22.5 and run `npm ci`, `npm test`, then `npm run studio -- --offline --research`. Clean installation is not verified. Do not expose Studio to untrusted hosts.

## Changes
Persistent bounded SQLite trace storage in Ground Zerro, Foundation lifecycle integration, wall-clock timestamps and duration metrics in the authenticated Studio overview. Existing in-memory mode remains supported.

## Evidence
Node 22.16.0: 11/11 targeted tests and 277/280 full tests, no skips. See observability-tests-5.18.log and regression-tests-5.18.log. Three existing CLI tests fail because Commander is absent. Offline clean install failed; see install-5.18.log. Tests used recovered dependency directories, not a clean install.

## Limitations
Single trusted process; concurrent writers may produce stale in-memory views. Duration uses wall-clock time and is unavailable if the start event was evicted. Retention is row count, not secure deletion or a disk quota. Trace metadata is plaintext and not tamper-proof. Storage failures propagate into runtime execution. Browser rendering and live integrations are unverified. No hard spending limits or independent security review. Foundation initialization failure cleanup is not comprehensively tested. All 131 acceptance requirements remain pending; see FEATURE-COMPLETION.md and RELEASE-ACCEPTANCE.md. This is not a stable v6 release.
