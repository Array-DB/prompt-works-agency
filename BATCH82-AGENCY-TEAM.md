# Batch 82 — The Team Behind

Version: v5.29.0-alpha.1. Baseline: Batch 81. Additive Alpha UI development only.

## Home experience

The new **The Team Behind** directory appears immediately after the original Agent G0 / The Asset Home artwork and before the existing Home chat. It contains a linked Agent G0 mascot introduction and all twelve planning profiles from the bundled `ground-zerro/agent-profiles.json` catalog. Each profile has a distinct specialization icon, name, compact responsibility summary and declared capability. Cyan and gold accents match Studio's established branding; the grid adapts to its available width and stacks on small phones.

Names and capability labels are derived from the validated catalog. The short descriptions and icon assignments are editorial introductions to the respective planning specializations, not measured capability evidence. Agent G0 is the official mascot and orchestration concept, not a claimed active agent. The section clearly identifies the roster as declared profiles, not a live runtime status or authorization list.

## Maintenance

The Home section is static and available before connection. No new network or authenticated endpoint is introduced. Existing Studio icon routes load optional installed Lucide files or bundled cyan outline fallbacks.

To regenerate the static section after changing the bundled catalog:

```bash
node scripts/update-studio-team.mjs
node scripts/update-studio-team.mjs --check
```

The renderer validates records and escapes all catalog-supplied content. Its exact marked region is replaced without altering surrounding HTML. Catalog updates do not load a custom registry or automatically register an executable agent.

## Candidate evidence mapping

| Requirement | Source | Verification |
|---|---|---|
| 02.03 — Agent registry (A, unchanged) | `ground-zerro/agent-registry.mjs`, `ground-zerro/agent-profiles.json` | `ground-zerro/agent-registry.test.mjs`, `ground-zerro/studio-team.test.mjs` |
| 02.06 — Agent profiles and permissions (P, unchanged) | `ground-zerro/studio-team.mjs`, static profile cards | Complete roster, validated inputs, escaped text, planning/no-permission distinction |
| 11.08 — Web dashboard (P, unchanged) | `src/agency/studio/index.html`, `studio.css`, `src/agency/studio.js`, `scripts/update-studio-team.mjs` | Section placement, icon coverage, static generation and CSS rule tests, no duplicate HTML IDs |

## Verification

Node version and full test evidence: `ground-zerro/verification/g082-tests.log`. Five new roster tests passed; the complete Ground Zerro run finished with 188 tests, 187 passed, zero failed, one existing Unix socket test skipped because of sandbox EPERM. JavaScript syntax, generation check, icon XML parse, markup ordering and ID uniqueness checked. No browser-rendered visual or live framework test was possible because Chromium's wrapper has no executable and framework dependencies are not installed. Actual GNOME launcher integration is still pending from Batch 81.

The launcher, journals, data persistence, task dispatch, authorization and acceptance statuses are not changed. Historical acceptance remains 90/131 with 41 outstanding.
