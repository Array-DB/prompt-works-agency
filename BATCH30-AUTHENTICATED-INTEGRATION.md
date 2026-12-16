# Batch 30 — Authenticated integration

A real trusted-host integration test exercises authenticated capability review, wrong-role denial, durable scheduler interruption and explicit retry after reopening, successful operator dispatch, persistent experience and outcome evaluation, operational summaries and audit decisions. Random fixture credentials are not persisted in audit or returned summaries. Run `node --test ground-zerro/authenticated-integration.test.mjs` or `npm run g0:test`.

No production code or dependency versions changed. Outcome labeling and queue management remain trusted-host operations. This is not HTTP/browser authentication verification, independent evidence validation, or production security certification. The scheduler uses caller metrics; history mode is separately tested by Batch 25. Dependency recovery and formal acceptance remain outstanding; no new acceptance decisions.
