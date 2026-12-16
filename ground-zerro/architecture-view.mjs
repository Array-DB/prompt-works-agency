// Resolve a shared recorded node by exact identity, never by schematic label.
export function architectureSelection(network, matrix, id) {
  if (!network?.recorded || !matrix?.recorded) return null;
  const node = network.nodes.find(n => n.id === id);
  const cluster = matrix.clusters.find(c => c.nodes.some(n => n.id === id));
  if (!node || !cluster) return null;
  return {id:node.id, cluster:cluster.id, relationships:network.edges.filter(e=>e.from===id||e.to===id).length};
}
