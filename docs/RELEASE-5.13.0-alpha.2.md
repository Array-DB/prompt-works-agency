# 5.13.0-alpha.2 — Knowledge integration

Copyright (c) PromptWorks. PromptWorks Dual License v1.0 unchanged.

## Installation
Node.js >=22.5, npm. Extract source, run `npm ci`, `npm test`, then `npm run studio -- --offline --research`. Use the printed local URL and token. Clean installation is not verified in the execution environment.

## Changes
- KnowledgeBase.inventory returns document count; existing ingest/retrieve/remove APIs retained.
- Embedding adapters with a stable `id` opt into persistent chunk vectors keyed by document, offset, model/dimensions and content digest. Change ID when model behavior changes. Anonymous adapters retain uncached behavior. Deletion removes vectors transactionally. Cancellation is cooperative.
- Ground Zerro owns knowledge.db; trusted host calls knowledge.ingest, retrieveKnowledge, or runWithKnowledge(agent, objective, {retrieval, ...runtimeOptions}). The latter returns report and source evidence, uses the Foundation gateway and does not expand permissions. Studio authenticated overview exposes counts only.

## Verification
Node 22.16.0: targeted 8/8; full regression 271/274. Three existing CLI tests fail because commander is missing. No new failures observed. See knowledge-tests-alpha.2.log and regression-tests-alpha.2.log.

## Limits
Knowledge is shared within one trusted research directory, not tenant-isolated. Plaintext documents and vectors, no secure erasure, cache eviction, general file parsing, live search/provider verification, automatic queue retrieval, or citation correctness verification. Retrieval considers latest 100 documents. Prompt injection remains possible despite untrusted evidence labeling. Browser UI not independently exercised. All 131 formal acceptance requirements remain pending; this is not v6 stable. Earlier subsystem and security backlogs remain open.
