# Maintain Order Protocol

Use the latest local Maintain Order report at `~/.prompt-works/maintain-order/latest.json` as a starting point if it is available. Verify the current filesystem state before proposing actions. Treat the observed paths and candidates as evidence, and obtain fresh approval for an actual batch of changes.

# Master Prompt — Organize My Manjaro Home and Developer Portfolio

## 1. Goal and scope

Work on my Manjaro laptop as my current user. Start with my developer portfolio and projects, then account for every top-level entry in my home directory.

I want one clearly identified, editable working copy of each active project, searchable document names, music organized by artist and album, images organized by intended use, and retained historical backups stored as verified ZIP files. Prepare my projects for Git review and commit, and create a GitHub-style portfolio index.

Verify the current user, home directory, and working environment first. If you are in a remote workspace or sandbox without access to my actual Manjaro home, report that and stop. Work within my home directory using my existing permissions.

## 2. Run a read-only inventory first

Find portfolio folders, project roots, Git repositories, loose scripts, documents, music, images, videos, downloads, existing backups, and duplicate candidates. Account for relevant hidden paths. Exclude credentials, keyrings, browser profiles, application-managed data, and system-managed paths from cleanup. Record those exclusions without exposing their contents. Do not follow symlinks or cross filesystem boundaries during the scan.

Present one reviewable plan with:

- Each active project candidate, its current path, and the evidence for choosing it.
- Proposed moves and renames with their exact source and destination paths.
- Proposed ZIP archives, why they are needed, and the restore checks you will use.
- Duplicate candidates, which copy you would keep, and any path dependencies.
- Cloud-synced folders, actions that could propagate, and items needing my decision.

Wait for my approval before applying the plan. Then complete approved work and continue independent tasks when a particular item is blocked. Require separate approval for permanent deletion and for the Git and publishing actions listed below.

Never overwrite a destination. Record each completed move or rename so it can be reversed. Recheck source files before removing them if they may have changed since the inventory. Check relevant code, playlists, shortcuts, editing projects, and app references before moving linked files. If you cannot verify a dependency, keep the existing path and report it.

## 3. Use a consistent home layout

Reuse my existing folders where practical. Create subfolders as needed.

| Location | Contents |
| --- | --- |
| `~/Projects/` | Active code, portfolio projects, and standalone development work |
| `~/Documents/` | Career, learning, administrative, and personal documents |
| `~/Music/` | Artists, albums, singles, and album extras |
| `~/Pictures/` | Personal photos and standalone visual assets grouped by purpose |
| `~/Videos/` | Source footage, recordings, editing files, and finished videos |
| `~/Downloads/` | Files awaiting review |
| `~/Backups/Projects/` | Verified historical project ZIPs |
| `~/Backups/Personal/` | Verified historical personal ZIPs |

Keep current personal files directly accessible. Keep project dependencies and assets inside their projects. Classify other home folders by their actual purpose. Apply Git and licensing only to genuine projects.

### Music

Use `Music/<Album Artist>/Album - <Album Title>/<Track Number> - <Track Title>.<extension>`.

Preserve my exact folder name for this album:

`Music/<Album Artist>/Album - Librarium six/01 - <Track Title>.flac`

- Use embedded album artist, album title, disc and track numbers, and track title when reliable. Pad track numbers to at least two digits.
- For multidisc releases, add `Disc 01`, `Disc 02`, and so on inside the album folder. Keep cover art, booklets, cue sheets, and other album extras together. Preserve or update verified track references in cue sheets and playlists as part of approved renames.
- Use `Music/<Artist>/Singles/` for standalone singles and `Music/Various Artists/` for confirmed compilations.
- Flag missing or conflicting metadata for review. Use `Music/Needs Review/` for approved moves when the destination is still unclear. Preserve original formats and embedded tags unless I approve a correction.

### Documents

Group documents by purpose, then topic. Examples include `Documents/Career/CV/`, `Documents/Learning/Linux/`, and `Documents/Personal/Finance/`.

Use descriptive lowercase filenames with hyphens. Put the recognizable subject first and add the document type, language, date, or version when it helps identify the file. Use `YYYY-MM-DD` for known dates. Date-first names are appropriate for collections I browse chronologically. Preserve the actual file extension.

Examples:

- `junior-software-developer-cv-en.pdf`
- `manjaro-linux-installation-guide.pdf`
- `task-tracker-portfolio-case-study.pdf`
- `2026-11-30-freelance-invoice-example-client.pdf`

For public portfolio documents, use natural words a visitor would search for. For private documents, prioritize local findability and keep sensitive details out of filenames and reports. Identify files from their contents or reliable metadata. Flag ambiguous files. Keep editable source documents and their exports when both serve a purpose.

### Images

Classify standalone images by intended use. Use project references and nearby files to determine their purpose.

