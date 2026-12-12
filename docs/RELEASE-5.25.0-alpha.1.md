# Prompt Works Agency 5.25.0-alpha.1

Development prerelease under the PromptWorks Dual License v1.0. [Engineering register](ACCEPTANCE-5.25.md) records 61 scoped local acceptances and 70 open requirements. External release gates remain in force.

## Start

Tested on Linux x64 with Node 24.24.0, npm 11.21.3, Python 3.12, Git, Bash and GNU sed. From the extracted root run

~~~sh
npm ci
npm test
npm run build
npm run acceptance
npm run studio -- --offline --research --documents --schedules
~~~

Open http://127.0.0.1:8765 and enter the printed token. Offline replies are deterministic. Starting with --schedules enables overdue dispatch. Omit it to prevent dispatch. Stop with Ctrl+C.

## Migration and optional encryption

Stop all clients. Back up the full private home configuration and research directory before upgrading. Keep backups encrypted and separate from keys. Preserve prior versions together with their compatible data for rollback. See [prior migration guide](RELEASE-5.24.0-alpha.1.md) for undo history.

Project .env import is now restricted to known application settings. Configure custom service endpoints in the trusted process environment. If you have reviewed a specific project, the host can explicitly set PROMPT_WORKS_TRUST_PROJECT_ENDPOINTS=1 for its .env endpoint and automatic Ollama installation options. Executable paths and the encryption key location must come from the host. Gemini requests use a header for the API key. OpenAI-compatible and Gemini adapters reject redirects. Use final service URLs.

The following optional commands opt into authenticated encryption for local Claude OAuth credentials on Linux. Use a protected key location outside the project. The example creates new keys with exclusive creation. Existing keys will never be overwritten. Preserve the environment setting in the trusted launcher for every future invocation.

~~~sh
export PROMPT_WORKS_OAUTH_KEY_FILE="$HOME/.agency-oauth-1.key"
node -e 'const fs=require("node:fs"),crypto=require("node:crypto");fs.writeFileSync(process.env.PROMPT_WORKS_OAUTH_KEY_FILE,crypto.randomBytes(32),{mode:0o600,flag:"wx",flush:true})' &&
node bin/prompt-works.js credentials encrypt --confirm
~~~

To rotate an already encrypted store, keep the old key configured during rotation and switch only after success.

~~~sh
export NEXT_OAUTH_FILE="$HOME/.agency-oauth-2.key"
node -e 'const fs=require("node:fs"),crypto=require("node:crypto");fs.writeFileSync(process.env.NEXT_OAUTH_FILE,crypto.randomBytes(32),{mode:0o600,flag:"wx",flush:true})' &&
node bin/prompt-works.js credentials rotate --new-key-file "$NEXT_OAUTH_FILE" --confirm &&
export PROMPT_WORKS_OAUTH_KEY_FILE="$NEXT_OAUTH_FILE"
~~~

Verify with node bin/prompt-works.js whoami. Missing keys, damaged files and mismatches fail closed. Legacy unencrypted installations remain readable without a configured key. Protect all copies of the keys. There is no key recovery service. Other configuration files are outside this encryption scope. See SECURITY.md.

## Routing and monitoring

Run node bin/prompt-works.js doctor for local configuration. The explicit command node bin/prompt-works.js doctor --check ollama:qwen3:4b-instruct-2507-q4_K_M queries the configured Ollama inventory and requires an exact model match. The check returns exit 1 when unavailable. It also supports openai, openrouter and gemini. A missing model in a paginated inventory can return a negative check. Use custom host probes for other providers.

Foundation routing.priority accepts latency by default or cost for equal weighting of published input and output rates. Preferences and pins take precedence. Rates are host-supplied estimates. For a configured manager and Foundation, call services.providers.monitor(manager.checkRoute.bind(manager)) and await its ready promise before dispatch. Stop via the returned stop method or Foundation close. Do not combine unsupported providers with this probe. See [working example](../test/provider-monitor.test.js).

## Signed audit and metrics

Configure audit.enabled and a fresh audit.path. Pass a separate random 32-byte Buffer as auditKey to createFoundation. Keep the key outside model inputs and JSON configuration. Persist services.verifyAudit() results in trusted external storage and supply the latest result as auditCheckpoint on restart. Never reuse the OAuth key. Each append verifies the whole segment. Keep segments small and rotate to a fresh path before 16 MiB. Existing unsigned logs remain unsigned. [Executable tests](../test/audit-integrity.test.js) cover replay checks, metadata privacy and load measurements. Bounded trace metrics include failures, cancellations, exhaustion, missing durations and nearest-rank p50, p95 and p99. Measurements use local fixtures.

## Reproduction and continuation

[Logs](checks-5.25/) include 375 passing tests with zero skips, clean installation, build, lint, typecheck, smoke-test, npm pack --dry-run --json and npm audit --json. Reproduce UI checks with Python pexpect and Playwright installed, Chromium on PATH and CHROMIUM_PATH set to its executable.

~~~sh
python scripts/terminal-check.py
python scripts/terminal-trail-check.py
python scripts/browser-check.py
node scripts/browser-tool-check.mjs
node --test test/oauth-storage.test.js test/provider-monitor.test.js test/audit-integrity.test.js test/evaluation.test.js
npm run release:check
~~~

The last command exits 1 at 01.07. Reproduce the local planning cases via node --test test/planner-scope.test.js test/task-graph.test.js test/routed-studio.test.js. Evaluate real outputs through src/agency/task-graph.js against the reviewed spec, audit, qa and report objectives. Record actual semantic coverage, omissions, dependency errors and budget violations separately. No hosted credentials or live local model were available. Independent security review, OS isolation, encrypted coverage, provider billing, live search and platform checks remain open. No external publication.

## Implementation references

- [Node 24 cryptography](https://nodejs.org/docs/latest-v24.x/api/crypto.html)
- [OWASP cryptographic storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)
- [Gemini API keys](https://ai.google.dev/gemini-api/docs/api-key)
- [OpenAI model inventory](https://platform.openai.com/docs/api-reference/models/list)
- [Ollama model inventory](https://docs.ollama.com/api/tags)
