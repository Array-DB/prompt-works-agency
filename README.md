<p align="center"><img src="assets/github-showcase/agency-team-new.webp" alt="PromptWorks Agency" width="100%" /></p>
<h1 align="center">PromptWorks Framework</h1>
<p align="center"><strong>Build agents. Assemble workforces. Turn ideas into working software.</strong></p>
<p align="center">Prompt Works Agency · Powered by AGI-G0 · Created by Antonio</p>
<p align="center"><img src="https://img.shields.io/badge/version-5.30.0--alpha.19-00CFE8" alt="Version" /> <img src="https://img.shields.io/badge/status-development%20alpha-yellow" alt="Alpha" /> <img src="https://img.shields.io/badge/Node.js-24-339933" alt="Node 24 recommended" /> <a href="LICENSE"><img src="https://img.shields.io/badge/license-PromptWorks%20Dual%20v1.0-blue" alt="License" /></a></p>
<p align="center"><a href="#what-can-you-build">Build with PromptWorks</a> · <a href="#quick-start">Quick start</a> · <a href="#architecture">Architecture</a> · <a href="#release-status">Release status</a></p>

## Beyond the chatbot

A prompt can produce an answer. A framework can turn that answer into a repeatable process.

PromptWorks is a source-available, multi-provider agentic development framework for developers who want to build AI systems rather than just consume AI conversations. It brings a JavaScript SDK, developer CLI, specialized agents, persistent project context, governed execution and a local Studio into one development environment.

The vision is an AI agency that can help plan, research, develop, review and deliver work while keeping the developer in control of permissions, validation and execution. AGI-G0 is the project's orchestration identity and research direction, not a claim of achieved artificial general intelligence.

## What can you build?

| Application idea | Framework building blocks |
| --- | --- |
| AI software development agency | Developer and reviewer agents, task graphs, engineering missions, validation and ZIP delivery |
| Custom AI assistant | Agent profiles, provider adapters, CLI or SDK integration, scoped memory |
| Research and knowledge workspace | Search adapters, document retrieval, persistent memory and Obsidian journals |
| Multi-agent workforce | Agent blueprints, teams, delegation, workforce proposals and assembly lines |
| Local WebApp development studio | Mission Control, reviewed application launch, health monitoring and runtime registry |
| Project continuity assistant | Project registry, scheduled missions, checkpoints and journal synchronization |
| Domain-specific AI product | Custom host tools, explicit permissions, SDK and local HTTP integration |

These are application patterns to build on the framework, not promises of turnkey production products. Developers must supply domain logic, integrations, tests and appropriate security controls.

<p align="center"><img src="assets/branding/agency-team.webp" alt="PromptWorks agent team" width="100%" /></p>

## Why PromptWorks?

- **Provider choice:** build against a common framework rather than hardwire every workflow to one model vendor.
- **Reusable intelligence:** define specialized agent identities and blueprints, then compose them into teams.
- **Continuity:** retain project context, checkpoints and journals beyond a single chat session.
- **Governed execution:** use explicit tool permissions, approval boundaries, evaluation and audit mechanisms instead of treating model output as trusted code.
- **Developer ownership:** inspect and extend the source, run local components and integrate your own tools.
- **From idea to deliverable:** connect planning, engineering, review, packaging and local application preview in a single workflow.

Local operation does not guarantee privacy when hosted providers are selected. Governance is not OS-level isolation.

## Architecture

```mermaid
flowchart TD
    A[Developer / custom application] --> B[CLI / Studio / JavaScript SDK]
    B --> C[AGI-G0 orchestration and agent runtime]
    C --> D[Agent profiles / teams / workflows]
    C --> E[Provider adapters]
    C --> F[Memory / journals / project registry]
    D --> G[Governed tools and validation]
    G --> H[Artifacts / ZIP delivery / reviewed local runtime]
```

Conceptual view; see [Architecture](ARCHITECTURE.md), [Foundation](FOUNDATION.md) and [SDK guide](docs/AGENCY.md) for implementation boundaries.

## What's new in alpha.19 — Application Runtime Manager

Batch 112 connects authorized, independently validated engineering missions to reviewed local application execution. Discover an entry point, explicitly confirm launch, monitor health, open the application, stop or restart its owned process, and retain runtime metadata with Obsidian synchronization. Existing ZIP delivery remains available independently.

Adapters cover static HTML, Node, Python, Flask, FastAPI/ASGI and Vite. Live Flask and Vite integrations remain unverified. Applications must honor the documented loopback/port contract and have dependencies available. This is a local preview manager, not public hosting, container isolation or automatic deployment.

Read the [alpha.19 runtime guide](ALPHA19-APPLICATION-RUNTIME.md) before launching generated code.

## Quick start

Node.js 22.5+ is required; Node 24 and npm 11 are recommended. Linux is required for the alpha.19 application runtime manager.

```bash
git clone https://github.com/Array-DB/prompt-works-agency.git
cd prompt-works-agency
npm ci
npm run smoke-test
```

For this source archive, extract it and run the same npm commands from the directory containing `package.json`.

### Explore without provider credentials

```bash
node examples/offline-team.mjs
node examples/offline-framework.mjs
STUDIO_PORT=0 npm run g0:studio
```

The examples use simulated providers. Open the Studio URL printed in the terminal and use its session token. Automatic port allocation avoids relying on port 8765. Stop with Ctrl+C.

### Developer CLI

After desktop installation, run `promptworks-legacy` in a terminal to open LEGACY. From the source directory, `npm start` is the alternative.

The desktop launcher in this package accepts the alpha.19 batch label while retaining the exact release check. The local desktop fix is not yet independently end-to-end tested.

