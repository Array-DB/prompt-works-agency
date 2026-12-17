## Documentation and visual identity refresh (no version change)

- Consolidated obsolete Markdown snapshots into [the commit-pinned historical index](docs/HISTORY.md); current runtime guidance and acceptance inputs remain in place.
- Refreshed the repository homepage, visual identity guide, conceptual system map and historical release-evidence chart. No runtime, license, dependency or feature-status changes.

Historical entries below describe their original releases; some filenames now live in the [archive](docs/HISTORY.md).

## 5.30.0-alpha.19 — Application Runtime Manager (Batch 112)

- Discover supported application entry points in validated mission workspaces and explicitly launch from Mission Control.
- Allocate an available loopback port, verify socket ownership and HTTP health, and control only an owned Linux session.
- Preserve validated source and release ZIPs by running an independent application copy.
- Persist application metadata in a per-Vault registry and synchronize separate managed runtime notes.
- Repair the existing desktop HTTP fixture’s missing local-origin-policy binding; no production desktop behavior changed.
- See [release and acceptance evidence](ALPHA19-APPLICATION-RUNTIME.md); desktop/browser and formal production acceptance remain open.

## 3.4.0-beta.2 — Capability Composition Engine

`CapabilityRegistry(agency)` registers immutable versioned tool bundles with exact dependency references (`id@version`) and conflicts by capability ID. `compose(parentId, refs, {allowedTools})` resolves dependencies and rejects missing references, cycles, conflicting versions, declared conflicts and tools outside parent and host ceilings. `BlueprintGenerator.propose` accepts host-selected `{capabilityRegistry, capabilities}` to further restrict proposed tools and record composition references. No new authority is granted; the existing runtime and factory checks remain separate. Registry is in-memory; no automatic capability selection or persistent registry. Four new tests; 167/167 passed using recovered dependencies on Node 22.16.0. Clean install and live providers unverified. Run `node examples/offline-capabilities.mjs`.

## 3.4.0-alpha.1 — Agent Blueprint Generator

`BlueprintGenerator(agency, {allowedTools, store})` proposes immutable configurations using `propose(parentId, objective, {signal})`, returning `{proposal, snapshotId}`. Requested tools must be registered and within both the parent profile and explicit host ceiling (empty by default). Proposals are not authorization; the host must review and separately register them with AgentFactory. Optional SnapshotStore persists untrusted proposal text. Cancellation is cooperative; a snapshot may remain if cancellation occurs during persistence. No automatic creation, execution, cryptographic provenance or recursive generation. 163 tests passed on Node 22.16.0 with recovered dependencies; live providers and clean installation remain unverified. Run `node examples/offline-blueprint-generator.mjs` for a deterministic example.

## 3.3.0-rc.1 — Adaptive Intelligence Validation

159 regression tests passed on Node 22.16.0 using recovered dependencies. Four additional tests cover mixed-criterion regression, cooperative evaluation deadlines, simulated Alpha.4 profile migration and rollback, and direct memory/guidance exclusion from task event metadata and final checkpoint. Existing runtime behavior is unchanged. Earlier report persistence and rollback tests remain passing. This is a release candidate, not production certification. Live providers, clean installation, statistical benchmarks and independent security review remain unverified. Model outputs can repeat sensitive context; deadlines cannot interrupt in-flight callbacks. Next planned branch: 3.4 Generative Agency, with host authorization and bounded capabilities.


## 3.3.0-beta.2 — Learning Governance & Evaluation

`AdaptiveEvaluator(runtime, {store})` compares baseline and adaptive tasks sequentially with identical host criteria, no tools or memory, a shared cooperative deadline and equal requested step budgets. `compare(agent, objective, {criteria, maxSteps, maxDurationMs, signal, provider, model})` returns `{report, snapshotId}`. Optional SnapshotStore persists reports. Any lost passing criterion triggers a rollback recommendation, never automatic rollback. Profile changes or incomplete tasks make results inconclusive. Mock inference is not evidence of real improvement. Provider fallback, ordering effects, trusted criteria and cooperative deadlines limit comparability. 155 regression tests passed using recovered dependencies; clean installation and live providers unverified.
## 3.3.0-beta.1 — Controlled Adaptive Execution

Configure `new AgentRuntime(agency, {adaptiveProfiles: profiles})` and pass `{adaptive: true}` to `run`. Baseline execution is unchanged. The runtime pins the current approved profile, checks the base configuration, and revalidates the profile before inference, after inference, and before tool invocation. Changed or invalid profiles fail closed at these boundaries. Guidance is advisory user-prompt data, not system instructions or tool authority. Task metadata records version and lesson IDs, not guidance text. Recalled memory context is kept outside checkpoint metadata. Run `node examples/offline-adaptive-execution.mjs` for a simulated demonstration. 151 regression tests passed with recovered dependencies on Node 22.16.0. No live provider or clean dependency installation verified. In-flight operations cannot be revoked; model outputs may repeat guidance. SDK runtime only; no automatic cognitive or legacy CLI integration.

## 3.3.0-alpha.5

- Added transactional profile history, authorized rollback and three regression tests.

## 3.3.0-alpha.4

- Added persistent host-approved adaptive profiles with evidence rechecks and four regression tests. No runtime activation or rollback.

## 3.3.0-alpha.3

- Added persistent learning validation reports, evidence rechecks and five regression tests.
- No behavioral activation or approval authority.

## 3.2.0-alpha.4

- Added persistent team-scoped shared memory with explicit read/write grants and revocation.
- Added four regression tests and an offline example.

# 3.2.0-alpha.3

- Added structured semantic and procedural memory with provenance and four regression tests.

# 3.2.0-alpha.2

- Opt-in runtime memory lifecycle, bounded recall and unverified episodic outcomes; four regression tests.

## 3.1.0-beta.2

- Added independent host-defined collaborative evaluation, failure classification and metrics.
- Added five evaluation regression tests and an offline evaluation example.

## 3.1.0-beta.1

- Added AgencySupervisor with validated team chains, mailbox handoffs, shared reservations and optional final snapshots.
- Added four integration tests and an offline team example.
- 84/84 tests passed using recovered dependencies; live providers and clean install unverified.

# 3.1.0-alpha.4 — Shared Resource Governance

- Added shared step reservations and cooperative deadlines across three SDK execution engines.
- Four new regression tests; 80/80 passed using recovered dependencies.
- No new dependencies; clean installation and live inference unverified.

# 3.1.0-alpha.3

