# PROMPTWORKS AGI-G0 — Consolidated distribution

Version: 5.29.0-alpha.1. Stable certification is blocked. This distribution consolidates Batch 111 without changing historical acceptance decisions.

## Install on Manjaro GNOME
Use a regular desktop account (not sudo), Node.js >=22.5 and a working npm registry connection. From the extracted project directory:

```sh
npm ci --no-audit --no-fund && npm run release:targeted && npm run studio:deploy
```

Open Agency Studio from GNOME. Run `npm run studio:doctor` and `npm run studio:deployment-status` to inspect the installation. Existing managed deployments can be restored with `npm run studio:rollback`.

## Verification
Targeted regression: 78 passed, zero failed. Offline runtime-only installation failed because yoga-layout 3.2.1 was not cached. Online npm installation returned an internal npm error. Full Ground Zerro test execution did not complete within the available execution window. Fresh vulnerability audit, desktop, Ollama, voice and Obsidian acceptance remain unverified. Historical acceptance: 90/131. Do not treat this distribution as certified stable.