```bash
npm start -- --help
npm link
promptworks-legacy --help
promptworks-legacy connections
```

Configure a provider before live chat. See [.env.example](.env.example) and [historical CLI documentation](README.legacy.md). Never commit credentials or session tokens.

### Build your first agent

```js
import { createAgency } from '@prompt-works/agency';
const agency = createAgency();
agency.agents.register({
  id: 'architect',
  instructions: 'Propose modular software designs and explain tradeoffs.'
});
console.log(await agency.run('architect', 'Design a local project dashboard.'));
```

This SDK example requires a configured provider. Run it within this repository or a project with the package installed from trusted source. See [SDK examples](examples/) for simulated teams, memory, evaluation and governed runtime execution.

### Linux desktop installation

For the managed LEGACY command, GNOME launcher and mission service, review [installation and upgrade instructions](ALPHA19-APPLICATION-RUNTIME.md), then run `bash install.sh` as your normal desktop user. The installer may restart existing PromptWorks services; pause active missions first and keep the previous installation for rollback.

## Model providers

| Provider | Integration |
| --- | --- |
| Anthropic / Claude | Anthropic adapter |
| OpenAI | API-key / compatible endpoint adapter |
| ChatGPT | Official Codex CLI bridge, separate from API-key access |
| Google Gemini | Gemini adapter |
| Ollama | Local model adapter |
| OpenRouter | OpenAI-compatible adapter |

Provider availability, authentication, billing and supported capabilities vary. Live provider access is not established by offline tests.

## Meet Agent G0 — The Asset

<p align="center"><img src="assets/github-showcase/agent-g0-orchestrator.webp" alt="Agent G0 orchestration concept artwork" width="100%" /></p>

Build a specialist agency around a central orchestration identity, with human-reviewed workflows and persistent project context. The artwork represents the project vision, not evidence of autonomous AGI.

## Studio showcase

<p align="center"><img src="assets/github-showcase/journals-desktop.webp" alt="Desktop Journals workspace" width="100%" /></p>
<table><tr><td><img src="assets/github-showcase/studio-mobile.webp" alt="Compact Agency Studio" width="280" /></td><td><img src="assets/github-showcase/world-model-agent-g0.webp" alt="World Model concept and Agent G0" width="280" /></td></tr><tr><td>Agency Studio</td><td>World Model concept</td></tr><tr><td><img src="assets/github-showcase/neural-matrix.webp" alt="Neural capability architecture preview" width="280" /></td><td><img src="assets/github-showcase/mission-control-setup.webp" alt="Mission Control before vault setup" width="280" /></td></tr><tr><td>Neural Capability Matrix — schematic preview</td><td>Mission Control — setup required</td></tr></table>

The screenshots document the development alpha, including an unconfigured journal vault and unavailable runtime registry. Register an existing vault or set up a new journal before starting missions. The World Model and neural schematic are not proof of a functioning learned world model.

## Studio preview

<p align="center"><img src="assets/legacy-interface-preview.webp" alt="PromptWorks LEGACY Agent G0 interface" width="385" /></p>

## Repository map

| Directory | Purpose |
| --- | --- |
| `src/` | SDK, runtime, providers, agents and Studio |
| `ground-zerro/` | G0 orchestration, journals, missions and application runtime |
| `bin/` | CLI entry point |
| `examples/` | Integration and offline demonstrations |
| `extensions/` | Extension examples |
| `scripts/` | Build, installation and validation |
| `test/` | Regression tests |
| `docs/` | Guides and historical evidence |
| `assets/` | Branding and interface graphics |

## Release status

**5.30.0-alpha.19 · Batch 112 — development prerelease, not production certified.**

The supplied [release evidence](ALPHA19-APPLICATION-RUNTIME.md) reports the following results on Node 24.24.0/Linux. These are historical source-release results, not a fresh verification of this GitHub packaging.

| Check | Recorded result |
| --- | --- |
| Targeted release regression | 91/91 passed |
| Full regression | 678/695 passed; 17 failed (also reproduced on alpha.18) |
| Build, lint, typecheck | Passed |
| FastAPI live fixture | Passed |
| Real Chromium verification | Blocked by missing browser binary |
| Desktop installation, live providers, production certification | Not verified |

```bash
npm run release:targeted
npm run runtime:test
npm run build
npm run lint
npm run typecheck
npm test
npm run acceptance
```

Do not treat a passing targeted suite as full release acceptance. Review [security boundaries](SECURITY.md) before running untrusted code or processing sensitive data.

## Documentation and contribution

[Architecture](ARCHITECTURE.md) · [SDK](docs/AGENCY.md) · [Feature matrix](FEATURE-MATRIX.md) · [Roadmap](ROADMAP.md) · [Security](SECURITY.md) · [Changelog](CHANGES.md) · [Contributing](CONTRIBUTING.md) · [Original alpha.19 README and batch history](README.alpha19-original.md)

Explore the source, run the offline examples, propose focused improvements and include reproducible evidence with contributions. Report issues with the version, environment, reproduction steps and sanitized logs.

## License and commercial opportunities

PromptWorks is source-available under the [PromptWorks Dual License v1.0](LICENSE), not an OSI open-source license. Personal, research and educational use and non-commercial redistribution are permitted subject to the license terms. Commercial use requires a separate PromptWorks Commercial License. Review the license before building a commercial product or offering hosted services.

<p align="center"><img src="assets/branding/mascot.webp" alt="AGI-G0 mascot" width="180" /></p>
<p align="center"><strong>PromptWorks — Build the intelligence behind your next idea.</strong><br/>Created by Antonio · Powered by AGI-G0</p>
