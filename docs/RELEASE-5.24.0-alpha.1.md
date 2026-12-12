# Prompt Works Agency 5.24.0-alpha.1

Development prerelease under the PromptWorks Dual License v1.0. The [acceptance register](ACCEPTANCE-5.24.md) records 58 locally accepted requirements and 73 open. No independent certification.

## Quick start

Tested on Linux x64 with Node 24.24.0, npm 11.21.3, Python 3.12.16 on PATH as python, Git, Bash and GNU sed. From the extracted project root run

~~~sh
npm ci
npm test
npm run build
npm run acceptance
npm run studio -- --offline --research --documents --schedules
~~~

Open http://127.0.0.1:8765 and enter the printed token. Offline replies are deterministic. Starting with --schedules enables overdue dispatch. Omit it if you want no dispatch. Stop with Ctrl+C.

## Migration and behavior

Stop older clients first. Back up the entire private configuration, undo and research directories with database sidecars. Restore these copies together to roll back. Never mix old and new clients writing the same undo directory. Original undo records remain readable. CLI writes serialize under a per-user SQLite lock. The next edit or undo reconciles pending state after interruption. If a target differs from both recorded versions, stop and inspect the file and pending.json under ~/.prompt-works/undo before further edits. Protect these plaintext files. ProjectEditor undo stays in memory. See [SDK guide](RELEASE-5.21.0-alpha.1.md) and SECURITY.md.

- services.graph.propose accepts optional deliverables. Each entry supplies id, agent, objective and optional dependsOn. The planner must preserve the required assignments, tasks and direct inputs. Host confirmation remains necessary for execution. See test/planner-scope.test.js.
- Hybrid search includes older literal hits in its bounded candidate set. Ten top-result assertions across five queries, two search modes and 320 records passed. This measures exact recall with a deterministic embedding fixture. Purely semantic recall across the entire database remains unverified.
- Chat isolates named Bash sessions and clears shell state and remembered command approvals on /clear. Direct runTurn callers should pass a stable shellScope object unique to each chat. Omission retains legacy shared behavior.
- ToolPlugins accepts a schema and optional additional validator. Closed objects allow up to 50 properties. Arrays require maxItems up to 256. Maximum schema depth is six below root with 256 total nodes. No general JSON Schema support. MCP listings apply live host and agent checks.
- Project instructions stop at the nearest Git root. Global user instructions still apply. scaffoldProject supports template python or node. analyzeDependencies defaults to npm and accepts format composer for composer.json and composer.lock. Platform requirements without lock entries appear unresolved. Version inventory does not check compatibility.

## Evidence and continuation

[Recorded checks](checks-5.24/) cover npm ci, npm test, npm run build, npm run lint, npm run typecheck, npm run smoke-test, npm pack --dry-run --json, npm audit --json and the register. Terminal and browser reproduction needs Python pexpect, Playwright, Chromium on PATH and CHROMIUM_PATH set to its executable.

~~~sh
node --test test/planner-scope.test.js test/task-graph.test.js test/routed-studio.test.js
python scripts/terminal-check.py
python scripts/browser-check.py
node scripts/browser-tool-check.mjs
npm run release:check
~~~

The last command exits 1 at 01.07. curl --max-time 2 http://127.0.0.1:11434/api/tags failed to connect. Ollama and hosted model credentials were unavailable. For live evaluation use src/agency/task-graph.js with a configured Foundation gateway and the spec, audit, qa and report objectives in test/planner-scope.test.js. Compare actual plans with reviewed outputs, semantic relevance, direct dependencies and step budgets. Record refusals and omissions before deciding acceptance. Remaining integration limits include provider billing, live search, Windows, editor, service manager, encryption and OS sandbox checks. See the register for the complete list.
