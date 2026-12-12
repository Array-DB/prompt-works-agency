# Prompt Works Agency v5.16.0-alpha.1

Copyright (c) PromptWorks — PromptWorks Dual License v1.0.

Cumulative increment from v5.15.0-alpha.1. Adds bounded case-insensitive lexical source search with line locations and npm v2/v3 lockfile inspection through public SDK exports and the existing Foundation developer service. Existing interfaces retained.

## Installation
Node.js >=22.5, npm. Extract archive, enter Prompt-Works-Agency, run `npm ci`, `npm test`, then `npm run studio -- --offline --research`.

## Verification
Node v22.16.0, reused incomplete dependency tree from earlier batches. Targeted tests: 10 passed. Full suite: 275 passed, 3 failed, 278 total. See developer-tests-5.16.log and regression-tests-5.16.log. Clean installation not verified. Existing missing commander dependency remains unresolved.

## Limitations
Trusted static local projects only. Search can expose sensitive source text to its host caller; no filesystem sandbox, concurrent path replacement protection, semantic index or persistent search index. Dependency inspection does not validate semver, installed packages, vulnerabilities, workspace resolution or transitive edges. Missing lock entries are not proof of missing installed dependencies. No new browser UI. Automated repair, verified generated tests, scaffold registry, live GitHub and LSP verification remain outstanding. Prior security and workflow limitations remain. All 131 formal acceptance requirements remain pending; not a stable release.
