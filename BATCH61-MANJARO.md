# Batch 61 — Manjaro environment verification

Baseline: Batch 60.2; version unchanged. No production changes.

Fresh local evidence: Node v22.16.0, 147 tests passed, zero failed; dependency inspection reports 213 unavailable locked paths. This is not a Manjaro result. No clean installation or browser run was performed. Beta remains blocked; no acceptance promotion.

On your Manjaro machine, extract into a fresh directory, run `npm ci --no-audit --no-fund`, then `node ground-zerro/dependency-evidence.mjs` and `npm run g0:test`. Record `node -v`, `npm -v`, and the exit status of each command. Run lint, typecheck and build only after installation succeeds. Share exit codes and sanitized error summaries, not credentials or private project data. Manifest version matching does not verify package contents. Do not use global compiler results as locked dependency evidence.

For local Studio use `STUDIO_PORT=0 npm run g0:studio` and the printed URL. Existing artwork and registry configuration remain unchanged. Batch 62 should address only demonstrated defects after evidence is received.
