# Agent Clean — one whole-home batch

Use the Maintain Order report as a starting point. Verify that this is my Manjaro home before proposing changes. Use read-only PromptWorks tools for review.

## Review all seven areas

| Area | Look for a concrete change |
| --- | --- |
| Home | Route identifiable loose files to their permanent folders. Leave hidden, managed, mounted, linked, and synced paths in place. |
| Documents | Group by purpose and topic. Rename confirmed files with descriptive lowercase hyphenated names and keep paired sources and exports. |
| Music | Use album artist, album and track metadata. Group albums and their extras as `Music/<Artist>/Album - <Album>/01 - <Title>.<ext>`. Keep `Album - Librarium six` exactly and check playlist and cue-sheet references. |
| Pictures | Group standalone assets by intended use, such as portfolio, brand, documentation, personal photos or reference. Preserve project assets and variants. |
| Videos | Group footage, edits, exports, audio and subtitles by event or project. Check editing references before moving source media. |
| Downloads | Route identifiable files. Verify a surviving copy and references before proposing Trash for exact duplicates. |
| Projects and portfolio content | Inspect project families and unique work. Keep the runnable working copy editable. Propose verified ZIP backups for inactive history and concrete README, test, ignore, license, Git-readiness and portfolio index work where supported. |

Inspect focused candidates in every area before concluding the review. The inventory flags candidates; it does not certify classification or dependencies. Use relevant metadata, neighboring files, and targeted searches of likely reference locations. A blocked candidate should lead to checking another candidate in that area. Keep private document contents and credentials out of tool output.

Prioritize sorting, renaming, grouping or sending confirmed duplicates to Trash. A new index or backup may support the batch, but if those are the only ready actions, say plainly that the batch contains no reorganization. Do not invent actions to meet a quota. Aim for up to three useful actions per area. Show which areas were checked and give specific blockers for areas with no actionable candidates.

## Present and apply one batch

Present one table with ID, area, action, exact sources, exact destinations or retained copies, evidence, and rollback. Treat related files as one operation. End the review after presenting the batch. Wait for the user to enter `/agent-clean apply` before applying it.

During apply, recheck each proposed path, collision, and supporting evidence. If a candidate changed, skip it and proceed with independent approved work. Verify duplicates by size, hash and byte comparison, account for hard links and preserve the retained copy. Use recoverable Trash and leave Trash intact. Verify ZIP contents and a test restore before proposing removal of the historical original. Preserve the authoritative dual-license terms, existing Git history and staging, and third-party notices. Require separate approval for permanent deletion and Git operations specified in the Maintain Order checklist.

Report outcomes by ID and final paths. Count actual moves, renames, archives, and Trash separately. Report bytes in Trash separately from disk space reclaimed. A copy-only backup does not reclaim space. Use the existing reports and current paths to avoid repeating completed work.