- Added host-mediated DelegationEngine and four regression tests.

## 3.1.0-alpha.2

- Added immutable team registry, snapshot restore and bounded host-mediated mailbox.

# 3.0.0-rc.5

- Honor configured SDK runtime defaults and validate public governance authorization inputs.
- Add regression tests for both behaviors.

# 3.0.0-rc.4

- Copy and freeze agent tool scopes at registration.
- Honor configured CLI defaults when no explicit budget is supplied.
- Recheck cognitive deadline before runtime dispatch.
- Document security boundaries and release validation.

## 3.0.0-rc.1

- Add tool-free governed CLI tasks and checkpoint inspection.
- Apply cooperative duration budget across cognitive planning, execution and reflection.

## 3.0.0-beta.2

- Add optional host governance policy, cooperative elapsed-time budget, metadata audit log and checkpoint inspection.
- Add four governance tests; 53 regression tests pass with recovered dependencies.
- No automatic replay, hard interruption or legacy CLI governance.

## 3.0.0-beta.1

- Persistent blueprint and cognitive report snapshots.
- Atomic blueprint restore validation and task identifier validation.
- Integration tests.

## v3.0.0-alpha.4 — Cognitive Architecture

- Add advisory planning and reflection with host-controlled evaluation over the existing runtime.
- Add six cognitive regression tests.

## v2.4.5 — Codex bridge recovery

- Normalize supported response shapes and retry malformed responses once before issuing any tool calls from the reply.

## v2.4.4 — Agent Clean

- Add a whole-home cleanup review and apply workflow to chat.

## v2.4.3 — Codex tool approvals

- Use structured Codex responses for PromptWorks tool requests in approval mode. The inner Codex sandbox remains read-only.

## v2.4.2 — PromptWorks desktop launcher

- Install a per-user Linux desktop entry with the supplied PromptWorks icon.
- Open chat using the CLI and Node paths recorded by the latest install.

## v2.4.1 — Maintain Order review and apply

- Continue from a completed inventory into a concrete batch proposal in chat.
- Reuse the saved report with `/maintain Order review` and approve the proposed batch with `/maintain Order apply`.

## v2.4.0 — Maintain Order Protocol

- Add a local inventory and reusable planning checklist to the CLI and chat.
- Add an optional daily systemd user timer for the read-only inventory.

## v2.3.7 — Startup login discovery

- Automatically select an existing authenticated provider when the saved default is unavailable. Prefer Codex among alternatives; preserve explicit provider/model selection. Do not rewrite credentials or preferences.
- Bound Codex status probes and reject negative login messages.

# v2.3.6 — Responsive terminal layout

- Shared frame and input width budgets, compact text branding at 30 columns, responsive status, help, diff and shortcuts.
- Removed independent screen clearing during resize; Ink owns cursor positioning.
- Added width-budget regression tests.

# Prompt Works CLI v2.3.5

- Rename agent context to `PromptWorks.md` across runtime, UI, packaging and documentation.
- Preserve legacy `CLAUDE.md` as a fallback when the new file is absent; prefer the new file when both exist.

# Prompt Works CLI v2.3.4

- Implement streaming tool calls and tool-result history for OpenAI-compatible and Gemini providers.
- Add Codex JSON tool bridge with local approvals; native writes remain explicit opt-in in yolo mode.
- Enforce disabled execution and fallback settings; avoid mixing partial provider streams.
- Correct literal heredoc newline and conservative command approval.

# Prompt Works CLI v2.3.3

- Polished Anthropic UI label: active Claude now displays as `Model: anthropic: claude`.
- Renamed the user-facing connection command to `/connect claude`.
- Kept `/connect anthropic` internally/backward-compatible through provider normalization.
- Simplified the header context label to `Prompt-Works.md` while preserving CLAUDE.md context loading internally.

# v2.3.2

- Polished model presentation: Qwen3 local builds now display as `qwen3:4b-instruct` in the banner/status UI while retaining the full runtime model ID internally.
- `/connect chatgpt` now performs first-class browser authentication through the official OpenAI Codex CLI when no ChatGPT session exists, then selects and health-checks the ChatGPT provider.
- Existing Codex credentials continue to be owned/refreshed by Codex; Prompt Works does not scrape browser cookies or copy private OAuth tokens.

# v2.3.1

- Added `/connect ollama` as a first-class local connection/setup flow.
- `/connect ollama` now installs/starts Docker Ollama, pulls the configured Qwen model when missing, performs a live health check, and selects it.
- Added Ollama preflight before chat turns so an offline/missing local model produces an actionable local error instead of silently falling through to an unrelated provider response.
- Provider fallback now updates the active model shown by the UI.
- Banner connection/auth status is provider-aware; local Ollama correctly shows that login is not required.
- Replaced the plain `/help` dump with a styled Command Center panel.
- `/install-local` now also selects the installed model automatically.

# v2.3.0

- Added `chatgpt` provider backed by the official OpenAI Codex CLI.
- Added `prompt-works login --provider chatgpt` browser OAuth and `--device` device-code login.
- Added automatic installation of the official Codex CLI on Linux/macOS when the ChatGPT login path is first used.
- Added ChatGPT/Codex status reporting and provider-specific logout.
- Kept OpenAI API-key access as the separate `openai` provider.
- ChatGPT/Codex bridge defaults to a read-only sandbox to avoid bypassing Prompt Works edit approvals.
- ChatGPT credentials remain owned by Codex under `~/.codex`; Prompt Works never copies or stores those OAuth tokens.

# Prompt Works CLI 2.2.0

- Replaced JSON-backed long-term memory with SQLite at `~/.prompt-works/prompt-works.db`.
- Existing global and per-project `memory.json` files migrate automatically once and are retained as untouched legacy backups.
- Updates never ship, delete, truncate, or overwrite the operator database; installer pre-update backups include the DB/WAL/SHM files.
- SQLite schema changes run transactionally and back up an existing database before migration.
- Minimum Node.js version is now 22.5 because Prompt Works uses the built-in `node:sqlite` module.

## 2.1.1

## v2.1.3

- Fixed invalid direct dependency `commander@^12.1.2`; the published Commander 12.x release is `12.1.0`.
- Removed the corrupted bundled npm lockfile which contained multiple nonexistent package versions/tarball URLs.
- Installer now validates direct dependency ranges against the configured npm registry before installation.
- Installer regenerates `package-lock.json` from `package.json` on first install when no trusted lockfile is present.
- Recovery keeps diagnostic backups but never reuses a failed lockfile.

