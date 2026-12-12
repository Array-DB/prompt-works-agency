# v5.18.0-alpha.3 — Durable queue privacy

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

Terminal durable jobs now clear objectives on completion or cancellation. Interrupted jobs retain input for explicitly confirmed retry. Existing terminal rows are not migrated; SQLite pages and backups may retain data. Results remain stored.

Installation: Node.js 22.5+, run `npm ci`, `npm test`, then `npm run studio -- --offline --research`.

Validation: Node 22.16.0, 282/282 tests passed using locally recovered Commander and Picocolors, not a clean locked install. Targeted lifecycle tests 6/6. See logs in docs.

Stable release remains blocked: all 131 formal acceptance entries pending, clean locked install unverified, live integrations and security review outstanding. See FEATURE-MATRIX.md and docs/FEATURE-COMPLETION.md.
