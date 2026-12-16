# Batch 103 — Performance engineering

Run `npm run studio:benchmark` with Ollama running locally and Studio idle. Compare installed models using repeated `--model NAME` arguments, `--runs 3`, and optionally `--json` (use `npm run --silent` for clean JSON). No model downloads or chat history are used. Synthetic prompts run sequentially with CPU-only settings, a 4096-token context and a 96-token generation cap. The benchmark can warm models and consume CPU/RAM. It does not measure Studio end-to-end latency, voice latency, model RSS or peak memory. First run is not guaranteed cold. No runtime tuning or acceptance promotion has been performed.

Validation: 63 targeted tests passed including three new mocked benchmark tests. Live benchmark failed because local Ollama was unavailable in the build environment. Hardware results remain outstanding.