## v2.1.2

- Fixed a corrupted npm lockfile entry that referenced unpublished `stack-utils@2.0.7`; restored the published `2.0.6` dependency and tarball.
- Installer now retries dependency installation from a freshly regenerated lockfile when npm reports a stale/corrupt lockfile or registry 404.
- Failed dependency installs clean partial `node_modules` before retrying, while preserving the original lockfile as a diagnostic backup.

- Made `install.sh` self-healing on Manjaro/Arch: missing `curl`, `git`, Python, CA certificates, and native build tools are installed automatically with `pacman --needed`.
- Added root/sudo-aware package installation so fresh systems no longer stop with a manual dependency-install instruction.
- Hardened local Ollama setup to install required native download tools automatically on Manjaro/Arch.
- Re-running the installer remains idempotent; already-installed packages and models are skipped.

## 2.1.0

- Add full Ollama/Qwen tool calling to the interactive agent loop (`bash`, `fetch`, `search_tool`, file-edit interception, approvals, and tool results).
- Make `qwen3:4b-instruct-2507-q4_K_M` the default local model for CPU-friendly installs.
- Add provider-neutral Prompt Works system prompting so local models are no longer told they are Claude Code.
- Add idempotent Docker-backed local install with persistent model volume and `restart: unless-stopped`.
- On Manjaro/Arch, `prompt-works local install` can install Docker when missing, enable the Docker service, create/start Ollama, and pull Qwen only when absent.
- Add `docker-compose.yml` for manual/reproducible Ollama + Qwen deployment.
- Add local-provider tests for Ollama tool schema and streamed tool-call normalization.

## 2.0.8

- Prevent Anthropic network calls from hanging indefinitely while waiting for response headers.
- Recover quickly from `ERR_HTTP2_INVALID_SESSION` by retrying once on a fresh request path, then surfacing the failure.
- Treat Anthropic HTTP/2 session/network timeout failures as retryable so configured provider fallback can continue the turn.
- Bump package, CLI/TUI banner, and Claude user-agent version reporting to 2.0.8.

## 2.0.7

- Restore OAuth access-token transport to `Authorization: Bearer`; never send OAuth tokens as `x-api-key`.
- Disable Anthropic API-key fallback and API-key login mode for Claude.
- Keep installer state preservation and previous tool-history repairs.
- Synchronize package, CLI, TUI, and user-agent version reporting at 2.0.7.

## 2.0.4

- Synchronized package, CLI, and TUI version reporting.
- Removed the stale TUI banner fallback version.
- Retains the Claude OAuth rate-limit handling fixes from 2.0.3.

# prompt-works v1.5.3 changes

Two memory fixes and a small surface cleanup.

## 1. The journal is now actually injected as cross-session memory

In v1.5.0–1.5.2, `journalWatch.js` *wrote* summaries of past sessions to
`~/.prompt-works/journal.md` (on `/clear`, `/compact`, `/exit`, and
auto-compact) but nothing ever *read* those summaries back into the
system prompt. The journal was a one-way pipe — the operator could
`prompt-works journal list`, but Claude never saw the entries. So the
"cross-session context never has to be rebuilt from scratch" line in
the v1.5.0 brief was technically half-implemented.

`src/engine/journalWatch.js` now exports `buildJournalContext()`,
mirroring `buildNetworkContext()` and `buildMemoryContext()`:

- reads `journal.md`, slices the last 5 `## ` entries
- enforces a 4 000-char budget, dropping oldest entries first if needed
- returns `null` cleanly when the file doesn't exist or is empty
- emits a header explaining what the entries are (auto-stamped summaries,
  not transcripts) so Claude treats them as continuity hints and asks
  when something's ambiguous, rather than asserting from a thin summary

`src/ui/App.js` calls it from `buildContexts()` alongside the existing
memory + network + CLAUDE.md blocks. The wire shape doesn't change —
the OAuth identity is still system block 0 and tool definitions still
follow — the journal just slots in after the network context.

This is the actual reason `/remember` "seemed to work" but cross-session
memory "didn't" — `/remember` writes to `memory.json` (which *was*
injected); the journal-stamped activity from past sessions never made
the trip back.

## 2. memory.json writes are now atomic + structuredClone fallbacks

Two latent bugs in `src/engine/memory.js`, both already understood and
fixed in `src/engine/network.js` — the patterns just hadn't been ported
across. The note in network.js's `safeReadJson` actually flags the same
trap: shallow-spread fallbacks alias nested arrays.

- **Atomic writes.** `safeWriteJson` now writes to `path.tmp.<pid>.<ts>`
  and `renameSync`s into place. Previously, Ctrl+C mid-`/remember`
  could leave a half-written `memory.json`; next start, the JSON.parse
  would throw, `safeReadJson` would fall back to defaults, and every
  preference and fact would silently vanish on the next save.
- **structuredClone of the fallback.** Spreading
  `DEFAULT_GLOBAL`/`DEFAULT_PROJECT` shared the inner array references
  across calls. Anything that wrote with `.push()` would have mutated
  the constant — none of the current callers do (they use spread), but
  any future contributor adding a `.push` would have hit it.

## 3. The `pw` short alias is gone

`package.json`'s `bin` field used to publish both `prompt-works` and
`pw`. Two names for one binary added zero capability and a real cost:
every new contributor had to learn that both worked and pick one,
docs ended up using a mix, and `pw` collided with the (separate)
`pwsh` PowerShell binary on machines that have it.

- `package.json` `bin` now exposes only `prompt-works`.
- `README.md`, `CLAUDE.md`, `INSTALL_AND_VIEW_GRAPHICS.md`, and
  `docs/CLAUDE_SEARCH_TOOL.md` rewritten to use `prompt-works …`.
- `install.sh` sweeps the old `pw` symlink out of the npm-global bin
  dir (and `~/.npm-global/bin`, `~/.local/bin`, `/usr/local/bin` as
  fallbacks) on upgrade. `npm link` alone doesn't clean it up, since
  it only manages bins currently listed in `package.json`.

Internal identifiers that happen to start with `pw-` (the tmp dir
`pw-bash/`, the edit-apply suffix `.pw-tmp`, and the historical
sidecar tool names `pwsh`/`pw-journal-watch`/`pw-network` that the
v1.5.0 installer cleans up) are unchanged — they're internal and
renaming them would invalidate state from prior versions.

## 4. Dead top-level `search/` folder removed

