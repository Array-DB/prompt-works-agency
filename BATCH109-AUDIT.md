# Batch 109 — release audit preflight

Run `npm run release:audit` for a JSON report. It checks version and header alignment, direct dependency declarations against the lockfile, direct dependency presence and the historical stable acceptance gate. It exits nonzero for blocked checks. Presence is not integrity or vulnerability verification. It never certifies production or changes acceptance records.

Verification in Node 22.16.0: targeted tests 76 passed, zero failed; metadata checks passed; 90 accepted and 41 open, first outstanding 02.02. Offline npm ci failed because zod-to-json-schema 3.25.2 was not cached. Offline npm audit returned zero findings but cannot establish current vulnerability status. Full production checks and live integration verification remain outstanding.

On the target machine run npm ci, npm run release:audit, npm run release:targeted, npm run production:check and record live Studio, voice, Ollama, Obsidian and recovery evidence separately. The stable gate is expected to remain blocked. No automatic acceptance promotion or runtime permission changes.
