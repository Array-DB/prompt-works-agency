<p align="center">
  <img src="assets/branding/hero-banner.webp" alt="Prompt Works Agency — multi-provider AI developer CLI" width="100%" />
</p>

<h1 align="center">Prompt Works Agency</h1>
<p align="center"><strong>One CLI. Multiple AI providers. Governed agent workflows.</strong></p>
<p align="center">
  <img src="https://img.shields.io/badge/version-5.30.0--alpha.19-00CFE8?style=flat-square" alt="Version 5.30.0-alpha.19" />
  <img src="https://img.shields.io/badge/status-development%20alpha-E5B83B?style=flat-square" alt="Development alpha" />
  <img src="https://img.shields.io/badge/Node.js-24-339933?style=flat-square" alt="Recommended Node.js 24" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PromptWorks%20Dual%20v1.0-E5B83B?style=flat-square" alt="PromptWorks Dual License v1.0" /></a>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#capabilities">Capabilities</a> · <a href="#providers">Providers</a> · <a href="#documentation">Documentation</a> · <a href="#release-status">Release status</a>
</p>

## Overview

Prompt Works Agency is a source-available, multi-provider AI developer CLI and agentic framework. It combines terminal-based assistance, agent orchestration, persistent memory, governed tools and a local browser-based Studio. Powered by PromptWorks AGI-G0 and developed by Antonio.

**Alpha.19:** [Application Runtime Manager — launch, health, stop, restart, registry and Obsidian sync](ALPHA19-APPLICATION-RUNTIME.md). Existing validated ZIP delivery is retained.

> **Development prerelease:** This is not a stable or production-ready release. Review the current acceptance register and security boundaries before using it with sensitive data or important repositories.

## Capabilities

| Area | What the project provides |
| --- | --- |
| Developer CLI | Interactive chat, persistent shell sessions, HTTP fetch and reviewed file edits |
| Agent framework | Agent identities, teams, delegation, task graphs and workflow checkpoints |
| Memory | SQLite-backed persistent memory, scoped retrieval and optional embeddings |
| Research | Public search adapters and document retrieval |
| Governance | Tool permissions, approval boundaries, cancellation and audit mechanisms |
| Studio | Local browser interface for agent workflows, research, documents and schedules |
| SDK | JavaScript integration entry points for building custom hosts |

<p align="center"><img src="assets/branding/agency-team.webp" alt="Illustrated Prompt Works agent team" width="100%" /></p>

## Quick start

Use Node.js 24, npm 11, Git and GNU sed as recommended by the current release guide. Run the following from the extracted or cloned repository root.

```bash
npm ci
npm test
npm run acceptance
```

### Launch Studio offline

```bash
npm run studio -- --offline --research --documents --schedules
```

Open <http://127.0.0.1:8765> and enter the session token printed in the terminal. No live provider credentials are needed in offline mode. Stop Studio with `Ctrl+C`.

### Launch the CLI

```bash
npm start -- --help
npm start -- chat
```

To make the `promptworks-legacy` command available locally through npm:

```bash
npm link
promptworks-legacy --help
```

Live chat requires a configured provider. See [.env.example](.env.example) and the [release guide](docs/RELEASE-5.29.0-alpha.1.md). Keep credentials out of Git.

## Providers

| Provider | Integration |
| --- | --- |
| Anthropic / Claude | Anthropic adapter |
| OpenAI | API-key / compatible endpoint adapter |
| ChatGPT | Official Codex CLI bridge; separate from OpenAI API-key access |
| Google Gemini | Gemini adapter |
| Ollama | Local model adapter |
| OpenRouter | OpenAI-compatible provider |

Provider availability, account requirements and feature support vary. Hosted account and billing behavior are not established by the current local inference checks.

```bash
promptworks-legacy login --provider chatgpt
promptworks-legacy connections
promptworks-legacy --provider chatgpt chat
```

The Codex bridge may install the official Codex CLI if missing on Linux/macOS. Review the [original CLI guide](README.legacy.md) for historical configuration details and the current release guide for supported behavior.