The repo shipped two unrelated "search" things:

- `src/search/agents.js` — the actual search implementation used by
  the `prompt-works search` command and the model's `search_tool`.
  Imported by `src/engine/turn.js` and `src/commands/search.js`.
- `search/search.py` — a standalone Python DDG-+-Google-CSE script.
  Not imported anywhere, not shelled out to, not mentioned in any
  doc, package script, or installer step. The only reference to its
  filename was inside its own docstring.

The Python script was a leftover from before the JS agents existed.
Deleted to remove the ambiguity — anyone grepping for "search" in
the tree was previously seeing both and wondering which one drives
the tool. The model-side `search_tool` is unchanged: definition in
`src/exec/tool.js`, dispatch in `src/engine/turn.js:114`, agents in
`src/search/agents.js`. The CLI command is unchanged too.

## Files changed

| status   | path                                | what                                                                    |
|----------|-------------------------------------|-------------------------------------------------------------------------|
| modified | `package.json`                      | 1.5.2 → 1.5.3; bin alias `pw` removed; description note                 |
| modified | `src/engine/journalWatch.js`        | new `buildJournalContext()` reader                                      |
| modified | `src/engine/memory.js`              | atomic writes; structuredClone fallback                                 |
| modified | `src/ui/App.js`                     | import + call `buildJournalContext()` in `buildContexts()`              |
| modified | `install.sh`                        | sweep legacy `pw` symlink from npm-global bin                           |
| modified | `README.md`                         | `pw` → `prompt-works`                                                   |
| modified | `CLAUDE.md`                         | `pw` → `prompt-works`                                                   |
| modified | `INSTALL_AND_VIEW_GRAPHICS.md`      | `pw` → `prompt-works`                                                   |
| modified | `docs/CLAUDE_SEARCH_TOOL.md`        | `pw` → `prompt-works`                                                   |
| modified | `src/auth/store.js`                 | comment update                                                          |
| modified | `src/commands/logout.js`            | comment update                                                          |
| removed  | `search/search.py`                  | dead Python script, no callers                                          |
| removed  | `search/` (directory)               | empty after the above                                                   |
| modified | `CHANGES.md`                        | this entry                                                              |

## Preserved (must-not-break list)

- **OAuth fingerprint check.** `CLAUDE_CODE_IDENTITY` is still the first
  system block; the journal context is appended after the network
  context, well past the fingerprint.
- **memory.json on-disk shape.** Same JSON schema — `{persona, preferences}`
  globally, `{facts}` per-project. No migration needed.
- **journal.md format.** `buildJournalContext` reads what
  `stampSessionIfNew` writes. No format change either side.
- **Tool wire format.** `bash`, `fetch`, `search_tool` definitions are
  byte-identical to v1.5.2.
- **Session resume.** `--resume <id>` still rehydrates the full wire
  history; journal injection sits alongside it, not in place of it.

---

# prompt-works v1.5.0 changes

The features from the previous sidecar install (`~/.prompt-works/upgrade/`)
are now built into the CLI itself. The installer cleans up the old sidecar
on first run — your data (sessions, journal.md, network.json) is preserved.

## Tier 1 (the upgrade-brief asks)

### bash tool — bigger, longer, persistent

`src/exec/bash.js` was rewritten in place. Same `classify()` safety
contract, same DENY patterns, same audit-log line format. New defaults:

| field           | v1.4.3 | v1.5.0   | cap     |
|-----------------|--------|----------|---------|
| timeout         | 30 s   | 60 s     | 600 s   |
| output limit    | 8 KB   | 64 KB    | 4 MB    |

New optional fields on every bash call:

- **`timeout`** (integer seconds) — per-call override
- **`output_limit`** (bytes) — per-call override
- **`output_mode`** — `'inline'` (default), `'head_tail'`, or `'tmpfile'`.
  `'tmpfile'` spills the full stream to `/tmp/pw-bash/pw-bash-<id>.{out,err}`
  and returns the path + first 8 KB inline. The model can read the path
  later if it needs more.
- **`session`** — name an arbitrary string. Subsequent bash calls with the
  same session share cwd, env vars, and venv state. Implemented in
  `src/exec/pwsh.js` (new file) as an in-process session manager — no
  daemon, no socket, sessions live as child processes for the lifetime
  of the chat REPL. Idle TTL 30 min, hard cap 32 sessions, oldest-idle
  reaped first.

The model's tool schema (in `src/exec/tool.js`) advertises these as
optional fields; v1.4.3-style calls that pass only `command` still work
identically. The OAuth identity block is unchanged — the protocol
appendix that mentions the new fields lives in a separate system block.

### `fetch` tool — proper HTTP

New tool in `src/exec/fetch.js`, registered in `tool.js`, dispatched
from `engine/turn.js`. Built on Node 22's native fetch (undici, no
dependency added).

```
{ "url": "https://api.example.com/data",
  "method": "POST",
  "headers": { "authorization": "Bearer ..." },
  "body": { ... },              // object → JSON + Content-Type
  "timeout": 30,
  "body_mode": "auto" }         // auto | json | text | binary | head
```

Returns `{ ok, status, status_text, headers, content_type, body,
body_mode, bytes, redirected, final_url, duration_ms }`.

## Cross-session memory (from the cassius port)

### Network state — `~/.prompt-works/network.json`

`src/engine/network.js` (new). Every bash command claude runs is
parsed for network targets (ssh/scp/sftp/rsync/ssh-copy-id/curl/wget/
ping/nmap/traceroute/mtr/nc/ncat) and the targets recorded with
last-seen, last-result (`ok` / `fail` / `unknown`), and provenance
(`auto` / `manual`).

- 500-host cap, 30-day freshness window
- manual entries protected from eviction
- atomic writes (tmpfile + rename) — survives mid-write crash
- known hosts injected into the system prompt as a context block on
  every turn (so the model can reference "the pi at array@..." across
  sessions without the operator restating it)

CLI surface:
```
prompt-works network list [filter] [--all] [--json]
prompt-works network add <host> [--port N] [--user U] [--key K] [--tag T] [--note ...]
prompt-works network tag <host|id> <tags...>
prompt-works network forget <host|id|all> [-y]
prompt-works network ingest [--limit N]
prompt-works network path
```

`ingest` walks `~/.prompt-works/history` plus every `sessions/*.json`,
replays the bash commands, and seeds the store. The installer runs
this once at the end of `bash install.sh`.

### Journal auto-stamper

