# Batch 81 — Agency Studio GNOME launcher and reliable local startup

Version: v5.29.0-alpha.1. Baseline: Batch 80. Additive Alpha development, no formal acceptance promotion.

## User-facing changes

- New application-menu entry **PromptWorks Agency Studio**, `Terminal=false`, with the exact user-supplied logo converted from WebP to 512px PNG, preserving transparency. Original logo is byte-identical to the existing Agency Studio artwork. The CLI launcher remains separate and unchanged.
- Manjaro and Ubuntu GNOME target: no-root, per-user systemd service, XDG data/config/state paths, absolute Node executable so NVM-installed Node works without loading a shell profile. The menu provides Open, Open Journals and Stop actions. No autostart or service startup during installation.
- Free loopback port chosen by the OS, existing service reused on repeated launches, no port killing or guessed PIDs.
- Short-lived, one-use desktop connection handoff, automatic sign-in from the icon, clear in-page disconnect control. No persistent bearer credential or browser cookie/storage introduced; normal manual session flow retained.
- Earlier port validation and cleanup on startup failure, SIGINT and SIGTERM for the manual launcher.
- Existing dedicated Batch 80 journal registry detected without a vault scan. User desktop state persisted separately across launcher upgrades; previous paths/data are not migrated automatically.

## Installation

See [docs/DESKTOP-LAUNCHER.md](docs/DESKTOP-LAUNCHER.md) for detailed install and troubleshooting. From the project root: `npm ci --no-audit --no-fund`, then `npm run install:studio-launcher`. Open **PromptWorks Agency Studio** from GNOME's application grid. The app opens in the default browser, not a native application window. Stop the service using its menu action before installing a replacement launcher.

## Candidate evidence mapping

| Requirement | Candidate source | Candidate verification |
|---|---|---|
| 11.03 — GNOME desktop launcher (I) | scripts/install-studio-launcher.mjs; ground-zerro/desktop-install.mjs; ground-zerro/desktop-control.mjs; examples/desktop-launcher.mjs; examples/desktop-studio-service.mjs | ground-zerro/desktop-launcher.test.mjs; desktop-file-validate; live GNOME pending |
| 11.07 — REST API server (P) | src/agency/integration.js; ground-zerro/desktop-handoff.mjs | ground-zerro/desktop-http-route.test.mjs; test/desktop-studio.test.js (normal dependency-backed test pending) |
| 11.08 — Web dashboard (P) | src/agency/studio.js; src/agency/studio/index.html, studio.js, studio.css | ground-zerro/desktop-ui.test.mjs |
| 10.02 — Credential management (I) | ground-zerro/desktop-handoff.mjs; desktop-control.mjs; explicit browser exchange | ground-zerro/desktop-launcher.test.mjs; desktop-http-route.test.mjs |
| 11.10 — Headless execution mode (A, unchanged historical status) | examples/start-studio.mjs; examples/desktop-studio-service.mjs | ground-zerro/studio-startup.test.mjs |

## Verification and release limits

Node 24.24.0: 183 tests, 182 passed, 0 failed, 1 explicitly skipped (actual Unix socket bind blocked by workspace sandbox with EPERM). The skip requires the environment flag `G0_SANDBOX_IPC_UNAVAILABLE=1`; normal desktop runs do not set it. Real loopback HTTP fixture tests, extracted actual HTTP handler tests, renderer state tests, XDG file generation and real desktop-file-validate checks passed. The manual startup fake-resource tests passed. Shell and JavaScript syntax checks, HTML duplicate ID and label checks passed. Raw evidence: `ground-zerro/verification/g081-tests.log`.

The actual user systemd instance is unavailable here; systemd-analyze verify also could not set up its working directory. Chromium executable and project dependency installation are unavailable; normal framework-import test, full framework suite, exact launcher/browser end-to-end startup, IPC, actual Manjaro and Ubuntu GNOME use remain pending. The launcher is designed for their standard systemd GNOME sessions, not certified there. No formal acceptance promotion: historical register remains 90/131 with 41 outstanding.
