# Prompt Works Agency 5.23.0-alpha.1

Development prerelease under the original PromptWorks Dual License v1.0. [Engineering register](ACCEPTANCE-5.23.md) lists 48 scoped local acceptances and 83 outstanding requirements. No external certification.

## Install and start

Use Node 24, npm 11, Git and GNU sed. From the extracted source directory run

~~~sh
npm ci
npm test
npm run build
npm run acceptance
npm run studio -- --offline --research --documents --schedules
~~~

Open http://127.0.0.1:8765 and enter the printed token. Offline replies are deterministic. Omit --schedules to prevent overdue dispatch. Stop with Ctrl+C. See [the SDK and backup guide](RELEASE-5.21.0-alpha.1.md) for existing data. Stop all hosts and back up the entire private data directory before upgrading. No dependency or database migration is required.

## Changed behavior

Escape during interactive execution requests cancellation. A running named Bash shell is discarded on cancellation or timeout. Concurrent calls to a busy named session fail. Reestablish working directory and environment before reuse. Check external effects before retrying. POSIX process groups do not cover processes that escape the group. Host callbacks must honor AbortSignal. HTTP cancellation covers body reads. Interactive review remains required in ask mode.

SDK validators now receive a copy. Do not rely on mutating it to transform execution input. Host execution receives the original input snapshot. Supply structured-cloneable inputs.

With lifecycleFile configured, services.planner.run accepts a planner agent, objective and host options including agents, confirm, maxSteps, maxDurationMs and signal. Confirm explicitly to preauthorize one bounded, tool-free chain. One step pays for planning. For individual review use propose and pass the exact returned object once to execute with confirm true. Regenerate proposals after restart. services.supervisor now uses services.teams. Run node --test test/planner-scope.test.js for complete local examples including permission changes and overlapping team membership.

## Verification and continuation

[Logs](checks-5.23/) record Linux x64 Node 24.24.0 and npm 11.21.3 checks. Run npm ci, npm test, npm run build, npm run lint, npm run typecheck, npm run smoke-test, npm pack --dry-run --json, npm audit --json and npm run acceptance. Run python scripts/terminal-check.py with pexpect, python scripts/browser-check.py with Playwright and Chromium on PATH, then node scripts/browser-tool-check.mjs with CHROMIUM_PATH set. Fixtures exercise local integration. No live model or paid service verification.

npm run release:check exits 1 at 01.07. Reproduce current graph evidence with node --test test/task-graph.test.js test/planner-scope.test.js test/routed-studio.test.js. In src/agency/task-graph.js assess real planner responses against reviewed multi-stage objectives with required deliverables, dependencies and budgets. Current fixture coverage proves routing and dependency handling only. Record missing deliverables and invalid dependency decisions separately. Retain the graph scope snapshot and approval guard. Live search, provider and editor coverage, encrypted storage, platform verification and isolation remain open. See SECURITY.md and the register before deployment.
