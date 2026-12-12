# Prompt Works Agency 5.18.0-alpha.2

Copyright (c) PromptWorks. PromptWorks Dual License v1.0.

## Installation

Extract source, enter Prompt-Works-Agency, use Node.js >=22.5, run `npm ci`, `npm test`, then `npm run studio -- --offline --research`. Interactive chat requires the declared UI dependencies. Do not substitute dependencies in production based on this validation run.

## Changes

- Lazy interactive chat import preserves non-interactive CLI behavior without loading the terminal renderer.
- Strict UUID-shaped task identifiers for REST and SDK; cancelled queued in-memory objectives discarded.
- Regression coverage for malformed IDs, redirect rejection and timeout.

## Verification

Node 22.16.0: 281 passed, zero failed or skipped. Local test-only symlinks to Commander 13.1.0 and Picocolors 1.1.1; no changes to declared dependency ranges or locked dependency versions. No node_modules shipped. Offline clean install failed (Yoga 3.2.1 unavailable). CLI help and version executed. TypeScript declaration check passed. npm pack dry run passed; installed tarball not verified. Interactive chat not exercised. See accompanying logs.

## Outstanding

All 131 formal acceptance gates remain pending. See RELEASE-ACCEPTANCE.md, FEATURE-COMPLETION.md and previous release notes. Live providers, browser/editor interoperability, full workflow recovery, encryption, OS isolation, hard spending limits and independent security review remain unverified or incomplete. This is not v6.0.0 or a production security certification.
