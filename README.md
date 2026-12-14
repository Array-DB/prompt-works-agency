<p align="center">
  <img src="assets/branding/hero-banner.webp" width="100%" alt="PromptWorks Agency — black, neon cyan and metallic gold cinematic brand banner" />
</p>

<h1 align="center">PROMPTWORKS AGI-G0</h1>
<h3 align="center">GROUND ZERRO · AGENT G0 · AGENCY STUDIO</h3>
<p align="center"><strong>A multi-provider developer toolkit and research workspace for human-governed AI workflows.</strong></p>

<p align="center">
  <a href="https://github.com/Array-DB/prompt-works-agency"><img src="https://img.shields.io/badge/Project-PromptWorks-00D9F7?style=for-the-badge" alt="PromptWorks" /></a>
  <img src="https://img.shields.io/badge/Version-v5.29.0--alpha.1-E4B75C?style=for-the-badge" alt="Version v5.29.0-alpha.1" />
  <img src="https://img.shields.io/badge/Release-Research%20Alpha-222A35?style=for-the-badge" alt="Research Alpha" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D22.5-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js 22.5 or later" />
  <a href="https://github.com/Array-DB/prompt-works-agency/actions/workflows/alpha-smoke.yml"><img src="https://github.com/Array-DB/prompt-works-agency/actions/workflows/alpha-smoke.yml/badge.svg" alt="Alpha smoke checks" /></a>
</p>
<p align="center">
  <a href="#the-asset--agent-g0">Agent G0</a> ·
  <a href="#agency-studio">Studio</a> ·
  <a href="#official-original-theme-soundtrack">Soundtrack</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#release-integrity">Release Integrity</a>
</p>

---

> [!IMPORTANT]
> **Source-available research Alpha.** This project is not a production-ready AGI system. Formal acceptance, live Studio integration and independent security verification are incomplete. See [SECURITY.md](SECURITY.md), [FEATURE-MATRIX.md](FEATURE-MATRIX.md) and [the current release guide](docs/RELEASE-5.29.0-alpha.1.md).

## OVERVIEW

Prompt Works Agency combines a terminal developer toolkit, JavaScript SDK and local browser workspace. GROUND ZERRO is the research framework; Agent G0 is the fictional brand identity.

## QUICK START
**Requirements:** Linux (Manjaro supported as a target), Node.js 22.5+ (Node.js 24 recommended), npm and Git. Chromium is optional for browser verification.

```bash
# Clone the official existing repository
git clone https://github.com/Array-DB/prompt-works-agency.git
cd prompt-works-agency

# Install exactly the locked dependency tree
npm ci --no-audit --no-fund

# Validate the CLI and run its current repository test suite
npm run smoke-test
npm test

# Launch the existing Studio in offline research mode
# The branding-only GitHub update does not modify Studio port handling.
npm run studio -- --offline --research
```

Open the **actual local URL printed by the server**, enter the generated session token if requested and stop it using `Ctrl+C`. The existing repository currently uses its original Studio port configuration; the brand deployment does not silently alter it.

### Developer CLI

```bash
npm start -- --help
npm start -- chat
```

The CLI supports integrations with Anthropic, OpenAI, Google Gemini, Ollama, OpenRouter and a separate ChatGPT/Codex CLI bridge, subject to provider setup and support. Never commit API keys, `.env` files or local registries.

## AGENCY STUDIO
<p align="center"><img src="assets/branding/studio-banner.webp" width="100%" alt="Agency Studio brand artwork" /></p>

Agency Studio provides a local browser workspace for inspecting project workflows, research, system evidence and governed operations. It includes a visualized CONSTRUCT_CUBE, Agent G0 identity, Neural Network, Neural Capability Matrix and PROMPT WORKS JOURNALS. Some modules are research prototypes or read-only views, not production execution systems.

<p align="center"><img src="assets/branding/agency-team.webp" width="100%" alt="PromptWorks agency team concept art" /></p>

<details>
<summary>Original Home artwork</summary>

### Original Home artwork

<p align="center"><img src="assets/branding/agency-home-art.webp" width="48%" alt="Original Agent World Model and Agent G0 The Asset poster displayed in Studio Home" /></p>

Artwork is concept illustration, not evidence of live agent autonomy or physical sensing.


</details>

## ARCHITECTURE
```mermaid
flowchart TD
    H[Human developer] --> C[CLI / SDK]
    H --> S[Agency Studio]
    C --> F[Research framework]
    S --> F
    F --> E[Evidence and review]
    F --> P[Project planning]
    E --> R[Human approval]
    P --> R
```

*Conceptual overview, not a runtime dependency diagram.*


| System | Responsibility | Current boundary |
| :-- | :-- | :-- |
| **Prompt Works Agency** | Multi-provider developer CLI and SDK | Provider setup required for live calls |
| **GROUND ZERRO** | Experimental agent capability framework | Research / Alpha |
| **Agent G0** | Fictional character and Studio identity | No independent authority |
| **Agency Studio** | Local browser workspace | Authentication and live testing required |
| **CONSTRUCT_CUBE** | Structured orchestration views | Human-governed design |
| **Effecto Motor / Rotors** | Controlled stateful coordination | Bounded recorded workflows |
| **Neural Network** | Conceptual and recorded connectivity | Not autonomous intelligence |
| **Neural Capability Matrix** | Capability relationships and lineage | No automatic talent promotion |
| **PROMPT WORKS JOURNALS** | Project intake, revisions, planning, continuity | No implicit execution authorization |
| **Governance** | Permission boundaries, records and review | Independent verification pending |

