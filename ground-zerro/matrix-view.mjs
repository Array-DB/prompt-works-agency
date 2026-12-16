// Read-only visualization; cluster placement is illustrative, not runtime topology.
export function matrixView(report, validate) {
  const clusters=Array.from({length:9},(_,i)=>({id:i,label:`Cluster ${i+1}`,nodes:[]}));
  let recorded=false, edges=[];
  try {
    if(report){validate(report.nodes,report.edges);recorded=true;
      report.nodes.forEach((n,i)=>clusters[i%9].nodes.push({id:n.id,formFactor:typeof n.formFactor==='string'?n.formFactor:'Unknown'}));
      const locations=new Map(clusters.flatMap(c=>c.nodes.map(n=>[n.id,c.id])));
      edges=report.edges.map(({from,to,kind})=>({from,to,kind,source:locations.get(from),target:locations.get(to)}));
    }
  } catch {return matrixView(null,validate);}
  if(!recorded) edges=clusters.filter(c=>c.id!==4).map(c=>({source:c.id,target:4,kind:'illustrative'}));
  return {recorded,clusters,edges};
}
