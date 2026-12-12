# Development snapshot toward v6.0.0

Copyright (c) PromptWorks. PromptWorks Dual License v1.0 remains unchanged.

## Installation
Node.js >=22.5 (tested with 22.16.0). Extract the archive, enter Prompt-Works-Agency, run `npm ci`, then `npm test`. Run `npm run studio -- --offline --research` and open the printed loopback URL using the printed bearer token. Existing `--offline` and `--persistent` modes remain available. Research data is stored in ./agency-data; use a trusted private directory and back it up before migration. No credentials are needed for offline demonstration.

## Changes
- Added opt-in createResearchStudio, composing Ground Zerro and Studio over the same Foundation queue, identity registry and memory engine.
- Studio returns the actual shared trace collector. Research startup failure closes the research composition.
- Added HTTP authorization and shared-service identity regression test.

## Tests and blockers
Baseline: 268 pass, 3 fail; updated: 269 pass, 3 fail, 272 total. All three failures are missing commander dependency in CLI tests. Offline npm ci failed because yoga-layout was not cached; online install did not complete in the available environment. No clean install certification. Logs included. New integration test passed. No live provider, browser rendering, VS Code, OS sandbox or independent security review. No stable release certification. All 131 requirements remain pending; remaining implementation across all subsystems is not completed. See RELEASE-ACCEPTANCE.md and FEATURE-COMPLETION.md. Existing security limitations remain, including trusted-host bypass paths, plaintext persistence, cooperative cancellation, no hard billing cap, and no certified OS isolation. Studio server must be closed separately before closing research composition. No AGI claim.