## Interface preview

<p align="center"><img src="assets/legacy-interface-preview.webp" alt="PromptWorks LEGACY — Agent G0" width="385" /></p>

## Repository structure

```text
bin/          CLI entry point
src/          Runtime, providers, agents and interface
docs/         Release guides, acceptance records and evidence
examples/     SDK and Studio examples
extensions/   Extension examples and integrations
scripts/      Build, validation and installation utilities
test/         Regression tests
assets/       Interface graphics and branding
```

## Release status

The supplied [5.29.0-alpha.1 release report](docs/RELEASE-5.29.0-alpha.1.md) records:

| Metric | Reported result |
| --- | ---: |
| Accepted requirements | 90 / 131 |
| Open requirements | 41 |
| Regression tests passed | 409 |

These are historical results from the supplied release evidence, not a new verification run. See the [acceptance register](docs/ACCEPTANCE-5.29.md) for scope and outstanding work.

## Documentation

| Guide | Purpose |
| --- | --- |
| [Current release](docs/RELEASE-5.29.0-alpha.1.md) | Installation, migration and limitations |
| [Architecture](ARCHITECTURE.md) | System design |
| [Agency SDK](docs/AGENCY.md) | Framework and integration |
| [Security](SECURITY.md) | Security boundaries |
| [Feature matrix](FEATURE-MATRIX.md) | Implementation status |
| [Roadmap](ROADMAP.md) | Planned development |
| [Changelog](CHANGES.md) | Release history |
| [Contributing](CONTRIBUTING.md) | Contribution requirements |
| [Original README](README.legacy.md) | Preserved historical documentation |
| [Brand assets](assets/branding/README.md) | Logos, banners and illustrations |

## Development

```bash
npm run lint
npm run typecheck
npm run build
npm run smoke-test
npm test
```

## License

Source-available under the [PromptWorks Dual License v1.0](LICENSE). Community use and redistribution are subject to its terms; commercial use requires a separate license. This is not an OSI open-source license.

<p align="center"><img src="assets/branding/mascot.webp" alt="Prompt Works Agency robot mascot" width="180" /></p>
<p align="center"><strong>Prompt Works Agency</strong><br />Created by Antonio · Powered by AGI-G0</p>

Batch 34.7: see [Neural Network inspector](BATCH34.7-NETWORK.md).

Batch 34.8: see [interactive matrix](BATCH34.8-MATRIX.md).

Batch 34.9: see [integrated architecture inspection](BATCH34.9-ARCHITECTURE.md).

## Batch 35
See [reliability checkpoint](BATCH35-RELIABILITY.md).

## Batch 36 — Acceptance checkpoint

See [BATCH36-ACCEPTANCE.md](BATCH36-ACCEPTANCE.md). Stable release remains blocked; historical register unchanged.

## Batch 37
See [read-only journal intake](BATCH37-JOURNALS.md).

## Batch 38
See [persistent project registry](BATCH38-REGISTRY.md).

## Batch 39
See [Specialized Agent Registry](BATCH39-AGENTS.md).

## Batch 39.1
Compact borderless home chat, shared Lucide icon loader with local fallbacks, and transparent Ground Zerro emblem. Draft-only controls remain disabled. G0 tests: 104 passed; browser visual verification pending.

## Batch 40

See [workforce proposals](BATCH40-WORKFORCE.md).

## Batch 41 — Development Assembly Lines

See [BATCH41-ASSEMBLY.md](BATCH41-ASSEMBLY.md).

## Batch 42
See [Scheduled Project Continuity](BATCH42-CONTINUITY.md).

Batch 43 initial capability assessment: see [BATCH43-CAPABILITY-ASSESSMENT.md](BATCH43-CAPABILITY-ASSESSMENT.md).

## Batch 44
See [Obsidian synchronization](BATCH44-OBSIDIAN.md).

Batch 45: see [Journals inspection](BATCH45-JOURNALS.md).