`src/engine/journalWatch.js` (new). Hooks into the chat REPL's
lifecycle in `src/ui/App.js` — when a session is about to lose state
(via `/clear`, `/compact`, `/exit`, or auto-compact), the watcher
appends an `(auto)`-tagged summary to `~/.prompt-works/journal.md`:

```markdown
## 2026-05-11 09:42 (auto)
_from session 20260511-091245 — 37 turns_

- topics: "deploy nova-cinema to pi"; "fix parseTitleYear"
- files: ~/homelab/nova-cinema/server.js, public/index.html
- commands: ssh array@pi 'docker ps' ; rsync -av ./public/ pi:...

_ops-log this entry to promote it past the auto tag._
```

Auto entries never edit operator entries. The `(auto)` tag is the
marker so you can `grep '(auto)'` to find them. State tracked in
`~/.prompt-works/journal-watch.state.json` so the same session never
gets stamped twice.

CLI surface:
```
prompt-works journal list                  # last 5 entry headers
prompt-works journal scan                  # backfill any unsaved sessions
prompt-works journal path
```

## New top-level command: `prompt-works status`

One-glance dashboard: journal entry count + last 3 headers, session
count + newest age, network store totals + manual count. `--json`
mode for machine-readable.

## Installer changes

`install.sh` keeps its single-command shape. New steps at the end:

1. **Cleanup of the previous sidecar install** at `~/.prompt-works/upgrade/`
   if present — those features are now built-in, so the sidecar is
   redundant. Stops the systemd user units (`pwsh.service`,
   `pw-journal-watch.service`), removes the shim binaries from
   `~/.local/bin/`, and deletes the upgrade dir. Your **data is left
   alone** — journal.md, sessions/, network.json, memory.json all
   stay put.

2. **First-run ingest** of `~/.prompt-works/history` + `sessions/`
   into `network.json` so existing operator activity is captured
   retroactively.

3. **First-run journal scan** to stamp any sessions that ended
   without a graceful exit before the upgrade.

All three steps are idempotent. Re-running `bash install.sh` is safe.

## Files changed

| status   | path                                | what                                                          |
|----------|-------------------------------------|---------------------------------------------------------------|
| modified | `package.json`                      | version 1.4.3 → 1.5.0; description                            |
| rewritten| `src/exec/bash.js`                  | 60 s / 64 KB defaults; output_mode; session routing           |
| new      | `src/exec/pwsh.js`                  | in-process persistent shell session manager                   |
| new      | `src/exec/fetch.js`                 | HTTP fetch tool                                               |
| rewritten| `src/exec/tool.js`                  | extended BASH_TOOL schema + FETCH_TOOL; appendix update       |
| modified | `src/engine/turn.js`                | fetch dispatch; thread new bash params; richer result header  |
| new      | `src/engine/network.js`             | network state observer + store (cassius port)                 |
| new      | `src/engine/journalWatch.js`        | journal auto-stamper                                          |
| modified | `src/ui/App.js`                     | network context injection; stamp on /clear /compact /exit     |
| new      | `src/commands/network.js`           | `prompt-works network …`                                      |
| new      | `src/commands/journal.js`           | `prompt-works journal …`                                      |
| new      | `src/commands/status.js`            | `prompt-works status`                                         |
| modified | `src/cli.js`                        | wire the three new command trees                              |
| modified | `install.sh`                        | sidecar cleanup + first-run ingest + journal scan             |
| modified | `README.md`                         | v1.5.0 feature list + install instructions                    |

## Preserved (per the upgrade brief's "must not break" list)

- **OAuth fingerprint check** — the CLAUDE_CODE_IDENTITY system block
  is unchanged; new protocol notes sit in a separate block.
- **ops-log / journal.md pattern** — auto-stamper only appends with
  the `(auto)` tag, never edits manual entries.
- **Persona system** — untouched; new contexts (network state) sit
  alongside the memory context, not replacing it.
- **Diff-preview before apply** — heredoc/echo/sed detection in
  `edit/detect.js` and the diff approval UI are unmodified.
- **Parallel tool calls** — every new tool is async/await with no
  shared mutable state outside `network.json` (which uses atomic
  rename), so concurrent dispatch is safe.
- **Fork-friendly structure** — single npm package, no bundler, no
  transpile step. New files follow the same import style and folder
  conventions as the existing tree.
- **Audit log format** — `~/.prompt-works/exec.log` line shape
  unchanged; new fields (`duration_ms`, `session`) are appended to
  the same JSON object, so existing log parsers see them as extra
  keys to ignore.

## How to upgrade

```bash
unzip prompt-works-v1_5_0-<timestamp>.zip
cd prompt-works-v1_5_0
bash install.sh
```

The installer:
1. installs Node 22 via nvm if needed
2. runs `npm install`
3. runs `npm link` to put `prompt-works` and `pw` on your PATH
4. cleans up the old sidecar (if installed)
5. seeds network state from your existing history + sessions
6. scans existing sessions for journal stamps

Then:
```bash
prompt-works status        # see what landed
prompt-works network list  # hosts learned from your history
prompt-works journal list  # last journal entries
prompt-works chat          # business as usual
```

## 2.0.3

- Fixed Claude OAuth false rate-limit failures by refreshing stale OAuth tokens after a 401 and replaying the request once.
- Added OAuth request pacing to prevent bursts from tool-heavy turns.
- Added bounded retries for 429, 529, transient 5xx, and network failures while respecting Anthropic retry headers.
- No API key is required; Claude Pro/Max OAuth remains supported.

## 2.0.5
- Repair interrupted Claude tool-call history by inserting a matching `tool_result` for every `tool_use` in the immediately following user message.
- Remove orphaned/duplicate tool results before requests, preventing persistent HTTP 400 loops after session resume.
- Save session JSON atomically to prevent partially written conversation histories.
- Preserve `~/.prompt-works` credentials, memory, history, sessions, network state, and undo data in a timestamped pre-install backup. The installer never modifies `~/.ssh`.
- Synchronize package, CLI, and TUI version reporting at 2.0.5.

## 2.0.6

- Fix Claude Max/Pro OAuth transport after Anthropic's 2026 authentication change by sending OAuth tokens via `x-api-key` while retaining Claude Code beta and identity headers.
- Report network failures as connectivity errors instead of misleading rate-limit/provider failures.
- Label subscription authentication as `Claude OAuth` in the TUI.
- Synchronize package, CLI, and TUI version reporting at 2.0.6.
- Preserve all existing `~/.prompt-works` state and leave `~/.ssh` untouched during installation.

