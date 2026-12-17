# Agency Foundation security boundaries

The host application, registered tool implementations, configuration files and storage directories must be trusted. Model output and tool observations are untrusted data. Runtime tool calls require host, task and (when specified) agent permission; tool validators must enforce input constraints. The legacy CLI is not covered by these SDK runtime controls.

Duration and cancellation checks are cooperative, not hard process limits. No OS sandbox, token or financial quota is provided. Checkpoints and snapshots are plaintext; audit logs are not tamper-proof. Restrict filesystem access and avoid secrets in objectives and tool results. Never automatically replay pending operations: a pending checkpoint may represent an operation that already happened.

Provider diagnostics check configuration only. Live inference, clean dependency installation and independent security review remain release gates. Do not deploy this candidate with untrusted tools or unrestricted system access.


## v3.13.0-alpha.1 — Security and Observability

Initial SDK controls in `src/agency/security-observability.js`: SecurityPolicy (opt-in runtime agent allowlist), ProjectReader (bounded read-only access for trusted static trees), UsageBudget (manual conservative token/microUSD reservations), TraceCollector (bounded metadata buffer), securityDiagnostics (configuration inventory). Run `node examples/offline-security.mjs` and `node --test test/security-observability.test.js`. 200 tests passed with recovered dependencies on Node 22.16.0. No OS sandbox, hard provider spending enforcement, tamper-proof tracing, or independent security review. Filesystem checks do not protect against concurrent path replacement or hardlinks; do not use for hostile trees. Existing direct SDK and legacy CLI paths are not governed by these opt-in controls. Original feature classifications unchanged.

## v4.5.0-alpha.1 — Security & resource enforcement

Optional Foundation `inferenceBudget` integrates `InferenceBudget` with every Agency.run call on that instance. Trusted synchronous estimates reserve positive token counts and integer microUSD before inference; unknown or excessive reported token usage locks subsequent calls. Reservations are not refunds or actual billing limits; provider retries and fallback can exceed estimates. Concurrent in-flight requests cannot be revoked. `IsolationGateway` requires a host-supplied backend and fails closed otherwise; it does not implement or certify OS isolation. `workspaceReadTool` wraps ProjectReader for trusted static trees; registration and host/agent/task permissions remain explicit. Runtime tool calls recheck lifecycle after asynchronous validation. Direct trusted host tool calls and legacy CLI remain separate. Five new regression tests; 219 total passed using recovered dependencies. No live provider, OS sandbox, clean install or independent security verification. Feature classifications unchanged.

### 5.7 security controls

`SecretBroker` is a trusted host-only in-memory credential broker. Service identifiers are host assertions, not authentication. Consumers can retain or disclose secrets; revocation cannot recall them. Never register the broker as a model tool. `ScopedWorkspace(root,{paths})` restricts reads to exact relative paths, using ProjectReader; it is not safe against concurrent hostile filesystem changes or hardlink aliases. Foundation requires explicit agent tool profiles; standalone Agency can opt in via `requireToolProfiles()`. Host-only calls without agent remain trusted. Inference failures lock configured InferenceBudget; reservations are conservative, not billing guarantees. No OS isolation backend was verified.

## 5.21 operating limits

Keep the research directory private and local. Use one trusted host. Back up only after shutdown. ProjectEditor assumes trusted parent directories and cannot prevent concurrent filesystem substitution. Review every proposed edit and generated test before execution. Browser read requires a host-controlled origin policy and independent network egress controls. Never grant untrusted callers authority to configure routes, origins or confirmations. See [docs/RELEASE-5.21.0-alpha.1.md](https://github.com/Array-DB/prompt-works-agency/blob/90cb548f28232a372993996cc20b1de158b9504e/docs/RELEASE-5.21.0-alpha.1.md) for outstanding checks.

## 5.23 cancellation boundaries

Cancellation cannot undo prior writes, remote requests or detached work. Linux cancellation terminates the dedicated Bash process group immediately. A cancelled named shell loses its session state. Windows direct-child termination has no verified process-tree guarantee. An external handler must honor its signal. Never treat a discarded response as proof that no effect occurred. The shared dispatcher does not sandbox commands or restrict outbound destinations. Keep execution off for untrusted inputs.

## 5.24 operational limits

Use private, local, trusted project and home directories. Undo files and interrupted edit records contain plaintext before and after images. Restrict backups accordingly. Concurrent uncooperative filesystem changes and physical storage failures are outside the tested recovery model. An abrupt exit can leave a private staging file in the destination directory. Distinct chat scopes separate shell state within the process. They do not prevent access to the same user's files or environment. Plugins execute trusted host code even with schema validation enabled.

## 5.25 credentials and audit

Only the local Claude OAuth file can opt into this encryption. API keys in config, third-party client credentials, history, undo data and external backups have separate exposure. Keep key files and checkpoints outside the project. Anyone able to read a key and the corresponding data can decrypt or forge that data. Host plugins and shells run with the user's permissions. Encryption cannot protect an unlocked process. Do not mix old clients with the encrypted store. Prior plaintext copies are not erased by migration.

The signed audit mode authenticates runtime metadata. Use a fresh segment with a separate random key. A trusted external checkpoint is required to detect tail removal after restart. A signed log is not an immutable ledger. Rotate before 16 MiB. A broken or full segment blocks new audited operations. Check pending work before retrying an interrupted operation. The local writer lock assumes trusted parent directories and cooperating processes. Independent review remains outstanding.

## 5.26 local trust boundaries

The host owns the policy and registry databases. Keep them private and outside
untrusted worktrees. Local denials cannot stop an already dispatched external
effect. Cleanup assumes a trusted, quiescent filesystem. Review file references
manually and back up first. A pending receipt can indicate two names for the
same inode. Inspect both paths before any retry. Never auto-replay the journal.

## 5.28 local access model

Generate a distinct random bearer credential for every listener. Never reuse
a Studio administrator token for a data listener. Keep listeners on loopback.
Read-only task tokens can read task results. Use the data listener to grant
only an agent's exchange memory and document operations. The operator owns
the research directory and must secure it. Network observations and document
files can contain private text and do not inherit field encryption from memory.

Use approvalKeys for cryptographic checkpoints. Store private keys outside
the service, display the entire challenge for human inspection, and sign the
exact UTF-8 bytes only after approval. Keep the public key map available for
pending schedules. Legacy boolean approvals still trust the host.

Worker checks run trusted modules with process privileges. They isolate CPU
stalls but do not protect files or network resources. Use trusted, quiescent
local Git repositories. Inspect the patch, path and HEAD before staging.

## 5.29 local inference and public data

The trusted host chooses a loopback Origin and distinct bearer credential.
Only explicitly selected local adapters can receive constrained decoding
requests. Foundation routing must explicitly allow a fallback. A refused
connection is eligible before dispatch. Timeouts cannot prove nonexecution.
Pinned agents refuse a different route. Models can still be wrong. Treat
generated objectives and supporting documents as untrusted text.

Search queries leave the host. Do not send private text to a public service.
Enable only named providers and keep provider credentials out of prompts and
logs. HTTP redirects, oversized responses and raw error-body disclosure are
blocked on search requests. Public repository inspection reads metadata and
a recent commit. Branches may advance between the two requests.

Use trusted CPU runtimes only. MiniLM checks model and tokenizer hashes before
loading. A checksum does not authenticate a runtime binary. The host owns the
embedding session and closes it after outstanding requests. Cancellation is
checked between inference windows. Stored vectors may disclose information
about their inputs. Protect the research directory and its backups.
