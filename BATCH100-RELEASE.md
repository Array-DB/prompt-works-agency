# Batch 100 — Release candidate validation
Version remains 5.29.0-alpha.1. No production certification is claimed.

## Evidence
- Targeted journal tests: 44 passed.
- Targeted G0 chat/voice validation: 12 passed.
- Desktop Studio test could not load because yaml was unavailable after offline npm ci failed (uncached zod-to-json-schema).
- Stable acceptance: 90 accepted, 41 open; first outstanding requirement 02.02.
- CI workflow added; not executed in GitHub here.

## Local verification
Run `npm ci`, `npm run release:targeted`, then `npm run production:check`.
Deploy using `npm run studio:deploy`; confirm Batch 100 in GNOME Studio.
Record actual results for: signed launch and automatic connection; narrow-screen chat and network; model selection and streaming cancellation; microphone transcription and voice playback; Obsidian vault opening, registration and refresh; upgrade and rollback; CPU/RAM and latency on Ryzen 5 with 16 GB RAM. Do not mark untested items as passed.

## Release decision
Blocked pending full dependency installation, regression suite, live hardware checks and outstanding stable acceptance requirements. Existing authorization and temporary chat behavior are unchanged. No new runtime features.
