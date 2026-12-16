# Batch 22 — Cross-subsystem integration

Fresh Ground Zerro suite: 52 passed, 0 failed, 927.195955 ms. See ground-zerro/verification/g022-tests.log.

New integration.mjs coordinates real Motor and Workforce runs using existing persistent experience sessions and adaptive routing. Requires reviewed evidence before Motor execution; does not transfer Rotor candidates to the agent graphs. Reports are persisted separately from journals. Invalid queue rejected before opening sessions; cancellation is cooperative. Session cleanup attempted on all execution paths. Graph construction now precedes lock acquisition to prevent invalid graph lock leakage.

Limitations: trusted local roots, caller-supplied metrics, unauthenticated review, no transactional rollback or crash recovery, no Studio integration. Report write errors propagate and prior journal effects may remain. No full framework regression or dependency installation attempted this batch. Historical acceptance 90/131 unchanged; stable release blocked.
