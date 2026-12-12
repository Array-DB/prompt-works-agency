import {Agency, CapabilityRegistry, BlueprintGenerator} from '../src/agency/index.js';
const agency = new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({id:'doc-reviewer',instructions:'Review supplied text.',tools:[]})})}});
const registry = new CapabilityRegistry(agency);
registry.register({id:'text-review'});
registry.register({id:'documentation',requires:['text-review@1']});
const generator = new BlueprintGenerator(agency);
const result = await generator.propose('assistant','Propose a documentation reviewer',{capabilityRegistry:registry,capabilities:['documentation@1']});
console.log(JSON.stringify(result,null,2));
