# Batch 40 — Workforce proposals

Run `node examples/propose-workforce.mjs REGISTRY_DIRECTORY` after registering journal projects. The CLI reads the latest revision of each project and the bundled agent catalog. It does not dispatch, approve, schedule or persist proposals. The registry uses its existing exclusive lock.

The planner infers a small capability set from the existing single-category heuristic, including project planning and separate verification planning. Exact dynamic programming maximizes declared coverage within a team limit (default 8), then minimizes team size. Ties are deterministic. Profiles with dependencies are excluded until dependency resolution exists. All capabilities remain unverified; even complete declared coverage is not execution readiness. Unclassified projects require clarification. No provider calls, resource provisioning or permission changes occur.

Tests: see ground-zerro/verification/g040-tests.log. Browser and full framework checks were not run. UI unchanged (header Batch 39.1).