## 3.0.0-alpha.3 — Agent Factory
- Versioned immutable blueprints, unique instances, host-controlled tool scope and instance save/restore.
- Three new factory tests; targeted SDK/runtime/factory suite passed (11 tests). Full suite not verified with a clean dependency installation because the offline npm cache lacks yoga-layout.

## 3.0.0-rc.2
- Add local provider diagnostics and doctor CLI command.
- Validate recovery states and cognitive runtime options.
- Include offline cognitive SDK example; 58 tests passed with recovered dependencies.

## 3.0.0-rc.3

- Added validated host configuration, configured runtime SDK and CLI --config option.
- Added three configuration tests; 61/61 passed with recovered dependencies.
- Clean install and live provider validation remain outstanding.

## 3.1.0-alpha.1

Experimental sequential orchestration, four regression tests (68 passing). Existing dependencies reused; live inference and clean installation unverified.

## 3.1.0-rc.1 — Collaborative release validation

- Reject inconsistent completed collaborative reports before evaluation.
- Recheck cancellation and shared deadline at supervisor completion.
- Add four end-to-end and negative regression tests (93 passing).

## 3.2.0-alpha.1

Persistent agent memory foundation; 4 new regression tests, feature matrix evidence updated.


## v3.2.0-alpha.5 — Memory Retrieval & Embeddings

Added `MemoryRetriever({file, provider})` with a host-supplied `{id, dimensions, embed(text, {signal})}` adapter. Call `await retriever.search(memoryHandle, {query, limit, candidates, keywordWeight, signal})` and close with `retriever.close()`. Ranks at most 100 recent authorized records using cosine similarity and keyword overlap. Persistent cache is keyed by model ID, dimensions and record/content digest. Use a new model ID when embedding behavior changes. Shared permissions are rechecked after asynchronous embedding. Run `node examples/offline-retrieval.mjs`. Four new tests; 113 passing with recovered dependencies. No built-in local/cloud adapters, automatic runtime integration, cache eviction or secure deletion; vectors may retain sensitive information and cloud adapters may transmit memory content. Cancellation is cooperative. Next: Experience Engine.

## v3.2.0-beta.1 — Experience Engine

`ExperienceEngine(cognitiveEngine, memoryStore)` runs the cognitive cycle and persists accepted/rejected evaluation evidence in a separate `experience` memory category. `run(agent, objective, options)` returns `{report, experience}`; `recall(agent, {query, limit})` returns accepted records from up to 100 matching records. Reflections remain advisory and unverified. Cancelled, failed and exhausted runs are not recorded. Host code is trusted: `rememberExperience` is not a cryptographic provenance boundary. Records are bounded, may truncate objective/answer/reflection, and oversized serialized evidence fails explicitly. No automatic adaptation or runtime recall is enabled. Storage failures propagate after execution. See `examples/offline-experience.mjs` and `test/experience.test.js`.

## v3.2.0-beta.2 — Memory Governance & Consolidation

`MemoryGovernance({file})` opens an existing trusted SQLite database. Use `preview({scope: 'private', owner: 'developer', retentionDays: {working: 7}, deduplicate: true})` and explicitly call `apply(plan, {confirm: true})` after reviewing the immutable ID-only preview. Shared scope uses team ID as owner and `retentionDays: {shared: 30}`. No expiration is enabled by default. Exact episodic duplicates only are consolidated; evaluated experiences are preserved unless explicitly selected by retention policy. Run maintenance only while agents are idle. Apply is transactional, rejects stale selected records and removes matching vector entries in the same database. Separate caches, previously orphaned vectors, ordinary forget calls, secure erasure, automatic scheduling and cross-process authorization are not covered. Trusted host administration only, not an agent tool. Maximum 10,000 records per scope and 1,000 deletions per preview. Run `node examples/offline-memory-governance.mjs`. Five new tests; 123 passing with recovered dependencies. Next: Persistent Intelligence Validation.

## v3.2.0-rc.1 — Persistent Intelligence Validation

Private memory `forget(id)` now transactionally removes associated cached vectors in the same database, preserving owner checks. Accepted experience recall rejects malformed evidence, missing task identities and duplicate or missing check IDs. Three integration tests cover cognitive execution, reopening, retrieval, deletion, rollback and evidence validation. All 126 tests passed using recovered dependencies on Node 22.16.0. No new dependencies. Separate caches, previously orphaned vectors, secure erasure, cryptographic provenance, live provider testing and clean installation remain outstanding. Maintenance requires trusted host coordination. Next experimental development phase: v3.3 Adaptive Intelligence; this RC is not a stable release.


## v3.3.0-alpha.1 — Learning Engine

`LearningEngine(experience).propose(agent, {query, limit, analyze, signal})` recalls accepted owner-scoped evidence and calls a trusted host analyzer with a copy. The analyzer returns up to ten `{lesson, evidenceIds}` candidates. Proposals are immutable, unverified, in-memory only, and never applied automatically. Evidence is rechecked after analysis. Cancellation is cooperative; no analyzer timeout, model training, permission changes or cryptographic provenance. Run `node examples/offline-learning.mjs` and `node --test test/learning.test.js`. Full regression: 131/131 using recovered dependencies; clean install and live providers unverified. Next: persistent lesson registry and lifecycle.

## v3.3.0-alpha.2 — Lesson Engine

`LessonEngine(experience, {file})` stores unverified proposals in SQLite. `register(agent, proposal, {previousId})` checks accepted evidence in the latest 100 recalled experiences, rejects exact duplicate text and evidence sets, and creates a new immutable version with its own ID. `get(agent,id)`, `list(agent,{status,limit})`, `retire(agent,id,{confirm:true})`, and `close()` provide host-mediated management. Only proposed and retired states exist; validation and activation are not supported. Older versions remain proposed until explicitly retired. Evidence may disappear after registration; records are historical references, not proof of current validity. Trusted host identity is not authentication. No automatic behavior changes. Run `node examples/offline-lessons.mjs`.

## 3.4.0-beta.2 — Consolidated Generative Agency

`GeneratedAgents(agency, runtime, {file, allowedParents, allowedTools, maxChildren, maxSteps, maxDurationMs, capabilityRegistry, specializations, sharedBudget})` provides a trusted-host SQLite authorization ledger. Submit a proposal, explicitly create or reject it, run or evaluate active children, and retire them. `SpecializationRegistry.register({id,instructions})` defines host role guidance. See `examples/offline-generated-agents.mjs` and `test/generated-agents.test.js`.

