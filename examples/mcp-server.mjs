// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local stdio server with a single bounded text utility. Requires development dependencies.
import {Server} from '@modelcontextprotocol/sdk/server/index.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {ListToolsRequestSchema,CallToolRequestSchema} from '@modelcontextprotocol/sdk/types.js';
import {createAgency,ToolEngine,objectSchema} from '../src/agency/index.js';

const agency=createAgency({allowedTools:['word-count']});
agency.agents.register({id:'counter',instructions:'Count words',tools:['word-count']});
agency.requireToolProfiles();
const tools=new ToolEngine(agency);
tools.register({id:'word-count',schema:objectSchema({text:'string'}),
  execute:({text})=>({words:text.match(/\S+/gu)?.length??0})});
const handlers=tools.mcpHandlers('counter',{allow:['word-count']});
const server=new Server({name:'agency-word-count',version:'1.0.0'},{capabilities:{tools:{}}});
server.setRequestHandler(ListToolsRequestSchema,async()=>handlers.listTools());
server.setRequestHandler(CallToolRequestSchema,async(request,extra)=>{
  try {return await handlers.callTool(request.params,{signal:extra.signal});}
  catch {return {isError:true,content:[{type:'text',text:'Tool request rejected'}]};}
});
await server.connect(new StdioServerTransport());
