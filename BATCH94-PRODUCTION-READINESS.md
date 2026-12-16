# Batch 94 — Production readiness candidate (alpha)

Not certified for production. The existing acceptance inventory records 90/131 accepted and 41 open. No acceptance statuses have been promoted.

## Changes
- Launcher installation reads back generated files before reporting success and prints the project root.
- Regression test verifies migration between two different extracted release directories and preservation of settings.
- Desktop HTTP fixture now supplies the real G0 chat factory; browser fixture checks the current HTTP 401 error contract.
- Voice worker path uses fileURLToPath so spaces in installation paths are decoded; malformed speech JSON returns 400. Actual audio remains unverified.
- `npm run production:check` runs dependency inventory, tests, lint, typecheck, build, online npm audit and existing stable acceptance gate. It fails closed on nonzero results. It does not certify live behavior.

## Evidence in build environment
- Node 22.16.0; 17 targeted G0 and desktop tests passed.
- Syntax checks passed for modified modules.
- Offline npm ci blocked by uncached zod-to-json-schema dependency; full dependency-based checks not completed.
- Stable acceptance gate correctly rejects release (first open requirement 02.02).

## Install on Manjaro (no sudo)
Stop Studio, extract into a new directory, run npm ci, npm run install:studio-launcher, then launch through GNOME. Confirm Batch 94 in the header and check both launcher wrappers point to the new directory. Preserve the previous release for rollback.

## Required live evidence before stable release
- GNOME launch, restart and upgrade from previous batch; one-use authentication and unauthorized request rejection.
- Browser at narrow and desktop widths: no clipped composer, model menu or transcript; keyboard and hover actions.
- Ollama model discovery, greeting, implicit project question, coding and follow-up; offline and timeout handling.
- Microphone recording, transcription, Piper synthesis and playback; denied microphone permission and missing engine handling.
- No persisted chat sessions or credentials; verify existing governance and execution containment requirements.
- Close or explicitly scope out all remaining acceptance items through documented product decisions; do not mark unsupported items accepted.
