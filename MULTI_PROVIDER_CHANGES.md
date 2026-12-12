# Prompt Works 2.0 — Multi-provider changes

- Added provider-neutral manager with configurable fallback.
- Added OpenAI, OpenRouter, Ollama, Anthropic, and Gemini adapters.
- Added `connections`, `providers`, and `local install/status` CLI commands.
- Added `/models`, `/connections`, `/connect`, `/model provider:model`, and `/install-local` chat commands.
- Preserved the existing Anthropic OAuth and advanced API commands.
- Preserved Anthropic's original tool-enabled coding loop.
- Removed the bundled `.env`; secrets must stay in a local uncommitted file.
- Added `.env.example` and README configuration documentation.

## 2.0.2 reliability update

- Anthropic is the default provider (`DEFAULT_PROVIDER=anthropic`).
- Anthropic OAuth/browser login is unchanged and remains preferred over API-key authentication.
- HTTP 429/rate-limit responses automatically select the next configured provider.
- The active provider changes to the successful fallback provider for subsequent turns.
- Interactive Claude tool-mode also falls back when Anthropic is rate-limited or temporarily unavailable.
- Ollama now uses its native `/api/chat` and `/api/tags` APIs, including NDJSON streaming and token usage mapping.
