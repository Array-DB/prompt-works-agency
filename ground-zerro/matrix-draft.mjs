// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Shared browser/server-compatible draft validation. No execution authority.
export function validateDraft(nodes, edges) {
  if (!Array.isArray(nodes) || !nodes.length || nodes.length > 64 || !Array.isArray(edges) || edges.length > 512) throw Error('Invalid graph limits');
  const ids = new Set();
  for (const n of nodes) {
    if (typeof n.id !== 'string' || !n.id.trim() || n.id.length > 128 || ids.has(n.id)) throw Error('Invalid node');
    ids.add(n.id);
  }
  const seen = new Set();
  for (const e of edges) {
    const key = JSON.stringify([e.from,e.to,e.kind]);
    if (!ids.has(e.from) || !ids.has(e.to) || !['execution','inheritance','opposition','feedback'].includes(e.kind) || seen.has(key)) throw Error('Invalid or duplicate edge');
    seen.add(key);
  }
  const pending = new Set(ids), order = [];
  while (pending.size) {
    const ready = [...pending].filter(id => !edges.some(e => e.kind !== 'feedback' && e.to === id && pending.has(e.from)));
    if (!ready.length) throw Error('Immediate cycle; use delayed feedback');
    for (const id of ready) { pending.delete(id); order.push(id); }
  }
  return {order, automaticPromotion:false, authorized:false};
}
