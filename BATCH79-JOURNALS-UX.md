# Batch 79 — Prompt Works Journals UX redesign

Version: v5.29.0-alpha.1. Baseline: Batch 78. Scope: Studio Journals presentation and read-only inspection interaction.

## Experience

- Journal workspace with a project registry status indicator, three actual record counts, and a single-flight refresh control. Unknown counts display an em dash; a loaded empty registry displays zero.
- Distinct disconnected, setup-required, unavailable, connection-failure, loaded-empty and no-match states.
- Responsive project library: filtered selectable project cards on desktop; title/category search and native project selection on mobile.
- Six equally accessible inspection views with project metadata, overview figures, labeled fields, explicit empty states, latest-first revision history and read-only notices. Smallest screens use the native inspection selector.
- Existing Agency Studio cyan/navy theme, branded artwork and header controls. Header batch label updated; package version unchanged.
- Setup instructions are collapsed by default and open when a registry first requires setup.

## Scope and safeguards

No server, API, persistent storage, dependencies, permissions, authorization, synchronization, scheduling, or execution behavior changed. The refresh still uses the original authenticated GET /overview. Existing token generation checks prevent an older session from repopulating the view after disconnection. Project data is rendered with textContent, never parsed as markup. Refresh failures clear recorded data, and unknown or missing registry data never appears as confirmed metrics.

## Source and verification

| Original feature | Candidate source | Candidate test |
|---|---|---|
| 03.07 — Journal system (I) | src/agency/studio/index.html, src/agency/studio/studio.js; unchanged ground-zerro/journals-report.mjs | ground-zerro/journals-ui.test.mjs, ground-zerro/journals-report.test.mjs, ground-zerro/journals-lifecycle.test.mjs |
| 11.08 — Web dashboard (P) | src/agency/studio/index.html, src/agency/studio/studio.css, src/agency/studio/studio.js | ground-zerro/journals-ui.test.mjs; examples/verify-journals-browser.mjs (pending real browser run) |

Node 24.24.0: 160/160 Ground Zerro tests passed, including 4 new dependency-free DOM-state tests and the existing registry preservation tests. JavaScript syntax checks passed for the UI and both browser scripts. HTML parser check: no duplicate IDs or invalid explicit label references. See ground-zerro/verification/g079-tests.log.

The new browser fixture covers 1440, 477, 360 and 320 px widths and all six views. Browser execution was unavailable here because the Chromium launcher points to a missing executable. No screenshot, browser layout, accessibility certification, live Obsidian, authenticated HTTP, clean install, full framework or Manjaro verification is claimed. Historical formal acceptance remains 90/131, with 41 outstanding; no promotion.

## Local startup

Extract into a fresh directory, install the locked dependencies with `npm ci --no-audit --no-fund`, and run `STUDIO_PORT=0 npm run g0:studio`. Open the printed local URL with `#journalsPanel`. Use the printed session token in Studio's Connection page, then return to Journals.

For a real journal, configure your existing absolute registry path using G0_PROJECT_REGISTRY before launching research Studio. Do not copy private journal or registry data into the repository. Obsidian synchronization remains a separate CLI operation.

Optional fixture browser test on Manjaro (Chromium installed): `CHROMIUM_PATH=/usr/bin/chromium node examples/verify-journals-browser.mjs`. The test uses disposable fixture records, not your personal vault. The previous Batch 78 archive is the rollback baseline.
