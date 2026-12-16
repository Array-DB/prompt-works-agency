# Batch 56 — Full-framework verification

Fresh checks on Node v22.16.0, extracted Batch 55 without node_modules.

| Command | Exit | Evidence |
|---|---:|---|
| npm run g0:test | 0 | 144/144 |
| npm test | 1 | 236/312, 76 failed |
| npm run lint | 127 | eslint unavailable |
| npm run typecheck | 0 | Global compiler, not locked local compiler; provisional |
| npm run build | 1 | ERR_MODULE_NOT_FOUND |
| npm run acceptance | 0 | 90 accepted, 41 open |
| npm run release:check | 1 | First outstanding 02.02 |

Raw logs: ground-zerro/verification/g056-*.log. Commands ran concurrently with individual 25-second timeouts; none timed out. Missing-package message occurrences in full tests: yaml 66, commander 13, react 1, @modelcontextprotocol/sdk 1, vscode-jsonrpc 1. Counts are not unique failures. No claim that every failure is exclusively dependency-related.

No dependency installation, production changes, live browser verification or acceptance promotion. Retain Alpha. Repeat on Manjaro after npm ci using the existing ground-zerro/verify-install.mjs and dependency-evidence.mjs. Use STUDIO_PORT=0 for startup; use actual printed URL with #journalsPanel. Do not share session tokens.
