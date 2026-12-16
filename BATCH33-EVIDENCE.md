# Batch 33 — Evidence provenance foundation

New offline API: `evidenceCommitment({source,author,rows})` creates a SHA-256 commitment covering attribution, ordered inputs and labels. `evaluateEvidence({tools,development,validation,minGain})` verifies both commitments, requires distinct declared sources and authors, and delegates to the existing development-only rule selection and held-out evaluation. Reports omit raw rows and retain attribution and digests. No automatic promotion.

These are unsigned commitments, not authenticated provenance. Authors and sources are caller assertions; a caller can regenerate commitments. No independent dataset was obtained, no semantic overlap detection or statistical confidence is provided, and classifier functions remain trusted. This opt-in API does not change existing composition, scheduler or governance behavior. Formal acceptance is unchanged. Full framework regression was not run.

Verification: `npm run g0:test` — 72 passed, zero failures. See `ground-zerro/verification/g033-tests.log`.
