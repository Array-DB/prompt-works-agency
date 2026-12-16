# Batch 96 — Security and reliability hardening

Alpha release; not production-certified. Based on Batch 95.

- Voice endpoints reject unsupported media, empty input and malformed synthesis requests before launching a worker. Existing size limits remain. WAV output receives a basic signature check.
- Ollama model discovery excludes common cloud-tag naming patterns. This is not a guarantee of offline inference for arbitrary aliases or Ollama configurations.
- Nine targeted tests passed (five existing chat tests and four new validation tests).
- Acceptance inventory: 90 accepted, 41 open. Offline dependency installation blocked by missing cached zod-to-json-schema 3.25.2. Full suite, live GNOME, browser, Ollama and voice verification outstanding.
- No changes to branding, persona or responsive layouts. Voice failure on target hardware is not confirmed fixed.
