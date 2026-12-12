# Prompt Works Agency 5.22.0-alpha.1

Development prerelease. [Register](ACCEPTANCE-5.22.md) covers 44 scoped local acceptances and 87 open requirements. [Installation, backup, SDK and limitations](RELEASE-5.21.0-alpha.1.md) still apply except for the previous totals and first gap. No schema or dependency changes.

## Start

Use Node 24, npm 11, Git and GNU sed. From the extracted root run

~~~sh
npm ci
npm test
npm run build
npm run studio -- --offline --research --documents --schedules
~~~

Open http://127.0.0.1:8765 and use the printed token. Offline answers are deterministic. Omit --schedules to prevent overdue dispatch.

In interactive chat, press Escape during streaming to request cancellation. Use the existing denial controls during approval. An operation already dispatched can finish. Check its actual state before repeating it. Provider fallback now consumes the same 20-step budget. Ambiguous call IDs in a batch are rejected before dispatch.

## Evidence and continuation

See [logs](checks-5.22/) for Linux x64 Node 24.24.0 npm 11.21.3. Reproduce with npm ci, npm test, npm run build, npm run lint, npm run typecheck, npm run smoke-test, npm pack --dry-run --json, npm audit --json and npm run acceptance. Run python scripts/terminal-check.py with pexpect, python scripts/browser-check.py with Playwright and Chromium on PATH, then node scripts/browser-tool-check.mjs with CHROMIUM_PATH set. Tests use local fixtures.

npm run release:check exits 1. Next is 01.02. Compare src/engine/turn.js executeToolBlocks with src/agency/tool-engine.js and src/agency/runtime.js. Introduce common authorization and cancellation for tool dispatch while retaining interactive edit review and per-agent restrictions. Exercise cancellation during an already running tool and ensure no follow-up dispatch or duplicate effect. Run node --test test/shared-loop.test.js test/agent-execution.test.js test/session-governance.test.js test/mcp-stdio.test.js and the full checks above. Live service, provider, editor, platform and isolation limitations in the prior report remain open.
