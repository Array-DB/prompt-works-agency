# Batch 50 — Journals acceptance inventory

Separate provisional inventory derived from existing implementation and tests; not a replacement for the historical 131-item register. No formal acceptance promotion.

| ID | Requirement | Evidence | Status |
|---|---|---|---|
| J01 | Preserve original intake | journal-intake.test.mjs | Local tested |
| J02 | Detect duplicate and changed entries | journal-intake.test.mjs | Local tested |
| J03 | Persistent identity and revisions | project-registry.test.mjs | Local tested |
| J04 | Specialist declarations without authority | agent-registry.test.mjs | Local tested |
| J05 | Workforce planning and gaps | workforce-proposal.test.mjs | Local tested |
| J06 | Dependency ordered roadmap | assembly-line.test.mjs | Local tested |
| J07 | Paused scheduling and checkpoints | project-continuity.test.mjs | Local tested |
| J08 | Missing versus unverified capabilities | capability-assessment.test.mjs | Local tested |
| J09 | Preserve source and generated edits | obsidian-sync.test.mjs | Local tested |
| J10 | Restore missing current snapshot | obsidian-sync.test.mjs | Local tested |
| J11 | Exclude private bodies from reports | journals-report.test.mjs | Local tested |
| J12 | Integrated revision mismatch handling | journals-lifecycle.test.mjs | Local tested |
| J13 | Journals navigation and selector | Studio HTML and browser harness | Browser pending |
| J14 | Authenticated HTTP reporting | Studio integration | Pending |
| J15 | Live Obsidian rendering | Manual verification | Pending |
| J16 | Independent professional evidence review | No complete implementation | Outstanding |
| J17 | Reverse sync and conflict reconciliation | No complete implementation | Outstanding |
| J18 | Background synchronization | No complete implementation | Outstanding |
| J19 | Journal editing and approval UI | Read-only inspector | Outstanding |
| J20 | Crash and power-loss recovery | No comprehensive evidence | Pending |

Navigation: first link in drawer; first subsystem tile; direct #journalsPanel. Set G0_PROJECT_REGISTRY and optional G0_CONTINUITY_REGISTRY before npm run g0:studio. Register source via examples/register-journal.mjs. Connect and refresh. Browser rendering not verified.
