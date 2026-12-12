import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {createAgency,ToolEngine,objectSchema} from '../src/agency/index.js';

test('official MCP SDK negotiates stdio, executes governed word count and refuses invalid requests',{timeout:15000},async t=>{
  const client=new Client({name:'agency-test',version:'1.0.0'});
  t.after(()=>client.close());
  await client.connect(new StdioClientTransport({command:process.execPath,args:[resolve('examples/mcp-server.mjs')]}));
  const agency=createAgency({allowedTools:['count']});
  agency.agents.register({id:'reader',instructions:'count',tools:['count']});
  agency.requireToolProfiles();
  const tools=new ToolEngine(agency);
  assert.deepEqual(await tools.discover(client),[]);
  assert.equal((await tools.discover(client,{allow:['word-count']}))[0].name,'word-count');
  tools.importMCP(client,{id:'count',remoteName:'word-count',schema:objectSchema({text:'string'})});
  const response=await tools.invoke('reader','count',{text:'one two three'});
  assert.deepEqual(JSON.parse(response.content[0].text),{words:3});
  await assert.rejects(tools.invoke('assistant','count',{text:'no'}),/denied/);
  await assert.rejects(tools.invoke('reader','count',{text:1}),/Invalid/);
  assert.equal((await client.callTool({name:'unknown',arguments:{}})).isError,true);
  assert.equal((await client.callTool({name:'word-count',arguments:{text:42}})).isError,true);
});

test('tool cancellation and post-execution authorization discard late replies',async()=>{
  const agency=createAgency({allowedTools:['count']});
  agency.agents.register({id:'reader',instructions:'count',tools:['count']});
  const tools=new ToolEngine(agency);
  const controller=new AbortController();
  let called=0;
  tools.register({id:'count',schema:objectSchema({text:'string'}),execute:async(_,ctx)=>{
    called++;
    assert.equal(ctx.signal,controller.signal);
    controller.abort();
    return 'late';
  }});
  for(let i=0;i<2;i++)await assert.rejects(tools.invoke('reader','count',{text:'hi'},{signal:controller.signal}),{name:'AbortError'});
  assert.equal(called,1);
});