## Batch 46
See [Journals lifecycle verification](BATCH46-VERIFICATION.md).

## Batch 47 — Integrated release acceptance

See [BATCH47-ACCEPTANCE.md](BATCH47-ACCEPTANCE.md) for fresh verification and remaining release blockers. Stable release remains blocked.

## Batch 48 — Full-framework verification

See [BATCH48-FRAMEWORK.md](BATCH48-FRAMEWORK.md) for fresh regression evidence and dependency blockers.

## Batch 49
See [browser verification checkpoint](BATCH49-BROWSER.md).

See [Batch 50 Journals acceptance](BATCH50-JOURNALS-ACCEPTANCE.md) for navigation and provisional evidence inventory.

## Batch 50.1

See [Journals interface expansion](BATCH50.1-JOURNALS-UI.md).

Batch 51: see [Persistence & Recovery Verification](BATCH51-RECOVERY.md).

## Batch 52 — Security & Governance Review

See [BATCH52-SECURITY.md](BATCH52-SECURITY.md) for four new defensive regression tests and their limitations.

## Batch 53 — Acceptance gap reconciliation

See [BATCH53-RECONCILIATION.md](BATCH53-RECONCILIATION.md). Launch with `STUDIO_PORT=0 npm run g0:studio` and use the printed URL.

## Batch 54 — Beta assessment

See [BATCH54-BETA-ASSESSMENT.md](BATCH54-BETA-ASSESSMENT.md). Beta decision: no-go; Alpha retained. Start Studio with `STUDIO_PORT=0 npm run g0:studio`.

Batch 55: see [dependency reproducibility](BATCH55-DEPENDENCIES.md).

## Batch 56 — Full-framework verification

See [BATCH56-FRAMEWORK.md](BATCH56-FRAMEWORK.md) for fresh command results and limitations. Use `STUDIO_PORT=0 npm run g0:studio` for automatic port allocation.

Batch 57: see [Studio verification](BATCH57-STUDIO.md). Use STUDIO_PORT=0 and the actual printed URL.

### Batch 58
See [Journals specification reconciliation](BATCH58-JOURNALS-RECONCILIATION.md). Section-level review; no acceptance promotion.

### Batch 59 — Security and recovery
See [BATCH59-SECURITY-RECOVERY.md](BATCH59-SECURITY-RECOVERY.md). Three new defensive tests; 147 G0 tests passed. No production changes. Start with `STUDIO_PORT=0 npm run g0:studio`.

### Batch 60 — Beta release reassessment
See [BATCH60-BETA-REASSESSMENT.md](BATCH60-BETA-REASSESSMENT.md). 147 G0 tests passed; Beta remains blocked. Use `STUDIO_PORT=0 npm run g0:studio`.

### Batch 60.1 — Agent G0 mascot
See [BATCH60.1-MASCOT.md](BATCH60.1-MASCOT.md). Start with `STUDIO_PORT=0 npm run g0:studio`.

## Batch 60.2
Open `#worldModelPanel` from the Studio drawer or home. Original spatial concept artwork; read-only. See `BATCH60.2-WORLD-MODEL.md`. Start with `STUDIO_PORT=0 npm run g0:studio`.

## Batch 61 — Manjaro environment verification

See [BATCH61-MANJARO.md](BATCH61-MANJARO.md) for evidence collection and limitations.

## Batch 62

Diagnostic counter correction and regression evidence: [BATCH62-FRAMEWORK-DEFECT.md](BATCH62-FRAMEWORK-DEFECT.md).

## Batch 63
See [authenticated Studio verification](BATCH63-STUDIO-VERIFICATION.md). Live checks remain pending due to missing dependencies.

### Batch 64 — Journals Data Integrity

Two additional lifecycle tests passed (150/150 G0 tests). See [Batch 64](BATCH64-JOURNALS-INTEGRITY.md). Production source unchanged; live verification remains pending.

