// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Hosts supply policy and execution separately. Never let a model set these.
export async function dispatchTool({id,input,signal,authorize,validate,execute}) {
  const check = () => {
    signal?.throwIfAborted();
    if (authorize(id) !== true) throw Error(`Tool permission denied: ${id}`);
    signal?.throwIfAborted();
  };
  check();
  const snapshot = structuredClone(input);
  if (await validate(structuredClone(snapshot)) !== true) throw TypeError(`Invalid input for ${id}`);
  check();
  const result = await execute(snapshot);
  check();
  return result;
}
