// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// One step is one inference followed by its associated tool dispatch.
// The same budget survives provider fallback, including failed attempts.
export class StepLimitError extends Error {}
export function executionBudget(limit) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw RangeError('Invalid step limit');
  let used = 0;
  let running = false;
  return async function run({signal, infer, dispatch, validate = () => {}}) {
    if (running) throw Error('Execution already active');
    running = true;
    try {
      while (used < limit) {
        signal?.throwIfAborted();
        await validate();
        signal?.throwIfAborted();
        const response = await infer(used++);
        signal?.throwIfAborted();
        await validate();
        signal?.throwIfAborted();
        const again = await dispatch(response);
        signal?.throwIfAborted();
        if (again !== true) return;
      }
      throw new StepLimitError(`tool loop exceeded ${limit} iterations`);
    } finally {
      running = false;
    }
  };
}
