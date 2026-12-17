<div align="center">

<img src="assets/github-showcase/agency-team-new.webp" width="100%" alt="Illustration of the PromptWorks Agency team in a black, cyan and gold command center">

# PromptWorks Agency

**Build agents. Assemble workforces. Turn ideas into working software.**

JavaScript SDK · LEGACY developer CLI · Agency Studio · Ground Zerro research

<img src="https://img.shields.io/badge/version-5.30.0--alpha.19-152638?style=flat-square&labelColor=080E18&color=74EAF2" alt="Version 5.30.0-alpha.19">
<img src="https://img.shields.io/badge/release-development%20alpha-D4AD67?style=flat-square&labelColor=080E18" alt="Development alpha">
<img src="https://img.shields.io/badge/Node-24%20recommended-152638?style=flat-square&logo=nodedotjs&logoColor=74EAF2" alt="Node 24 recommended">
<a href="LICENSE"><img src="https://img.shields.io/badge/license-source--available-152638?style=flat-square&labelColor=080E18" alt="PromptWorks Dual License v1.0, source-available"></a>

[Quick start](#quick-start) · [Architecture](#architecture) · [Agents](#agent-ecosystem) · [Studio](#studio--legacy) · [Release evidence](#release-evidence) · [Documentation](#documentation)

</div>

---

## The intelligence behind your next idea

PromptWorks is a **source-available agentic development framework** for developers who want to create AI systems, not just chat with them. Use a provider-neutral SDK, specialized agents, governed tools, persistent project context and a local development workspace to connect software planning, execution and validation.

| Build | Orchestrate | Deliver |
| :--- | :--- | :--- |
| Compose specialized agents with the JavaScript SDK and provider adapters. | Assemble agent teams and reviewed workflows with Ground Zerro and project journals. | Validate engineering missions, package artifacts and preview reviewed local applications. |

**Agent G0 — The Asset** is the project's mascot and orchestration identity. AGI-G0 is a research direction, not a claim of achieved AGI.

## Agent ecosystem

<table>
<tr>
<td align="center" width="25%"><img src="assets/branding/agent-g0.webp" height="120" alt="Agent G0 — Mission Commander"><br><b>Agent G0</b><br>Mission Commander</td>
<td align="center" width="25%"><img src="assets/branding/agent-planning.webp" height="120" alt="Robot strategist with a holographic planning blueprint"><br><b>12</b><br>Planning specialists</td>
<td align="center" width="25%"><img src="assets/branding/agent-sdk.webp" height="120" alt="Robot developer holding a holographic code panel"><br><b>3</b><br>Built-in SDK agents</td>
<td align="center" width="25%"><img src="assets/branding/agent-search.webp" height="120" alt="Robot detective with a holographic magnifying glass"><br><b>6</b><br>Search adapters</td>
</tr>
</table>

**One workforce. Reusable capabilities. Explicit authority.** G0 can propose mission teams; specialists contribute declared capabilities, and the trusted host controls tool grants and execution. Expand the directory for roles, recommended skills, tools, pipeline placement and cross-domain reuse.

<details>
<summary><b>👥 Division directory · 12 planning specialists</b></summary>

All profiles are v0.1.0, **declared** rather than executable or independently verified. Their registered talent, skill and dependency arrays are empty; no tools or permissions are assigned. Talent, skill, tool/service and cross-domain reuse entries are **suggestions**, not assigned or verified capabilities. Pipeline stages reflect current planning templates where available.

| Agent / ID | Declared capability | Proposed talent · skill · tool/service | Pipeline / stage | Cross-domain reuse |
| :--- | :--- | :--- | :--- | :--- |
| <img src="src/agency/studio/icons/briefcase-business.svg" width="17" alt=""> **Executive & Operations**<br>`executive-specialist` | `project-planning` | Prioritization · scope & sequencing · journals | Scope / final review | Operations, product management |
| <img src="src/agency/studio/icons/code.svg" width="17" alt=""> **Software Engineering**<br>`software-specialist` | `software-design` | Systems thinking · architecture · Git/project reader | Design (desktop, web, AI, game) | SaaS, data platforms, integrations |
| <img src="src/agency/studio/icons/globe.svg" width="17" alt=""> **Web Development**<br>`web-specialist` | `web-design` | UX empathy · accessibility planning · browser reader | Web design | Dashboards, e-commerce, portals |
| <img src="src/agency/studio/icons/terminal.svg" width="17" alt=""> **Native Linux Development**<br>`linux-specialist` | `desktop-design` | Operational reasoning · packaging plans · project reader | Desktop design | Workstations, local utilities |
| <img src="src/agency/studio/icons/brain-circuit.svg" width="17" alt=""> **AI Engineering**<br>`ai-specialist` | `model-evaluation` | Analytical judgment · evaluation design · benchmarks | AI design | Recommendation, analytics, AI QA |
| <img src="src/agency/studio/icons/network.svg" width="17" alt=""> **Agent Development**<br>`agents-specialist` | `workflow-design` | Coordination · dependency mapping · workflow engine | Custom workflow design* | Customer support, back-office automation |
| <img src="src/agency/studio/icons/gamepad.svg" width="17" alt=""> **Game Development**<br>`game-specialist` | `game-design` | Interactive systems · mechanics planning · project reader | Game design | Simulations, training, gamification |
| <img src="src/agency/studio/icons/film.svg" width="17" alt=""> **Film Production**<br>`film-specialist` | `storyboarding` | Visual storytelling · scene planning · knowledge base | Film design | Advertising, training, presentations |
| <img src="src/agency/studio/icons/music.svg" width="17" alt=""> **Music Production**<br>`music-specialist` | `composition` | Creative sequencing · arrangement planning · knowledge base | Music design | Podcasts, sound design, education |
| <img src="src/agency/studio/icons/image.svg" width="17" alt=""> **Image Production**<br>`image-specialist` | `visual-design` | Visual composition · art direction · knowledge base | Custom visual planning* | Branding, product design, illustration |
| <img src="src/agency/studio/icons/search.svg" width="17" alt=""> **Research & Analytics**<br>`research-specialist` | `literature-review` | Critical thinking · evidence synthesis · search connectors | Research design | Market research, academic review |
| <img src="src/agency/studio/icons/shield-check.svg" width="17" alt=""> **Independent Verification**<br>`verification-specialist` | `test-planning` | Precision · acceptance design · test evidence | Independent verification | Auditing, QA, compliance |

\* Agent and image specialists are declared, but not selected by a dedicated category in the current automatic assembly-line templates. Proposed tools require integration, validation and explicit grants; creative planning does not itself generate media.

[Profile registry](ground-zerro/agent-profiles.json) · [Studio roster](ground-zerro/studio-team.mjs) · [Catalog implementation](ground-zerro/agent-registry.mjs) · [Catalog tests](ground-zerro/agent-registry.test.mjs)

</details>

<details>
<summary><b>🤖 Runtime identities · SDK agents, mission roles & personas</b></summary>

| Agent / role | Core capability | Pipeline & reuse |
| :--- | :--- | :--- |
| 🤝 `assistant` | Accurate general assistance | Intake, explanation, support |
| 💻 `developer` | Software engineering guidance | Design, implementation advice, technical education |
| 🔍 `reviewer` | Code correctness, security and maintainability review | Review, acceptance, quality assurance |
| 🧭 Agent G0 / Mission Commander | Plan and recruit 1–8 mission specialists | Mission intake, dependency planning; reusable across domains |
| 🧑‍🔧 Dynamic specialists | Task-specific role and assignment | Read-only evidence or explicitly approved workspace engineering |
| 🛠️ Repair specialist | Repair failed configured validation in an approved workspace | Bounded engineering repair |
| 🛡️ Independent reviewer | Assess deliverables and evidence without modifying files | Final review and acceptance support |

The SDK defaults are text agents, without per-agent tools assigned. Mission roles are not additional permanent catalog profiles. Custom agent creation and specialization are host-governed.

🎭 **LEGACY voice presets:** `g0` · `default` · `concise` · `mentor` · `reviewer` · `hacker` — personas change response style, not authority or capability.

[SDK agents](src/agency/index.js) · [Agent directory](src/agency/agent-directory.js) · [Dynamic workforce](ground-zerro/dynamic-workforce.mjs) · [Engineering execution](ground-zerro/workspace-execution.mjs) · [Personas](src/engine/persona.js)

</details>

<details>
<summary><b>🔎 Research directory · 6 search adapters</b></summary>

| Search agent | Source / skill | Reusable in |
| :--- | :--- | :--- |
| 🦆 `duckduckgo` | General web discovery | Research, troubleshooting |
| 🦁 `brave` | Web search API | Evidence gathering |
| 🌐 `google` | Custom Search JSON API | Domain-specific discovery |
| 💬 `reddit` | Community discussions | User feedback, issue discovery |
| 🐙 `github` | Repository search | Dependencies, code ecosystem research |
| 🤗 `huggingface` | Model discovery | AI research, model selection |

Search adapters retrieve and normalize results; they are not independent model agents. Credential requirements, live access and source reliability vary.

[Search implementation](src/search/agents.js) · [Feature matrix §2](FEATURE-MATRIX.md#2-agency-agents)

</details>

<details>
<summary><b>🛠️ Shared toolbox · skills, talents & governed capabilities</b></summary>

| Layer | Tools / services | Reusable skill |
| :--- | :--- | :--- |
| 🔎 Discovery | [Search adapters](src/search/agents.js), [GitHub reader](src/agency/github-read.js), [browser reader](src/agency/browser-reader.js) | Evidence gathering |
| 📂 Engineering | [Project indexing, dependency analysis, scaffolding](src/agency/developer-workflows.js), [Git inspection](src/agency/git-inspection.js) | Source analysis, technical planning |
| 🧠 Knowledge | [KnowledgeBase, ProtocolRegistry, SkillRegistry](src/agency/knowledge-skills.js) | Retrieval, reusable procedures |
| 🧱 Composition | [CapabilityRegistry](src/agency/capabilities.js), [ToolEngine](src/agency/tool-engine.js), [MCP adapter](src/agency/provider-tools.js) | Versioned tool bundles and host-defined tool validation |
| 🧪 Evaluation | [Research toolkit](src/agency/research.js), [talent discovery](ground-zerro/talent-discovery.mjs), [capability inheritance](ground-zerro/capability-inheritance.mjs) | Benchmarking and evidence-based candidate selection |
| ⚙️ Orchestration | [Teams](src/agency/teams.js), [workflow engine](src/agency/developer-workflows.js), [task graph](src/agency/task-graph.js) | Delegation and dependency sequencing |
| 💾 Data & execution | [Database / browser / language-server gateways](src/agency/production.js), [LEGACY tools](src/exec/tool.js) | Scoped data access and host-authorized execution |

**Reuse contract:** Talent = demonstrated strength; skill = versioned procedure; capability = compatible tool bundle; permission = explicit authority. Candidate talent compositions use bounded evaluation and do not self-promote. Registered tools, planning profiles and SDK services do not automatically grant execution. MCP is an adapter, not complete transport/server support. LEGACY and SDK governance differ.

[Foundation](FOUNDATION.md) · [Security boundaries](SECURITY.md) · [Feature matrix](FEATURE-MATRIX.md) · [Roadmap](ROADMAP.md)

</details>

<details>
<summary><b>🔄 Pipelines · who works where & how capabilities move domains</b></summary>

| Pipeline | Planning / execution flow | Reusable in |
| :--- | :--- | :--- |
| 📋 Ground Zerro assembly line | Executive → category specialists → Verification → Executive / human review | Project roadmaps |
| 🖥️ Desktop | Executive → Software + Linux → Verification → review | Native desktop apps |
| 🌐 Web | Executive → Software + Web → Verification → review | Sites, dashboards, portals |
| 🧠 AI | Executive → Software + AI → Verification → review | AI systems, evaluation |
| 🎮 Game | Executive → Software + Game → Verification → review | Games, simulations |
| 🎬 Film | Executive → Film → Verification → review | Video, education |
| 🎵 Music | Executive → Music → Verification → review | Audio production |
| 📚 Research | Executive → Research → Verification → review | Research, evidence synthesis |
| 🚀 Mission control | G0 → dynamically recruited specialists → independent review; approved engineering adds configured checks / bounded repair | Reviewed local software missions |
| 🔧 SDK workflow | Host-defined agent stages → dependencies / conditions → review | Business and developer processes |

The seven category-specific assembly-line designs above are **planning templates**, not automatic execution pipelines. Unclassified requests require clarification. Runtime workflows and mission execution are separate, with explicit prerequisites and approval.

**Example of proposed cross-domain reuse:** Research's evidence synthesis can support software dependency selection, AI model evaluation and film pre-production; Verification's acceptance design can be reused across every division. Move a reviewed procedure and its evidence—not the original agent's permissions.

[Assembly line](ground-zerro/assembly-line.mjs) · [Workforce proposal](ground-zerro/workforce-proposal.mjs) · [Assembly-line tests](ground-zerro/assembly-line.test.mjs) · [Mission control](ground-zerro/mission-control.mjs) · [SDK workflow tests](test/developer-workflows.test.js)

</details>

<sub>Evidence pointers: feature IDs 02.01–02.09 (agents), 05.07–05.12 (tools), 07.04–07.08 (workflows), 09.06–09.07 (skills/protocols) in the <a href="FEATURE-MATRIX.md">feature matrix</a>. See linked source and existing tests for scope; this directory does not change feature classifications or certify integration.</sub>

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