## Batch 65 — Controlled recovery
See [BATCH65-CONTROLLED-RECOVERY.md](BATCH65-CONTROLLED-RECOVERY.md). Two isolated process termination tests; 152 G0 tests passed.

### Batch 66 — Release Candidate Assessment

See [BATCH66-RELEASE-CANDIDATE.md](BATCH66-RELEASE-CANDIDATE.md). Fresh G0: 152 passed, zero failed. Stable gate and dependency inspection remain blocked. Retain Alpha; no production changes.


Batch 67: [Acceptance gap inventory](BATCH67-ACCEPTANCE-GAPS.md). All 41 historical open requirements retained; no promotions.

## Batch 68

See [environment blocker evidence](BATCH68-ENVIRONMENT.md). Alpha retained; offline installation blocked, 152 G0 tests passed.

## Batch 68.1
Original Home artwork below operational controls; static display only. See BATCH68.1-HOME-ART.md.

### Batch 69 — Framework verification
See [BATCH69-FRAMEWORK.md](BATCH69-FRAMEWORK.md). Full framework checks remain dependency-blocked; no release promotion.

## Batch 70
Expanded Home poster visual verification; 152 G0 tests passed. Live browser verification blocked by missing yaml. See BATCH70-VISUAL-ACCEPTANCE.md.

## Batch 71 — Journals protection verification

153 G0 tests passed; see BATCH71-JOURNALS-PROTECTION.md.

### Batch 72 — Formal acceptance reassessment

153 G0 tests passed; 90 historical acceptances and 41 open requirements. Alpha retained. See [Batch 72](BATCH72-FORMAL-ACCEPTANCE.md).

### Batch 73
Local evidence collector: `bash examples/collect-manjaro-evidence.sh`. See `BATCH73-MANJARO-EVIDENCE.md`. Actual Manjaro results pending.

### Batch 74
Bounded evidence collector checks; see BATCH74-DEFECT-REMEDIATION.md. G0 regression: 154 passed.

### Batch 75 — Studio integration
Expanded local browser verification across eight routes at two viewport widths. 154 regression tests passed; live startup blocked by missing yaml. See BATCH75-STUDIO-INTEGRATION.md.

## Batch 76 — Journals integration

See [Batch 76 evidence](BATCH76-JOURNALS-INTEGRATION.md). Isolated lifecycle tests: 5/5; G0 suite: 155/155. Live integration remains pending.

### Batch 77 — Security and privacy acceptance
Fixture-only checkpoint metadata and registry byte-preservation regression: 156 G0 tests passed. See BATCH77-SECURITY-PRIVACY.md.

## Batch 78 — Final Alpha handover

See [BATCH78-FINAL-HANDOVER.md](BATCH78-FINAL-HANDOVER.md) for fresh evidence, limitations and local installation. Stable release remains blocked.

## Side-by-side installation (alpha.5)

LEGACY uses `promptworks-legacy`; standalone CLI retains `prompt-works`. Run `bash install.sh` from the archive outer directory. Existing old managed `prompt-works` wrappers are not removed automatically: reinstall the standalone CLI or restore its original link after inspecting it. LEGACY now uses `~/.promptworks-legacy` for CLI settings, history and memory. Existing shared `~/.prompt-works` data is left untouched; no automatic migration or credential copying is performed. Existing Journal, Studio and dedicated Codex data paths remain unchanged.

### LEGACY autonomous continuity (5.30.0-alpha.6)

Install with `bash install.sh` from the archive root. The standalone CLI retains `prompt-works`; LEGACY uses `promptworks-legacy`. To opt into Linux login startup, stop the existing mission daemon and wait for it to finish, then run `npm run mission:install-service` from the project directory. Inspect with `systemctl --user status promptworks-legacy-mission.service`. Stop with `systemctl --user stop promptworks-legacy-mission.service`. Queue start/pause intent is persisted; interrupted missions are not replayed. Stale locks after abrupt termination require operator inspection. The service uses its own startup environment, not Studio's writable execution settings. Login startup is not boot-before-login startup.
