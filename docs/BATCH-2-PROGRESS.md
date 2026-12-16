# Batch 2 — Checkpoint 1

Baseline: Batch 1 checkpoint 6. Formal acceptance remains 90/131.

- 04.05: Ollama rejects malformed JSON and premature EOF; preserves tool-use completion reason across chunks.
- 04.04: shared Gemini stream reader now releases locks, cancels unfinished reads and limits individual lines to 4 Mi UTF-16 code units. OpenAI-compatible adapter also uses this reader.
- Tests: `node --test test/batch2-provider-stream.test.js` — 3 passed, 0 failed.
- No live provider or full integration verification performed. No acceptance promotions. The line limit is not a total response limit or a byte limit. Early cancellation depends on the underlying stream implementation.

## Checkpoint 2
- 04.01: merge Anthropic initial/final usage, require message_stop and stop reason, reject truncated streams.
- 04.02: UUID tool call IDs, bounded retained stderr, tool_use completion reason for bridge calls.
- Validation: `node --test test/batch2-anthropic-stream.test.js test/chatgpt-codex-provider.test.js test/batch2-provider-stream.test.js` — 10 passed, 0 failed, 0 skipped.
- Mock streams and fake Codex CLI only; live authentication, billing and full integration remain unverified. No acceptance promotions. Retained stderr limit is in UTF-16 code units, not bytes.

## Checkpoint 3
- 04.10 / 12.08: shared finite cost estimation, malformed usage handling and persistent unknown cost on overflow.
- 10.11: compare token reservations without adding potentially unsafe integers.
- 12.01: /status explicitly labels context estimate and states billing is not measured; no actual billing command added.
- New accounting tests: 3 passed. Live billing reconciliation and provider caps remain open; no acceptance promotions.

## Checkpoint 4
- 08.01–08.04: shared HTTP(S) result URL and title validation; Brave, Google and Reddit response shape validation. Invalid results fail the affected provider rather than silently returning empty results.
- `node --test test/batch2-*.test.js test/chatgpt-codex-provider.test.js`: 16 passed, 0 failed, 0 skipped. Three new search tests use simulated responses only.
- Brave responses without a web.results array are rejected, even if another result category exists. Live search and full integration remain unverified. No acceptance promotions.

## Checkpoint 5
- 05.02: existing Bash-backed session manager handles spawn errors and ignores stale child exit events; no native PowerShell implementation.
- 05.10: reject sparse collection lists and close SQLite on schema initialization failure; integration test blocked by missing dependencies.
- 10.01: reject mismatched callback state and malformed token responses; 30-second fetch timeout. Raw codes remain supported.
- Two new targeted tests passed; no acceptance promotions. Windows, external database and live OAuth remain open.
