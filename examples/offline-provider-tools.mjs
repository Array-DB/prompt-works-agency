import {Agency,ProviderRouter,ToolPlugins,mcpTool} from '../src/agency/index.js';
const agency=new Agency({allowedTools:['demo-echo'],manager:{selectStartup:()=> 'mock:m',parseTarget:()=>({provider:'mock',model:'m'}),complete:async()=>({provider:'mock',model:'m',text:'Hello',usage:{input_tokens:100,output_tokens:50}})}});
const router=new ProviderRouter(agency);
router.register({id:'local',provider:'mock',model:'m',capabilities:['text'],inputRate:2,outputRate:4});
await router.probe('local',async()=>true);
const plugins=new ToolPlugins(agency);
plugins.register({id:'demo',tools:[mcpTool({callTool:async req=>({content:[{type:'text',text:req.arguments.text}]})},{id:'echo',remoteName:'echo',validate:x=>typeof x?.text==='string'})]});
console.log(JSON.stringify({run:await router.run('assistant','Hello',{required:['text']}),tool:await agency.invokeTool('demo-echo',{text:'Hello'})},null,2));
