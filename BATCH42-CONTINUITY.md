# Batch 42 — Scheduled Project Continuity

Local trusted-host planning registry. Register plans from the current project and catalog, paused by default. Schedule a not-before Unix timestamp in milliseconds, resume or pause, inspect ready tasks, and record human planning notes in dependency order. No agent execution or permission grants. Checkpoints are not independently verified evidence. Changed plans require explicit migration (not implemented). Exclusive lock, bounded JSON and atomic replacement; stale locks require manual recovery after confirming no writer is active. No background timer or power-loss durability guarantee.

CLI: `node examples/project-continuity.mjs REGISTRY CONTINUITY register` then `list`, or `resume PROJECT_ID`, `ready PROJECT_ID`, `checkpoint PROJECT_ID scope 'Scope reviewed'`, `pause PROJECT_ID`, `schedule PROJECT_ID TIME_MS`. Existing registry is not modified. See g042-tests.log for regression evidence.
