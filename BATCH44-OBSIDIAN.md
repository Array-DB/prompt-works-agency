# Batch 44 — Obsidian synchronization

Run `node examples/sync-obsidian.mjs VAULT REGISTRY CONTINUITY` after registering journal revisions. Generates immutable Markdown snapshots under `Ground Zerro Generated/<project-id>/`, with a source wikilink, roadmap, workforce, capability assessment and matching planning checkpoints. Existing identical notes are unchanged; edited notes are reported as conflicts, never overwritten. Missing current snapshots can be recreated. Stale source revisions are skipped; stale continuity is explicitly marked and excluded. No reverse sync or execution authority.

Uses bounded reads, directory checks, exclusive registry locks and atomic no-replace hard-link publication on a local filesystem. Not a race-proof sandbox; concurrent external edits, power loss, stale locks and abandoned temporary files require manual reconciliation. Historical snapshots are retained; no automatic deletion. No browser or full-framework verification.
