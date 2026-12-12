// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Only use with children spawned in a dedicated POSIX process group.
export const detached = process.platform !== 'win32';
export function stopGroup(child) {
  if (!child?.pid) return;
  if (!detached) return child.kill('SIGKILL');
  try { process.kill(-child.pid, 'SIGKILL'); }
  catch (error) { if (error.code !== 'ESRCH') child.kill('SIGKILL'); }
}
