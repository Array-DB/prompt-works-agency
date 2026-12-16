# Batch 80 — Obsidian Journals workspace

Version: v5.29.0-alpha.1. Baseline: Batch 79. This is an additive Alpha UX and local vault setup increment, not a feature acceptance promotion.

## What's included

- Bundled Obsidian starter vault in `examples/obsidian-vault/`: central intake note, linked Home, project entry and daily review templates, human review log, optional cyan/navy CSS snippet. No community plugins, external resources, or automatic plugin configuration.
- Two clearly labeled starter projects. They demonstrate registry intake; they are not personal records or execution instructions.
- `examples/setup-obsidian-journal.mjs`: explicit local creation, preservation, registration, and optional snapshot publication using existing registry and synchronization services.
- Improved Studio Journals: four real metrics (including current continuity), registry read time (not sync time), category filter, ordering, richer project cards, clear filters and an Obsidian source-note bridge. The application opens the fixed Obsidian URI only when a user clicks the link.
- Copyable setup and launch commands and a header batch label update. All six inspection views and grounded data boundaries are preserved.

## Quick start (Manjaro/Linux)

The following commands are run in the extracted PromptWorks project root. They use separate, dedicated directories outside the project repository, with no fixed server port.

```bash
VAULT="$HOME/PromptWorks-G0/Obsidian/Prompt Works G0 Journals"
REGISTRY="$HOME/PromptWorks-G0/Journal Data/registry"
CONTINUITY="$HOME/PromptWorks-G0/Journal Data/continuity"
node examples/setup-obsidian-journal.mjs "$VAULT" "$REGISTRY" "$CONTINUITY" --snapshots
```

Open the vault folder manually in Obsidian and select `Home.md`. Optional: enable the included **promptworks-journal** CSS snippet in Obsidian's Appearance settings. For the built-in Templates feature, select the `Templates` folder in its settings if desired; manual copy/paste also works.

```bash
G0_PROJECT_REGISTRY="$REGISTRY" G0_CONTINUITY_REGISTRY="$CONTINUITY" STUDIO_PORT=0 npm run g0:studio
```

Connect using the session token displayed by the server, visit Journals, and refresh. For the Open in Obsidian link, use the actual vault name as shown in Obsidian (the starter defaults to **Prompt Works G0 Journals**). The link is constructed from a fixed open action and an encoded name. No token, local path, or journal data is transferred. Obsidian's desktop protocol handler must be installed and able to identify the vault; external app launch is not verified here. See [Obsidian URI documentation](https://obsidian.md/help/uri).

After editing the source note, rerun setup (it preserves existing files and registers the current revision), or use the existing register-journal command. Pass `--snapshots` only when you want generated planning notes. The separate sync CLI remains available. Refresh in Studio is a registry read, not a vault sync.

## Safety and limitations

The initializer publishes the bundled starter files with exclusive temporary writes and no-replace hard links. It refuses to seed an existing nonempty folder missing the source note, rejects known symlinks/non-regular file destinations, and preserves existing starter file bytes. Data paths must be separate, non-nested directories. Registry and continuity locks remain exclusive. Setup is sequential, not a multi-file transaction: a later failure can leave earlier successfully created files or registered revisions; retry is safe for existing files, and edited generated notes remain conflicts. External concurrent replacement and crash recovery are not certified.

Snapshots use the existing immutable generated JSON-in-Markdown format, which can include private planning/checkpoint data. Do not commit the vault or registry, share private snapshots without review, or rename repeated level-two headings without understanding project identity. Deleting or renaming an intake heading does not remove existing registry records; edit the standalone starter before its first import if you prefer a personal-only registry. No background watcher is enabled, no reverse sync is introduced, no registry mutation is exposed through Studio, and no agent execution/approval is granted. The browser only reads existing authenticated overview data; the vault name and open URI are local browser input.

## Candidate evidence mapping

| Feature | Candidate source | Candidate verification |
|---|---|---|
| 03.07 — Journal system (I) | ground-zerro/obsidian-vault.mjs; examples/setup-obsidian-journal.mjs; examples/obsidian-vault/; unchanged journal-intake, project-registry, obsidian-sync | ground-zerro/obsidian-vault.test.mjs; journals-report and lifecycle regressions |
| 11.08 — Web dashboard (P) | src/agency/studio/index.html, studio.css, studio.js | ground-zerro/journals-ui.test.mjs; examples/verify-journals-browser.mjs (browser run pending) |

Node 24.24.0: 169/169 Ground Zerro tests pass, including six new local vault lifecycle tests and three additional UI state tests. JavaScript syntax checks pass, and the HTML parser found no duplicate IDs or invalid explicit label references. See `ground-zerro/verification/g080-tests.log`. The real setup CLI completed against a disposable directory and produced a loaded two-project overview; the local npm pack dry run included the bundled vault snippet and setup files.

No real Chromium executable, live Obsidian application, personal vault, authenticated browser/HTTP, clean locked dependency installation, full framework suite, or Manjaro verification was available here. The test DOM double exercises projection and interactions, not pixel rendering. No claim of live protocol launch or accessibility certification. Historical formal acceptance remains 90/131, 41 outstanding.
