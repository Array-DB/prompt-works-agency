// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// A missing, failed or cancelled confirmation never authorizes execution.
export async function requestCommandConfirmation(confirm, command, signal) {
  if (typeof confirm !== 'function' || signal?.aborted) return 'deny';
  try {
    const verdict = await confirm(command);
    return !signal?.aborted && verdict === 'allow' ? 'allow' : 'deny';
  } catch {
    return 'deny';
  }
}