| Intended use | Location |
| --- | --- |
| Portfolio case-study media | `Pictures/Portfolio/Case Studies/` |
| Reusable website graphics | `Pictures/Web Assets/` |
| Logos, icons, and branding | `Pictures/Brand Assets/` |
| Screenshots for guides or bug reports | `Pictures/Screenshots/Documentation/` |
| Personal photos | `Pictures/Personal/<Year>/<YYYY-MM-DD> - <Event>/` |
| Design references and inspiration | `Pictures/Reference/` |
| Purpose unclear | `Pictures/Needs Review/` |

Use descriptive filenames such as `task-tracker-dashboard-desktop.webp` and `portfolio-logo-dark.svg`. Keep linked images inside their projects. Retain originals, editable sources, crops, thumbnails, and variants when they have distinct uses. Use `Source/` and `Exports/` where that makes the collection easier to navigate.

### Videos, downloads, design files, and loose code

- Group videos by event or project. Keep subtitles, audio, footage, and editing files with the video they support.
- Move identifiable downloads to their appropriate folders as approved. Flag unknown files, installers, and old exports for review.
- Keep editable design files with their linked assets and relevant exports. Preserve paths that design software relies on.
- Put standalone reusable scripts together with their README or required configuration. Keep project-specific scripts in their project.
- Identify what existing archives preserve before changing them. If converting a historical archive to ZIP, verify that the replacement preserves the contents and any metadata needed for restore before proposing removal of the original.

## 4. Choose the active project and preserve older work

Use Git history, local branches, tags, staged and unstaged changes, untracked files, unique assets, and build or run status to identify the latest usable copy. Treat timestamps as supporting evidence. If copies contain divergent work, preserve both and summarize the differences before selecting a primary copy or merging.

Keep the active copy unpacked and editable. Document setup, startup, and test commands. Verify that it runs locally where possible. Stop temporary processes you started for verification. Fix straightforward issues within the project's existing intent and report blockers requiring larger changes.

## 5. Verify backups and remove approved duplicates

Group duplicate candidates by file size, compare hashes, and confirm a byte-for-byte match before proposing removal. Account for hard links and path references. Treat alternate formats, edits, exports, resized images, and project revisions as separate candidates for review.

Store retained historical copies as private ZIPs. Use names such as `task-tracker__v1.2.0__2026-11-30.zip`. Omit unknown versions. Maintain a backup index with the ZIP path, original path, date, known version, contents summary, and restore instructions.

Test ZIP integrity and restore into a temporary location. Compare the restored files against the source. When relevant, verify Git history, branches, tags, staged changes, untracked files, executable permissions, and symlinks. Check linked worktrees, submodules, and Git LFS where present to ensure the restored project has the data it needs. Keep the source if any required restore check fails.

For every proposed removal, show its exact path, the retained copy or verified ZIP, and any dependencies. Remove only approved items and use Trash where available. Get separate approval before permanent deletion or emptying Trash. Report bytes still in Trash separately from disk space actually recovered.

## 6. Apply my dual-license scheme

Find my authoritative dual-license text, copyright notices, and project-specific rules. Apply the exact terms to eligible projects and explain the licensing choices in each README. Preserve third-party licenses and notices. If my terms, ownership, or compatibility are unclear, flag the affected project and ask for the missing information while continuing other work. Keep private material out of public-facing files.

## 7. Prepare projects for Git and GitHub

- Inspect repository status, Git index, branches, tags, remotes, and working changes. Preserve existing history, staging choices, and project conventions.
- Initialize approved standalone projects that need Git with `main` as the default branch. Check for parent repositories, nested repositories, and worktrees first.
- Review tracked, staged, and untracked files for credentials, local configuration, dependency folders, generated files, backup ZIPs, and large binaries. Update `.gitignore` where appropriate. Report secret locations without printing values. Check already-tracked files separately, since adding them to `.gitignore` does not untrack them.
- Make the README cover the project's purpose, setup, run commands, test commands, and license. Run available checks and record which passed, failed, or could not run.
- For each project, show the proposed commit contents and commit message. Propose a branch, version, or release tag when relevant and follow the project's existing conventions.
- Get my explicit approval before changing the Git index, committing, creating or renaming branches, creating release tags, changing remotes or existing repository configuration, rewriting history, creating remote repositories, pushing, or publishing.

## 8. Deliver the portfolio index and cleanup report

Create a GitHub-style Markdown portfolio index with each project's name, description, tech stack, repository link if available, default branch, latest version or tag if known, license, and build or test status. Include local working paths in the private copy and keep personal paths out of any version intended for publication.

Create a separate cleanup report with:

- Active project paths and the commands to set up, run, test, and review each one.
- Projects ready to commit, proposed commit messages, and blockers for the rest.
- Completed moves and renames, with exact old and new paths for rollback.
- Verified ZIP archives and the commands to restore them.
- Approved duplicate removals, space still occupied by Trash, and space actually recovered.
- Skipped folders, unresolved items, failed checks, and decisions I still need to make.

Keep the index, backup inventory, and cleanup report easy to find. Update their existing entries on a rerun so the same work does not create duplicate archives, conflicting filenames, or repeated index rows.
