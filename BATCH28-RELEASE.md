# Batch 28 — Release readiness checkpoint

Version remains 5.29.0-alpha.1. Not a certified release candidate.

Fresh evidence is in ground-zerro/verification/g028-*.

- Ground Zerro: 65 passed, zero failed/skipped (1285 ms).
- Offline npm ci: ENOTCACHED, zod-to-json-schema 3.25.2.
- Online npm ci: timed out (124).
- Full npm test: interrupted by execution timeout; partial TAP only, no final totals. Do not treat as a pass.
- Studio server and client syntax checks passed; no browser or authenticated end-to-end verification.
- Acceptance register reconciled without changing historical decisions. Stable release check remains blocked.
- No dependency changes, new execution privileges or automatic promotion.

## Reproduce

From the project root, on Node >=22.5:

```sh
npm ci --no-audit --no-fund
npm run g0:test
npm test
npm run lint
npm run typecheck
npm run build
npm run g0:acceptance
npm run release:check
```

Run each command separately and retain its output and exit status. Resolve all failures before certification. Lint, typecheck, build, performance benchmarks, security audit and browser verification remain outstanding. Review all open requirements in g028-acceptance.json. The historical register is not fresh certification. Keep raw execution APIs restricted to trusted hosts; back up persistent journals before recovery and do not retry uncertain operations without checking their effects.
