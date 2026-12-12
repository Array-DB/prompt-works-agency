// Human-friendly model labels for UI surfaces.
// Keep the full provider/model identifier internally; this module only
// shortens noisy runtime/quantization suffixes for presentation.
export function displayModelName(value = '') {
  let model = String(value || '').trim();
  const providerSep = model.indexOf(':');

  // state.model is usually "provider:model". Ollama model IDs themselves
  // also contain a colon, so only strip a known provider prefix.
  const knownProviders = new Set(['ollama', 'anthropic', 'openai', 'chatgpt', 'gemini', 'openrouter']);
  if (providerSep > 0 && knownProviders.has(model.slice(0, providerSep))) {
    model = model.slice(providerSep + 1);
  }

  // Prompt Works' recommended local runtime is currently the 2507 Q4_K_M
  // build, but those implementation details make the header wrap. Present
  // the stable family/instruction label while retaining the real ID under
  // the hood for API calls, health checks and persistence.
  if (/^qwen3:4b-instruct(?:$|-)/i.test(model)) {
    return 'qwen3:4b-instruct';
  }

  // Keep Anthropic's backend model ID internal; the header intentionally
  // presents a stable, uncluttered provider label.
  if (String(value || '').trim().toLowerCase().startsWith('anthropic:')) {
    return 'anthropic: claude';
  }

  return model || 'default';
}
