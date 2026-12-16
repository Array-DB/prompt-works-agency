# Batch 25 — Evidence-driven evaluation

`evaluateHistory(events, {minCases:4})` joins execution and outcome records by ID, checks consistency and rejects duplicate labels. Reports confusion counts, accuracy, precision, recall, per-capability breakdown and unlabeled executions. Undefined ratios are null. Eligibility requires at least four labels, both expected classes and defined precision and recall.

`integrate({ ...options, metricSource:'history' })` uses each agent's aggregate labeled history for workforce ranking, records the evaluation in the integration report, and fails before Motor execution if any agent lacks eligible evidence. Default `caller` preserves existing behavior. No fallback in history mode. No promotion or source edits.

Run `npm run g0:test` or `node --test ground-zerro/evaluation.test.mjs`. Fresh suite: 60 passed. The real journal integration test verifies cold-start rejection and evidence-derived scoring despite zero caller metrics.

Limitations: descriptive historical metrics, not independent validation; labels may be unauthenticated, repeated inputs are not deduplicated, pooled scores mix capabilities and contexts, four cases are not statistical confidence, no drift detection or automatic learning. Adaptive capability selection itself still uses reviewed experiment evidence. No full framework/browser verification or dependency recovery attempted. Acceptance unchanged.
