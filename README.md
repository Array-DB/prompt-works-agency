<div align="center">

<img src="assets/github-showcase/agency-team-new.webp" width="100%" alt="Illustration of the PromptWorks Agency team in a black, cyan and gold command center">

# PromptWorks Agency

**Build agents. Assemble workforces. Turn ideas into working software.**

JavaScript SDK · LEGACY developer CLI · Agency Studio · Ground Zerro research

<img src="https://img.shields.io/badge/version-5.30.0--alpha.19-152638?style=flat-square&labelColor=080E18&color=74EAF2" alt="Version 5.30.0-alpha.19">
<img src="https://img.shields.io/badge/release-development%20alpha-D4AD67?style=flat-square&labelColor=080E18" alt="Development alpha">
<img src="https://img.shields.io/badge/Node-24%20recommended-152638?style=flat-square&logo=nodedotjs&logoColor=74EAF2" alt="Node 24 recommended">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-source--available-152638?style=flat-square&labelColor=080E18" alt="PromptWorks Dual License v1.0, source-available"></a>

[Quick start](#quick-start) · [Architecture](#architecture) · [Studio](#studio--legacy) · [Release evidence](#release-evidence) · [Documentation](#documentation)

</div>

---

## The intelligence behind your next idea

PromptWorks is a **source-available agentic development framework** for developers who want to create AI systems, not just chat with them. Use a provider-neutral SDK, specialized agents, governed tools, persistent project context and a local development workspace to connect software planning, execution and validation.

| Build | Orchestrate | Deliver |
| :--- | :--- | :--- |
| Compose specialized agents with the JavaScript SDK and provider adapters. | Assemble agent teams and reviewed workflows with Ground Zerro and project journals. | Validate engineering missions, package artifacts and preview reviewed local applications. |

**Agent G0 — The Asset** is the project's mascot and orchestration identity. AGI-G0 is a research direction, not a claim of achieved AGI.

## Quick start

Requirements: **Node.js 22.5+** (Node 24 recommended), npm and Git. The alpha.19 application runtime manager requires Linux.

```bash
git clone https://github.com/Array-DB/prompt-works-agency.git
cd prompt-works-agency
npm ci
npm run smoke-test
```

Try an offline team, then open your local Studio—no provider credentials required:

```bash
node examples/offline-team.mjs
node examples/offline-framework.mjs
STUDIO_PORT=0 npm run g0:studio
```

Open the loopback URL printed in your terminal, enter its session token, and stop with Ctrl+C. Offline examples use simulated providers. Never commit credentials or tokens.

### Build your first agent

```js
import { createAgency } from '@prompt-works/agency';

const agency = createAgency();

agency.agents.register({
  id: 'architect',
  instructions: 'Propose modular software designs and explain tradeoffs.'
});

console.log(
  await agency.run('architect', 'Design a local project dashboard.')
);
```

This SDK example requires a configured provider. Run within the source repository or a project with the package installed from trusted source. See [SDK examples](examples/), [provider setup](.env.example) and the [SDK developer guide](docs/AGENCY.md).

### Developer CLI

```bash
npm start -- --help
npm start -- connections
npm start
```

For the managed Linux desktop command and launcher, read the [alpha.19 installation and runtime guide](ALPHA19-APPLICATION-RUNTIME.md) before running `bash install.sh`. Pause active missions first; the installer may restart managed services. Keep your previous installation for rollback. The current desktop installation path has not been independently end-to-end verified.

## Architecture

<img src="assets/branding/repository-architecture.svg" width="100%" alt="Conceptual architecture: CLI, Studio and SDK connect to Agency Foundation and Ground Zerro with agent workflows, model providers and project context. Reviewed missions may execute, validate and deliver ZIP or preview a local app.">

The diagram shows conceptual relationships rather than guaranteed integration parity. See [architecture](ARCHITECTURE.md), [Agency Foundation](FOUNDATION.md) and [security boundaries](SECURITY.md). Legacy CLI authority differs from SDK governance, and neither is an operating-system sandbox.

### Model providers

| Integration | Provider |
| :--- | :--- |
| Native adapters | Anthropic Claude · Google Gemini |
| API / compatible endpoints | OpenAI · OpenRouter |
| Local models | Ollama |
| Official terminal bridge | ChatGPT via Codex CLI (separate from API-key access) |

Provider availability, authentication, billing and supported capabilities vary. Hosted providers may receive content even when the application runs locally. Offline tests do not establish live provider access.

## Studio & LEGACY

<img src="assets/github-showcase/journals-desktop.webp" width="100%" alt="Actual alpha.19 Studio desktop Journals screen with no projects registered">

**Agency Studio** — the local workspace for project journals, task inspection, mission control and research. The screenshot is from the development alpha with no journal projects registered.

<table>
<tr>
<td align="center" width="50%"><img src="assets/github-showcase/studio-mobile.webp" alt="Compact alpha.19 Studio interface" width="260"></td>
<td align="center" width="50%"><img src="assets/legacy-interface-preview.webp" alt="Historical alpha 5.29 LEGACY CLI interface" width="230"></td>
</tr>
<tr>
<td align="center"><strong>Agency Studio</strong><br>Compact alpha.19 interface</td>
<td align="center"><strong>LEGACY</strong><br>Historical 5.29 CLI preview</td>
</tr>
</table>

### New in alpha.19 · Application Runtime Manager

Authorized, independently validated engineering missions can discover a supported entry point, request explicit execution approval, launch a reviewed local application, check its health and stop or restart its owned process. Runtime metadata is persisted separately and can sync to Obsidian. ZIP delivery is still available.

Supported adapters include static HTML, Node, Python, Flask, FastAPI/ASGI and Vite. Live Flask and Vite integration is not yet verified. Apps must honor the documented loopback/port contract and have dependencies available. This is a local preview manager—not container isolation, public hosting or automatic deployment.

[Read the runtime guide and limitations](ALPHA19-APPLICATION-RUNTIME.md)

## Release evidence

**5.30.0-alpha.19 · Batch 112 — development prerelease, not production certified.**

<img src="assets/branding/repository-release-evidence.svg" width="100%" alt="Historical 5.29 acceptance register: 90 accepted, 41 open of 131. Alpha.19 targeted tests: 91 of 91 passed; full suite: 678 of 695 passed, 17 failed, reproduced on alpha.18.">

The acceptance register and regression results describe different scopes. These are historical source-release records, **not fresh GitHub CI results**.

| Check | Recorded alpha.19 result |
| :--- | :--- |
| Targeted regression | 91/91 passing |
| Full suite | 678/695 passing; 17 failed (also reproduced on alpha.18) |
| Build, lint, typecheck | Passed |
| Live FastAPI/Uvicorn fixture | Passed |
| Real Chromium verification | Blocked in the recorded environment |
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

[Alpha.19 evidence and limits](ALPHA19-APPLICATION-RUNTIME.md) · [5.29 acceptance register](docs/ACCEPTANCE-5.29.md) · [Feature matrix](FEATURE-MATRIX.md)

## Documentation

| Start here | Project reference |
| :--- | :--- |
| [SDK and developer guide](docs/AGENCY.md) | [Architecture](ARCHITECTURE.md) |
| [Installation and runtime manager](ALPHA19-APPLICATION-RUNTIME.md) | [Feature matrix](FEATURE-MATRIX.md) |
| [Ground Zerro research](ground-zerro/README.md) | [Roadmap](ROADMAP.md) |
| [Security boundaries](SECURITY.md) | [Changelog](CHANGES.md) |
| [Contributing](CONTRIBUTING.md) | [Historical release archive](docs/HISTORY.md) |
| [Brand system and asset guide](docs/GITHUB-BRAND-GUIDE.md) | [Founding manifesto](MANIFESTO.md) |

| Folder | Contents |
| :--- | :--- |
| `src/` | SDK, agent runtime, providers and Studio |
| `ground-zerro/` | Research composition, missions, journals and application runtime |
| `bin/` · `scripts/` | CLI, installation, build and verification |
| `examples/` · `extensions/` | Integration and offline demonstrations |
| `test/` | Regression tests |
| `docs/` · `assets/` | Canonical guides, evidence and visual identity |

## License

PromptWorks is **source-available** under the [PromptWorks Dual License v1.0](LICENSE), not an OSI open-source license. Personal, research and educational use and non-commercial redistribution are permitted subject to the license terms. Commercial use requires a separate PromptWorks Commercial License.

<div align="center">
<img src="assets/branding/mascot.webp" width="145" alt="Agent G0 mascot, promotional artwork">

**PromptWorks Agency** · Built by Antonio · Powered by AGI-G0

</div>
