# Batch 35 — Reliability checkpoint (partial)

- Current-session request failures clear recorded UI evidence, including reports and task lists. Errors from older token generations no longer clear newer session evidence.
- Added four tests: maximum graph projection, malformed evidence, stale-session error isolation, current-session error clearing. VM tests exercise the actual browser safe wrapper, not a full browser.
- Node 22.16.0: 89/89 passed; 20 maximum-size (64 nodes, 512 edges) projection and inspection cycles took 239.34 ms in this run. This is not a browser rendering benchmark or a performance guarantee.
- Existing authorization and execution permissions unchanged.
- Full browser interaction, concurrent same-session refresh ordering, persistence fault injection, full framework regression and release acceptance remain outstanding. No stable release claim.