<details>
<summary><strong>Explore the system artwork</strong></summary>

### Neural Network
<img src="assets/branding/neural-network.webp" width="100%" alt="Neural Network original artwork" />

### Neural Capability Matrix
<img src="assets/branding/neural-capability-matrix.webp" width="100%" alt="Neural Capability Matrix original artwork" />

### Spatial World Model
<img src="assets/branding/world-model-ground-zerro.webp" width="100%" alt="Spatial World Model conceptual artwork" />

The World Model is a virtual research concept. This artwork does not indicate deployed through-wall sensors, physiological tracking or audio capture.

</details>

## PROMPT WORKS JOURNALS
Project notes can be interpreted into persistent, revision-aware project records. The framework proposes specialist teams, assembly-line tasks, continuity checkpoints and generated Obsidian snapshots. Original notes are preserved. A proposed plan **does not grant authorization** to execute tasks, edit the original journal or expand capabilities.

This describes the separate development snapshot, not verified functionality of the current GitHub checkout. See the [release guide](docs/RELEASE-5.29.0-alpha.1.md).

## THE ASSET — Agent G0
<table>
  <tr>
    <td width="43%" align="center"><img src="assets/branding/agent-g0.webp" width="320" alt="Agent G0, the official fictional mascot of PromptWorks" /></td>
    <td valign="middle"><h3>AGENT G0</h3><h4>THE ASSET</h4><p>The signature fictional character at the heart of the PromptWorks visual identity: grounded engineering, ambitious creative research, and human-governed agent workflows.</p><p><strong>GROUND ZERRO</strong> is the research framework. <strong>Agency Studio</strong> is its local inspection and operations interface. <strong>Prompt Works Agency</strong> remains the multi-provider developer CLI.</p></td>
  </tr>
</table>

### The official Agent G0 visual series

<table>
  <tr>
    <td align="center" width="33%"><img src="assets/branding/agent-g0.webp" width="100%" alt="Agent G0 — The Asset mascot" /><br /><strong>THE ASSET</strong></td>
    <td align="center" width="33%"><img src="assets/branding/agent-g0-orchestrator.webp" width="100%" alt="Agent Master Orchestrator — cinematic illustration" /><br /><strong>MASTER ORCHESTRATOR</strong></td>
    <td align="center" width="33%"><img src="assets/branding/agent-g0-poster.webp" width="100%" alt="Agent G0 — The Asset poster" /><br /><strong>AGENT G0 POSTER</strong></td>
  </tr>
</table>

## OFFICIAL ORIGINAL THEME SOUNDTRACK
<p align="center"><strong>GROUND ZERRO — THE ASSET</strong><br />Original cinematic electronic instrumental · 42 seconds · MP3</p>

<p align="center">
  <a href="assets/audio/ground-zerro-the-asset-theme.mp3"><img src="https://img.shields.io/badge/%E2%96%B6_LISTEN-THE_ASSET_THEME-00D9F7?style=for-the-badge&logo=musicbrainz&logoColor=black" alt="Listen to the Agent G0 theme soundtrack" /></a>
  <a href="assets/audio/ground-zerro-the-asset-theme.mp3?raw=1"><img src="https://img.shields.io/badge/%E2%86%93_DOWNLOAD-MP3-E4B75C?style=for-the-badge" alt="Download original theme soundtrack MP3" /></a>
</p>

The theme was created specifically for this project using synthesized sounds, without external song samples. GitHub does not autoplay audio inside repository READMEs. [Audio notes](assets/audio/README.md).

## RELEASE INTEGRITY
| Batch 78 recorded evidence | Value |
| :-- | --: |
| G0 unit/regression tests | **156 passed** |
| G0 test failures | **0** |
| Formal requirements accepted historically | **90 / 131** |
| Open requirements | **41** |
| Full-framework checks | **Not established for Batch 78** |
| Stable release gate | **Blocked** |

These are **historical local Batch 78 results from a separate development package**, not verified results for the current GitHub `main` checkout or GitHub Actions. No production readiness or independent security certification is implied.

```bash
npm run smoke-test
npm test
npm run acceptance
npm run release:check
```

## DOCUMENTATION
- [Project architecture](ARCHITECTURE.md)
- [Agency framework](AGENCY.md)
- [Foundation](FOUNDATION.md)
- [Feature matrix](FEATURE-MATRIX.md)
- [Roadmap](ROADMAP.md)
- [Security](SECURITY.md)
- [Contribution guidelines](CONTRIBUTING.md)
- [Changes](CHANGES.md)
- [Current release guide](docs/RELEASE-5.29.0-alpha.1.md)
- [Brand asset usage](assets/branding/README.md)
- [Original music](assets/audio/README.md)

## LICENSE & CREDITS
Source-available under the [PromptWorks Dual License v1.0](LICENSE); commercial use requires a separate license. **Not OSI open source.** Original visual assets are published as part of the project's identity; consult the applicable license before reuse.

<p align="center"><img src="assets/branding/mascot.webp" width="96" alt="PromptWorks mascot" /></p>
<p align="center"><strong>THE ASSET HAS A HOME.</strong><br />PROMPTWORKS · GROUND ZERRO · AGENT G0 · AGENCY STUDIO<br /><sub>Created by Antonio · <a href="https://github.com/Array-DB/prompt-works-agency">Array-DB/prompt-works-agency</a></sub></p>
