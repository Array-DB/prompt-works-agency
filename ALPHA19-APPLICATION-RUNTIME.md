# PromptWorks LEGACY 5.30.0-alpha.19 — Application Runtime Manager

Batch 112 · Development alpha · PromptWorks Dual License v1.0

## Contents
1. [Upgrade safely](#upgrade-safely)
2. [Use Mission Control](#use-mission-control)
3. [Discovery contract](#discovery-contract)
4. [Ownership, health and persistence](#ownership-health-and-persistence)
5. [Feature acceptance evidence](#feature-acceptance-evidence)
6. [Limits](#limits)

## Upgrade safely

This is a new complete source-release archive based on alpha.18. Keep the existing alpha.18 installation directory and its ZIP as a rollback option. The archive is not an installed/deployed application.

1. Pause the mission queue and wait for any active specialist/validation work to finish.
2. Extract into a **new, separate** directory (not over the live source).
3. From that extracted directory run `bash install.sh` as your normal Linux desktop user, without sudo. The retained installer updates the PromptWorks LEGACY command and the managed Studio/mission service; it may restart those PromptWorks services.
4. Open Agency Studio from your GNOME application menu. Confirm **5.30.0-alpha.19 · Batch 112**, then open Journals → Agent G0 · Mission Control.
5. For rollback, stop new runtime applications, pause and wait for the mission queue, then rerun the previous alpha.18 installer from its original directory. Registry and runtime notes remain separate; alpha.18 does not manage alpha.19 runtime sessions.

Node.js 22.5+ (Node 24 recommended), Linux with readable /proc and SQLite built into Node. Installing project dependencies is not part of the runtime launch operation. The original delivery route and ZIP download panel remain unchanged.

## Use Mission Control

- Find an **authorized, report-ready mission with independent engineering validation passed**. An open/failed/read-only mission cannot launch an app.
- Review the generated application source before running it. Select **Review & launch WebApp**, choose an entry point, select **Launch WebApp** and confirm the explicit execution prompt.
- The Application Runtime Manager panel shows preparing/starting, running (owned healthy listener), unhealthy, stopped, failed or interrupted status, port, adapter and runtime note.
- Once it is healthy, **Open WebApp** opens its loopback URL in a new tab without passing Studio's bearer token. **Stop** stops the owned application session; **Restart** starts a fresh independent runtime copy of the registered entry. A restart may allocate a different port.
- The registry retains one selected application per exact mission ID and digest. Up to eight separate missions can have active apps at once. The existing **Artifacts & Deliverables → Download ZIP** remains available independently.

Opening the application in a browser is not running it in an OS sandbox. Closing the WebApp tab does not stop the app; use Stop, or close the Studio process. If Studio is restarted, application metadata is preserved but old sessions are not adopted or automatically relaunched.

## Discovery contract

Discovery reads metadata and source without execution. It examines the authorized workspace root and immediate project directories (excluding release, dependency, test, build and hidden directories).

| Adapter | Entry-point discovery and launch contract |
| --- | --- |
| Static HTML | `dist/index.html`, `build/index.html`, `public/index.html`, or `index.html`; minimal loopback static preview |
| Node | Common app/server/index JS or MJS entry reading `PORT` and using `listen()`; direct Node invocation, not arbitrary package scripts |
| Python | Common app/server/main Python entry reading `PORT` from environment |
| Flask | Detects Flask application in common Python entry; uses Flask CLI with loopback host, allocated port and reload disabled |
| FastAPI / ASGI | Detects FastAPI; uses installed Uvicorn and an importable module exposing `app` |
| Vite | Vite dependency declaration and installed regular `node_modules/vite/bin/vite.js`; strict loopback port; built static output is fallback |

New engineering plans for WebApp deliverables now request this runtime contract; existing validated missions are not rewritten. Inference is heuristic. The explicit project manifest `promptworks-runtime.json` overrides discovery in that project directory. Example for a Node app:

```json
{
  "kind": "node",
  "entry": "server.mjs",
  "healthPath": "/health"
}
```

Allowed kinds: `static`, `node`, `python`, `flask`, `asgi`, `vite`. Entry must be a regular in-project file; no absolute paths, traversal, shell commands or arbitrary argv. Health path defaults to `/` and must be a simple absolute path. Generic Node/Python adapters must bind to the supplied `HOST=127.0.0.1` and `PORT` environment variables. A minimal Node app:

```js
import {createServer} from 'node:http';
createServer((req, res) => {
  res.writeHead(200, {'content-type': 'text/plain'});
  res.end('Hello from the owned runtime');
}).listen(Number(process.env.PORT), process.env.HOST);
```

Use a project whose dependencies are already available, or have the engineering mission prepare and independently validate them. Hard-coded ports are not rewritten. If an app cannot honor the contract, it fails health monitoring instead of stopping unrelated listeners.

## Ownership, health and persistence

- **Authority:** authenticated local-only Studio routes enforce the current exact mission identity, authorization, validation and explicit action confirmation. Launch/restart rediscover the entry on the server. Stop requires a live in-memory supervisor handle, not a PID from disk.
- **Workspace:** a private temporary runtime copy is made outside the validated mission workspace, with regular files copied (not hardlinked); symlinks must be relative and stay inside the copied project. The original ZIP, journal and source are not modified by the manager. Git data, release artifacts, conventional Python venv/cache directories and .env files are excluded. Copy limits: 100,000 entries and 1 GiB. Normal confirmed stop removes its runtime copy, and a restart starts fresh. Interrupted/failed copies may remain for diagnosis.
- **Ports and live health:** the kernel selects a free loopback port; Studio releases the reservation for application startup. The manager checks /proc socket inodes against its dedicated Linux session before and after a bounded HTTP GET (2xx or 3xx). No redirects or credentials. Monitoring runs every 2 seconds; launch has a 30-second readiness deadline. Foreign/replaced listeners never become healthy and are never signalled. Non-loopback binding on the allocated port fails and stops the owned session.
- **Process ownership:** every launched app has its own Linux session and group, led by a supervisor process. Stop uses private IPC; the supervisor terminates only its own group (SIGTERM, then bounded SIGKILL). IPC disconnect on Studio exit initiates cleanup. No root, sudo, fuser, pkill, kill-by-port, or signalling stored PIDs.
- **Registry:** private SQLite database under `~/.promptworks-journal-worker/application-runtimes/<vault-hash>/registry.db`. A transactional owner lease prevents overlapping registered Studio managers. Kernel identity guards stale-owner recovery. On reopen active records become interrupted rather than auto-adopting processes. The metadata includes exact mission identity, entry, port, state, health, timestamps and note location.
- **Obsidian:** separate generated Markdown notes in the configured Vault's `PromptWorks Application Runtimes/` folder. Manager-identified notes are updated on state changes; unrelated files and symlinks are refused. Synchronization failures are displayed and retried. The mission journal/report files are not changed.

## Feature acceptance evidence

A19 IDs are release-local acceptance requirements, not additions or promotions in the formal 131-feature register.

| ID | Requested feature | Evidence |
| --- | --- | --- |
| A19.01 | Entry-point discovery | `ground-zerro/application-runtime-discovery.mjs`; discovery/manifest/copy/Python/static tests |
| A19.02 | Available port allocation | `ground-zerro/application-runtime.mjs` allocatePort and listenerOwnership; occupied/changed listener tests |
| A19.03 | Launch WebApp from Mission Control | `src/agency/studio.js`, `src/agency/integration.js`, `src/agency/studio/{index.html,studio.js,studio.css}`; real HTTP and DOM projection regression |
| A19.04 | Live health monitoring | `application-runtime.mjs` tick/httpHealth; running, replaced-listener/unhealthy and failed-start tests |
| A19.05 | Stop/restart owned processes | `application-runtime-supervisor.mjs`, `application-runtime.mjs`; restart/stop/child and crash tests |
| A19.06 | Persistent application registry | `application-runtime.mjs`; owner lease, reopen, interrupted and stale PID refusal tests |
| A19.07 | Obsidian runtime sync | `application-runtime.mjs` syncRuntime; note update, conflict and journal-preservation tests |
| A19.08 | Preserve validated ZIP delivery | Unchanged `delivery.mjs`; `delivery.test.mjs` and runtime integration checks |

Test commands (from the framework directory, using installed dependencies):

```sh
npm run runtime:test
npm run release:targeted
npm run build
npm run lint
npm run typecheck
# Optional live FastAPI fixture (Python FastAPI and Uvicorn required):
node examples/verify-application-runtime-asgi.mjs
# Optional real browser fixture with Chromium installed:
npm run runtime:browser
# Or set CHROMIUM_PATH to an installed executable.
```

### Recorded verification (Node 24.24.0, Linux, disposable workspaces)

| Check | Result |
| --- | --- |
| Fresh dependency installation (npm ci --ignore-scripts) | 213 packages installed; installer/postinstall not executed against the user's system |
| Targeted release regression | 91/91 passing, including all new runtime/API/DOM tests, existing delivery, desktop HTTP fixture and workspace execution |
| Full regression | 678/695 passing; 17 failed |
| Baseline comparison | All 17 full-suite failures reproduced using unmodified alpha.18 source and the same dependency tree (49 tests in affected files: 32 pass, 17 fail) |
| Build, lint, typecheck | Passed |
| FastAPI/Uvicorn live fixture | Passed (discover, launch, HTTP response, stop) |
| Real browser fixture | Blocked: Chromium launcher present but browser binary missing; temporary replacement could not be unpacked in available disk space |
| Actual desktop install, live provider, production certification | Not verified |

The 17 reproduced legacy failures cover desktop Unix sockets, private network namespace validation, recovery script/stable acceptance, OAuth/credential hardlink and key storage, batch3 interface and schedule permissions, collision and edit recovery, journal retention, memory e2e, session cancellation/governance, and tool trail assertion. This is not a clean full regression result; no formal acceptance decisions are promoted. The pre-existing desktop HTTP fixture was repaired by injecting its already-existing local origin policy into its VM test harness; no production desktop behavior was changed.

## Limits

- This is not a universal OS sandbox: reviewed apps run with the local user's permissions. The copied working directory and reduced environment protect ordinary runtime writes, not malicious code that deliberately accesses external paths, network or credentials. An app that daemonizes into another session or deliberately escapes the initial process group cannot be managed safely. An externally killed supervisor can leave unowned processes; these are never adopted or killed by the registry.
- Port allocation is inherently a bind/release handoff for generic apps. If another process claims the port before the app binds it, health verifies ownership and fails closed. No unrelated process is stopped; retry the launch to obtain another port.
- No automatic dependency install, arbitrary shell or npm scripts, multi-service deployment, container isolation, public/external hosting, persistent application working data, application logs, auto-restart or production certification.
- Flask and Vite adapters are implemented but their live dependency integrations are not verified in this environment. Node/Python/static and FastAPI/Uvicorn, concurrent missions, process ownership, crash recovery, authenticated API and DOM projection were tested. Full real Chromium and desktop/systemd installation on the user's machine remain unverified. The browser fixture is supplied for local use.
- Alpha.18 validation gate represents the recorded independent checker result, not a cryptographic snapshot of the current application source. Review and revalidate any changed source before launch.
