// Read-only graph projection. No execution or mutation authority.
export function networkView(report, validate) {
  if (report) {
    try {
      validate(report.nodes, report.edges);
      return {recorded:true,nodes:report.nodes.map(n=>({id:n.id,formFactor:typeof n.formFactor==='string'?n.formFactor:'Unknown'})),edges:report.edges.map(({from,to,kind})=>({from,to,kind}))};
    } catch { /* Invalid evidence is never presented as recorded. */ }
  }
  const layers=[['Input'],['Cube','Input agent','Input tool'],['Process tool','G0','Process agent'],['Output tool','Output agent','Output pipeline'],['Output']];
  const nodes=layers.flat().map(id=>({id,formFactor:'Architecture only'}));
  const edges=layers.slice(0,-1).flatMap((layer,i)=>layer.flatMap(from=>layers[i+1].map(to=>({from,to,kind:'execution'}))));
  return {recorded:false,nodes,edges};
}
