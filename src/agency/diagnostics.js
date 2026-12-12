// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { loadConfig } from '../config.js';
import { ProviderManager } from '../providers/manager.js';

// Configuration only: no network requests, credentials or endpoint disclosure.
export function providerDiagnostics(manager = new ProviderManager(loadConfig())) {
  return [...manager.providers.entries()].map(([id, provider]) => {
    try { return { id, configured: provider.isConfigured() === true, availability: 'not-tested' }; }
    catch { return { id, configured: false, availability: 'not-tested', error: 'Configuration check failed' }; }
  });
}
