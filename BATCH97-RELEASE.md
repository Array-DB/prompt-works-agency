# Batch 97 — Runtime responsiveness
- Opt-in NDJSON chat streaming through the authenticated Studio API; legacy JSON retained.
- Browser renders incremental text and speaks only completed answers.
- Closing the HTTP response aborts upstream inference; new chat already aborts browser fetch.
- Short greeting output budget reduced to 96 tokens; other requests retain 512.
- Existing CPU-only configuration, context window, knowledge routing and artwork preserved.
- 12 targeted tests passed under Node 22.16.0. No live Ollama, browser, voice or hardware benchmarks performed. Production certification remains pending.
