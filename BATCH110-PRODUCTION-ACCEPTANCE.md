# Batch 110 — Production acceptance candidate

Version 5.29.0-alpha.1 remains unchanged. This is not a stable release.

Run `npm run release:targeted` (77 passed in the build environment). Run `npm run --silent release:packet > production-acceptance.json` to export the complete open-requirements register, acceptance input fingerprints, preflight gates and live verification checklist. Exit 1 is intentional: this read-only packet cannot certify production. It does not execute the full suite or ingest external evidence.

On the target machine run `npm ci`, `npm run production:check`, `npm audit --audit-level=high`, and `npm run studio:doctor`. Deploy with `npm run studio:deploy` and inspect `npm run studio:deployment-status`. Verify each live gate in the packet, using disposable files for Agent Clean and retaining a known-good release before rollback testing. Record actual results, environment and date separately; never include bearer tokens or private journal content. Review each open requirement against evidence before changing the formal register.

Build environment: 90 historical accepted, 41 open; direct dependencies missing; full suite, fresh vulnerability audit and live checks unverified. No automatic acceptance promotion or runtime permission changes.
