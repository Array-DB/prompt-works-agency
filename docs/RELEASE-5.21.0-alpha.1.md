# Prompt Works Agency 5.21.0-alpha.1

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

Development prerelease. [Engineering register](ACCEPTANCE-5.21.md) lists 43 scoped acceptances and 88 open requirements. This supersedes historical totals. No independent certification or production release.

## Start locally

Use Linux with Node 24, npm 11, Git and GNU sed. From the extracted project directory run

~~~sh
npm ci
npm test
npm run build
npm run acceptance
npm run studio -- --offline --research --documents --schedules
~~~

Open http://127.0.0.1:8765 and enter the printed token. Connect, add a document and search for a phrase. Offline replies are deterministic. Scheduling runs overdue jobs when started. Omit --schedules to prevent dispatch. Stop with Ctrl+C. See the [previous user and SDK guide](RELEASE-5.20.0-alpha.1.md) for journal examples and configuration.

## Upgrade and recovery

Stop all hosts. Copy the full private research directory including database sidecars and configuration before opening it with this version. Use a separate working copy. To roll back, stop the new host and restore the untouched backup with its matching application. Never copy individual database tables between versions. Review YAML for duplicate keys, aliases, tags and unknown fields. The new core parser rejects these in validated definitions. Keep legacy project memory separate until migration is reviewed.

Use --research-dir on headless agent tasks for durable storage. The host rejects competing owners. Headless tools stay disabled. SIGINT and SIGTERM request cancellation. Review interrupted work before retrying. Queue prune({keep:100}) previews terminal records. Add confirm:true only after checking retention requirements.

Ground Zerro exposes agents.reconcile(proposalId,{confirm:true}) for lost acknowledgments backed by matching creation receipts. Review older ambiguous records manually. Use acknowledge(recipient,key,{confirm:true}) only after consuming a message. Re-register identical team definitions and explicitly reissue grants after restart.

## Host API changes

- Pass routing to Foundation or Studio with routes containing id, provider, model, capabilities, inputRate and outputRate. Use required capabilities, pins keyed by agent and optional fallback. Keep route IDs immutable. Rates are per million tokens. Estimates require reconciliation with provider invoices.
- services.graph.schedule(stages,{key,actor,confirm:true}) journals validated stages in dependency order. Use journal.dispatch({actor,confirm:true}) to advance. Inspect uncertain results before resuming.
- Open trusted roots with foundation.services.developer.openProject(root). Await refresh() to index exports and review(relativePath) for single-file diagnostics. Inspect preview(relativePath,newText) or a suggested fix plan. Pass the original plan to apply(plan,{confirm:true}). Stale plans are rejected. The last 100 edits in this editor can be reversed with undo({confirm:true}). documentation and tests create previews for named exports. Supply explicit cases and inspect generated code before running it. See test/durable-agents.test.js and the project editor tests for executable usage.
- createBrowserReader(browser,{origins}) requires explicit HTTPS origins. Register through services.tools.registerBrowserRead under trusted host control. The reader limits HTML or plain text to 1 MiB and renders offline without scripting. See scripts/browser-tool-check.mjs. Treat retrieved text as untrusted.

## Evidence and continuation

[Logs](checks-5.21/) cover Node 24.24.0 and npm 11.21.3 on Linux x64. Clean install, 321 tests with zero skips, build, lint, typecheck, CLI smoke, npm pack dry run and dependency audit passed. Audit found zero known vulnerabilities. Terminal checks now separate typing and submission after initial timing failures. Generated test subprocesses clear inherited test context so the deliberate mutation fails as expected. Provider and browser fixtures exercise local integration only.

Run npm run release:check to reproduce the blocked gate. Start with 01.01. Trace src/engine/turn.js and src/cli.js alongside src/agency/commands.js, src/agency/foundation.js and src/agency/runtime.js. Route interactive dispatch through the shared gateway while preserving streamed output, explicit approval, cancellation, tool result pairing and session recovery. Add interactive parity tests and repeat the following from the project root with Python pexpect, Playwright and Chromium available on PATH. Set CHROMIUM_PATH to the Chromium executable.

~~~sh
node --test test/headless-host.test.js test/session-cancellation.test.js test/agent-execution.test.js test/session-governance.test.js
python scripts/terminal-check.py
python scripts/browser-check.py
node scripts/browser-tool-check.mjs
npm test
npm run acceptance
npm run release:check
~~~

The namespace probe with bwrap --unshare-all failed during loopback setup with NETLINK_ROUTE operation not permitted. Repeat isolation tests on a host permitting user namespaces. Keep isolation enforced. Hosted credentials, real Ollama, user service operation, VS Code and PowerShell remain unverified. Complete encrypted storage coverage, tool mediation and independent security review remain open. See the register for every outstanding decision.
