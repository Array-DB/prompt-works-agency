# v5.17.0-alpha.1

Additive authenticated GET /tasks and createAgencyClient SDK with list, submit, get and cancel methods. Existing queue and Studio remain unchanged. No new dependencies. SDK accepts only HTTP 127.0.0.1 origins, rejects redirects and defaults to a 10-second timeout. A timeout does not cancel server-side execution. Single trusted bearer token, plaintext local HTTP, no tenant isolation. TypeScript declarations supplied but not compiled. Browser, VS Code and headless acceptance remain pending.

## Installation
Node.js >=22.5; run `npm ci`, `npm test`, then `npm run studio -- --offline --research` from the extracted project root. Clean installation remains unverified. Tests used recovered dependencies under Node.js 22.16.0.

## Verification
Targeted: 7/7. Full: 276/279, three existing missing-commander failures. No skipped tests. See interfaces-tests-5.17.log and regression-tests-5.17.log. All 131 formal acceptance requirements remain pending; see RELEASE-ACCEPTANCE.md. Prior security limitations remain. Not a stable release.
