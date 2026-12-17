# PromptWorks · Visual identity

The **Intelligence Atelier** is the creative direction for presenting PromptWorks: sophisticated developer tooling with Agent G0 as its recognizable character. The product name remains **PromptWorks Agency**; the phrase is a design direction, not a product rename.

## Palette

| Token | Hex | Role |
| :--- | :--- | :--- |
| Graphite | `#080E18` | Canvas and dark background |
| Midnight | `#152638` | Cards, panels and dividers |
| Signal cyan | `#74EAF2` | Architecture links, icons and active states |
| Champagne gold | `#D4AD67` | Emphasis, pending evidence and identity |
| Frost | `#F1F5F9` | Primary text |
| Mist | `#AABFCE` | Secondary text |

Use a dark canvas with cyan and gold sparingly; keep high-contrast type, generous margins and one clear focal point per visual. Use plain system sans-serif fonts for portable graphics. The dark diagrams have an opaque backing so they work in GitHub's light and dark themes. Do not rely on color alone for meaning.

## Asset placement

| Asset | Purpose and placement |
| :--- | :--- |
| [Agency team](../assets/github-showcase/agency-team-new.webp) | Main repository hero; conceptual team branding |
| [CLI banner](../assets/branding/hero-banner.webp) | Dedicated LEGACY CLI material, not the SDK's main hero |
| [Agent G0](../assets/branding/agent-g0-orchestrator.webp) | Mascot feature, orchestration concept |
| [The Asset poster](../assets/branding/agent-g0-poster.webp) | Launch announcements and storytelling |
| [Mascot](../assets/branding/mascot.webp) | Small logo treatment and closing brand signature |
| [Command center](../assets/branding/command-center.webp) | Candidate social-preview source; compose a dedicated crop before upload |
| [Architecture infographic](../assets/branding/repository-architecture.svg) | Explain entry points and framework relationships, not integration parity |
| [Release evidence chart](../assets/branding/repository-release-evidence.svg) | Communicate recorded accepted/open and pass/fail counts |
| [Journals desktop](../assets/github-showcase/journals-desktop.webp) | Actual alpha.19 desktop interface (unconfigured project library) |
| [Studio mobile](../assets/github-showcase/studio-mobile.webp) | Actual compact alpha.19 interface |
| [LEGACY interface](../assets/legacy-interface-preview.webp) | Historical 5.29 terminal UI; label its version |
| [Mission Control](../assets/github-showcase/mission-control-setup.webp) | Setup-state screenshot; do not imply successful launch |
| [World Model](../assets/branding/world-model-ground-zerro.webp) and [neural network](../assets/branding/neural-network.webp) | Research concept art; not measurements or evidence of learned AGI |

## Graphics and icon rules

- Use local WebP for cinematic artwork and screenshots; use self-contained SVG for diagrams and numerical graphs. Supply descriptive alt text and legible text alternatives.
- Reuse the repository's [Studio icon set](../src/agency/studio/icons/) for UI meaning where compatible. Keep outline icons consistent and avoid decorative icon clutter. The new documentation infographics use simple matching line icons.
- Use one hero, one overview diagram, a curated gallery of genuine screenshots, and a concise evidence chart in the README. Keep secondary artwork here rather than repeating it in the main narrative.
- Images containing interface errors or setup requirements must be captioned accurately. Check screenshots for tokens, personal paths and private data before publishing new ones.
- Refresh the evidence chart only when the linked [acceptance register](ACCEPTANCE-5.29.md) or [release evidence](../ALPHA19-APPLICATION-RUNTIME.md) changes. Never use a targeted test result as a full-suite result. Retain the version and verification limitations.
- Keep GitHub status badges descriptive. A passing build badge must reflect actual CI, not a historical test.

## Audio & social preview

The [original Ground Zerro theme](../assets/audio/README.md) is available as a separate media link. Do not autoplay audio. For a future repository social preview, use a 1280 × 640 composition with a clean hero, main title and safe margins. Upload it in repository settings after a manual preview check; updating the README alone does not set the GitHub social card.

## Publication

Changes to these graphics should not alter the framework's behavior, existing assets, permissions or license. All artwork remains subject to the [PromptWorks Dual License v1.0](../LICENSE). No concept art or past release results establish production certification or achieved AGI.