Default-deny parent/tool policy; lifetime creation quota includes failed and retired reservations. Generated execution is tool-free through this wrapper. Ledger survives restart but child registry identities are not automatically restored. Retirement blocks wrapper calls, not direct SDK calls or in-flight work. Factory side effects and ledger commits are not atomic; interrupted reservations are not replayed. Host identity and local database are trusted; audit is not tamper-proof. Evaluation is cooperative, not a hard timeout; optional shared budget covers runtime only. No live provider or clean dependency installation validation. Seven new tests, 174 total passed using recovered dependencies.


## 3.5.0-alpha.4 — Research toolkit

Explicit generated-agent restoration (`restore(id,{confirm:true})`) revalidates current creation policy and preserves identity. `BenchmarkRegistry`, `ExperimentEngine`, `ResearchRegistry` and `researchMetrics` provide host-defined versioned suites, repeated tool-free runs, shared step/time budgets, descriptive metrics and snapshot comparisons. Run `node examples/offline-research.mjs`. Five new tests; 179 total passing. Feature classifications unchanged. No autonomy score or statistical inference; callback implementations and resolved model versions are not fingerprinted. Direct SDK execution bypasses generated-agent retirement; research snapshots are trusted plaintext. Clean install and live provider tests remain outstanding.

## 3.7.0-alpha.1 — Provider and Tool Engine

`ProviderRouter(agency)` registers host-declared routes with capability labels and optional USD rates per million tokens. `probe(id, check)` records host-supplied availability and latency; `run(agent,prompt,{required})` selects eligible routes and records normalized usage. Existing provider fallback can select a different model; `matched` identifies this and pricing is omitted. Routing is advisory, not a capability enforcement boundary. Health and usage are in memory; no automatic polling or failed-request accounting. `ToolPlugins(agency)` registers trusted host tool bundles without granting permissions. `mcpTool(client,{id,remoteName,validate})` adapts an already initialized client to a registered tool; no MCP transport, discovery, handshake or server implementation. Run `node examples/offline-provider-tools.mjs`. Five new tests, 184 total passed with recovered dependencies; live providers and real MCP interoperability unverified. Original feature classifications unchanged.

## v3.9.0-alpha.1 — Developer Toolkit and Workflows

SDK exports: `indexProject(root, {maxFiles})`, `DeveloperToolkit(runtime).analyze(agent, mode, source, options)`, `scaffoldProject(parent, name, {confirm:true})`, `WorkflowEngine(runtime, {store}).run(stages, options)`. Stages require id, agent, objective and maxSteps; optional dependsOn references earlier stages, when is success or always, approval requires a host callback returning true, retries is 0–2. Total worst-case step allocation is checked before execution. Workflows are sequential and tool-free; reports optionally use SnapshotStore. Run `node examples/offline-developer-workflows.mjs`. Indexing is metadata and declared npm dependencies only; trusted local paths, not a sandbox. Scaffolding uses one fixed template and may leave partial files on I/O failure. Developer output is advisory. No YAML, event scheduling, automatic recovery or live provider validation. 190 tests passed with recovered dependencies.


## 3.11.0-alpha.1

Initial knowledge retrieval, RAG context, embedding adapter, protocols and skills. Five new tests; 195 passing.


## v3.13.0-alpha.1 — Security and Observability

Initial SDK controls in `src/agency/security-observability.js`: SecurityPolicy (opt-in runtime agent allowlist), ProjectReader (bounded read-only access for trusted static trees), UsageBudget (manual conservative token/microUSD reservations), TraceCollector (bounded metadata buffer), securityDiagnostics (configuration inventory). Run `node examples/offline-security.mjs` and `node --test test/security-observability.test.js`. 200 tests passed with recovered dependencies on Node 22.16.0. No OS sandbox, hard provider spending enforcement, tamper-proof tracing, or independent security review. Filesystem checks do not protect against concurrent path replacement or hardlinks; do not use for hostile trees. Existing direct SDK and legacy CLI paths are not governed by these opt-in controls. Original feature classifications unchanged.

## v3.15.0-alpha.1 — Framework integration

`createIntegratedAgency(config, {manager, onEvent, queue})` composes the existing configured runtime with a bounded in-memory `TaskQueue`. `createAgencyServer(queue,{token})` exposes authenticated loopback-only POST /tasks, GET /tasks/:id and DELETE /tasks/:id (cancellation). Tasks are tool-free; a single trusted bearer credential grants access to all jobs. Generate a random token with node:crypto. Queue capacity includes completed jobs; host `remove(id)` releases terminal entries. Cancellation is cooperative; no durable queue, remote TLS, tenant isolation or automatic recovery. TypeScript declarations cover the `@prompt-works/agency/integration` subpath only, not the entire SDK. Run `node examples/offline-framework.mjs` and `node --test test/framework-integration.test.js`. The four new tests cover integration, queue bounds, cancellation and HTTP authorization. Full 131-feature audit remains outstanding.

## 4.1.0-alpha.1 — Studio and editor integration
Run `npm run studio -- --offline`, open http://127.0.0.1:8765 and enter the session token printed locally. Studio exposes agent IDs, task submission/status/cancellation/removal, trace counters and host-supplied workflow summaries. VS Code extension source is in extensions/vscode; set agency.port to the local Studio port. No browser or VS Code host validation yet. Workflow reports require an explicit host callback; no automatic workflow discovery. Local trusted bearer session only. Feature classifications retained pending full audit.


## 4.2.0-alpha.1 — Audit baseline

See [docs/FEATURE-AUDIT-4.2.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/FEATURE-AUDIT-4.2.md) and [docs/INTEGRATION-AUDIT-4.2.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/INTEGRATION-AUDIT-4.2.md). Targeted source reassessment and completion gates; no runtime changes.

## v4.3.0-alpha.1 — Unified Agency Foundation

`createFoundation(config, options)` composes a shared Agency, governed gateway, queue, traces, factory, teams, capabilities, protocols, skills, workflows, developer toolkit and orchestrator. Default agent allowlist: assistant, developer, reviewer; custom identities must be explicitly listed by the trusted host. `close()` rejects new gateway work, requests cancellation, closes owned HTTP servers and waits for active calls. Run `node examples/offline-foundation.mjs`.

This is opt-in composition, not a mandatory security boundary. Direct Agency calls and legacy CLI remain separate; persistent memory, generated-agent lifecycle, Studio and other engines are not yet integrated. Shutdown is cooperative and can wait indefinitely for a non-returning provider. No new feature-matrix classifications are claimed.

