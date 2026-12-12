<p align="center">
  <img src="assets/branding/hero-banner.webp" alt="Prompt Works Agency — multi-provider AI developer CLI" width="100%" />
</p>

<h1 align="center">Prompt Works Agency</h1>
<p align="center"><strong>One CLI. Multiple AI providers. Governed agent workflows.</strong></p>
<p align="center">
  <img src="https://img.shields.io/badge/version-5.29.0--alpha.1-00CFE8?style=flat-square" alt="Version 5.29.0-alpha.1" />
  <img src="https://img.shields.io/badge/status-development%20alpha-E5B83B?style=flat-square" alt="Development alpha" />
  <img src="https://img.shields.io/badge/Node.js-24-339933?style=flat-square" alt="Recommended Node.js 24" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PromptWorks%20Dual%20v1.0-E5B83B?style=flat-square" alt="PromptWorks Dual License v1.0" /></a>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="#capabilities">Capabilities</a> · <a href="#providers">Providers</a> · <a href="#documentation">Documentation</a> · <a href="#release-status">Release status</a>
</p>

## Overview

Prompt Works Agency is a source-available, multi-provider AI developer CLI and agentic framework. It combines terminal-based assistance, agent orchestration, persistent memory, governed tools and a local browser-based Studio. Powered by PromptWorks AGI-G0 and developed by Antonio.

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

To make the `prompt-works` and `agency` commands available locally through npm:

```bash
npm link
prompt-works --help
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
prompt-works login --provider chatgpt
prompt-works connections
prompt-works --provider chatgpt chat
```

The Codex bridge may install the official Codex CLI if missing on Linux/macOS. Review the [original CLI guide](README.legacy.md) for historical configuration details and the current release guide for supported behavior.

## Interface preview

<p align="center"><img src="assets/prompt-works-preview.png" alt="Existing Prompt Works interface preview" width="90%" /></p>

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
