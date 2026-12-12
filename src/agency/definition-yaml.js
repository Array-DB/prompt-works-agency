// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// YAML is a data format. Reject executable extensions and graph expansion.
import {parseDocument,visit,isAlias,isScalar,isPair} from 'yaml';

export function parseDefinition(source){
  const doc=parseDocument(source,{version:'1.2',schema:'core',uniqueKeys:true,strict:true,prettyErrors:false});
  if(doc.errors.length||doc.warnings.length||doc.directives.yaml.version!=='1.2')
    throw new TypeError('Invalid YAML definition');
  let nodes=0;
  visit(doc,(_,node,path)=>{
    if(++nodes>2000||path.length>16||node?.tag||node?.anchor||isAlias(node))
      throw new TypeError('Unsupported YAML node');
    if(isPair(node)&&(!isScalar(node.key)||typeof node.key.value!=='string'||
        ['__proto__','constructor','prototype','<<'].includes(node.key.value)))
      throw new TypeError('Invalid YAML key');
  });
  return doc.toJS({maxAliasCount:0});
}