### v4.4.0-alpha.1 — Durable lifecycle
Opt-in `createFoundation(config, { lifecycleFile, queueFile })` initializes SQLite-backed lifecycle and task records. `services.lifecycle.create`, `transition`, `enroll`, `list` manage identities; `services.planner.propose` and `execute` separate model planning from explicit host approval. Queue `inspect` and `retry(id,{confirm:true})` create a new linked task, never resume an old action. Use one trusted process per database. Plaintext storage; no automatic replay, no OS isolation, no automatic generated-agent ledger synchronization. Existing CLI and separate Agency instances are unaffected. In-flight operations cannot be forcibly stopped. Initial feature classifications retained pending validation.

## v4.5.0-alpha.1 — Security & resource enforcement

Optional Foundation `inferenceBudget` integrates `InferenceBudget` with every Agency.run call on that instance. Trusted synchronous estimates reserve positive token counts and integer microUSD before inference; unknown or excessive reported token usage locks subsequent calls. Reservations are not refunds or actual billing limits; provider retries and fallback can exceed estimates. Concurrent in-flight requests cannot be revoked. `IsolationGateway` requires a host-supplied backend and fails closed otherwise; it does not implement or certify OS isolation. `workspaceReadTool` wraps ProjectReader for trusted static trees; registration and host/agent/task permissions remain explicit. Runtime tool calls recheck lifecycle after asynchronous validation. Direct trusted host tool calls and legacy CLI remain separate. Five new regression tests; 219 total passed using recovered dependencies. No live provider, OS sandbox, clean install or independent security verification. Feature classifications unchanged.


### 4.6.0-alpha.1
Initial database records, browser/LSP adapters, restricted YAML and host-dispatched workflow events. See docs/AGENCY.md. Full browser/LSP integration and general YAML remain outstanding.

## 5.0.0-alpha.1 — Ground Zerro research composition

See `docs/GROUND-ZERRO.md` for the integrated research SDK and limitations. Feature classifications unchanged; integration is experimental.

## 5.7.0-alpha.1

Security completion increment: scoped secrets and workspace grants, explicit Foundation tool profiles, failed inference budget locking and reservation identity validation. Five new tests; 234 passed. Acceptance remains pending.


## v5.8.0-alpha.1 — Core graph execution

`foundation.services.graph` (or `new TaskGraph(gateway, {store})`) validates bounded dependency graphs, proposes model-generated plans, and executes host-approved tool-free stages in concurrent batches (1–8). Use `run(stages, {confirm:true, maxSteps:20, concurrency:2})`; each stage has `id`, `agent`, `objective`, `maxSteps`, and optional `dependsOn`. Supply `graphStore: new SnapshotStore(directory)` to create inspection-only checkpoints. `inspect(snapshotId)` identifies uncertain running stages; no automatic replay or resumption. Graph scheduling is separate from the durable queue and delegation ledger. Planning inference is outside stage allocations. Deadlines are cooperative; snapshots contain plaintext objectives and answers. All acceptance classifications remain pending. Five new graph tests passed; full suite 239/239 using recovered dependencies.

## 5.9.0-alpha.1 — Agent directory and Studio

Eight-milestone batches replace five. AgentDirectory supports durable tool-free proposals, explicit approval/rejection, lineage, scoped host-mediated messaging, inbox execution and graph planning. parseAgentDefinition supports JSON and restricted flat YAML. Studio supports `npm run studio -- --offline --persistent` with lifecycle state and durable queue. Directory is host-owned and must be closed before Foundation shutdown; not automatically integrated with Ground Zerro. Roles are proposal metadata, not permissions. Cross-database approval is not atomic; creating/uncertain records require manual inspection. No browser UI validation or live providers; 247 regression tests passed using recovered dependencies. Feature acceptance remains pending.


### v5.10.0-alpha.1 — Provider Intelligence

`ProviderIntelligence(agency, {file})` is an opt-in host service. Register explicit routes with id, provider, model, capabilities and optional USD per million token rates. `prefer(agent, route)` sets a session preference; `probe(id, check)` records host-provided health; `run(agent, prompt, {required, fallback})` uses exact provider requests and optionally retries eligible routes on selected HTTP statuses. `metrics()` aggregates SQLite attempt records; unknown costs remain null and totals cover priced attempts only. `diagnostics()` exposes route metadata. Call `close()` after use. Studio accepts an optional `providerIntelligence` instance for read-only diagnostics. Existing runtime and CLI routing are unchanged. Route declarations and health are host assertions; preferences and health are session-local. No live provider or browser verification; eight new tests passed, 255 total. Requirements 04.08–04.11 remain pending acceptance.

## 5.11.0-alpha.1 — Tool integration
`ToolEngine(agency)` registers host-approved flat schemas and tools, invokes through existing agent permissions, discovers allowlisted MCP inventory, imports explicitly selected MCP tools, exposes transport-neutral MCP handlers, and binds read-only database/browser adapters. `objectSchema({key:"string"})` constructs a supported schema. Studio accepts optional `toolEngine` for read-only inventory. No MCP transport, plugin filesystem discovery, actual browser backend, full JSON Schema, or automatic Studio wiring is supplied. Eight new tests; 263 passing with recovered dependencies. Formal acceptance remains pending.

## 5.12.0-alpha.1 — Persistent Intelligence
`MemoryEngine(agency, teams, {directory, provider, guard, retention})` composes private and shared memory, hybrid retrieval and retention in one SQLite file. Use `forAgent(id)` or `forMember(team,id)` for guarded handles, and `search(id,{query,hybrid:true})` for optional embedding retrieval. `ollamaEmbeddings({model,dimensions})` uses the fixed local Ollama endpoint; model installation and live service are required. Shared grants remain explicit and session-local. `maintain()` previews configured retention rules; `maintain({confirm:true})` recomputes and applies them, without a background scheduler. Duplicate deletion now checks the surviving anchor inside the transaction. Ground Zerro owns the composed engine and exposes `memoryEngine` alongside existing memory, experience and adaptive services; raw trusted-host interfaces remain available. Persistent Studio automatically displays recent per-agent record counts (up to 100 records per agent), not content. Studio does not automatically record task memory. Eight new tests passed, 271 total using recovered dependencies. Live Ollama, clean installation, browser rendering and independent security review remain unverified. No formal feature acceptance changes.
