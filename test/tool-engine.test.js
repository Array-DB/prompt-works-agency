import test from 'node:test';
import assert from 'node:assert/strict';
import {createAgency,ToolEngine,objectSchema,compileToolSchema,DatabaseTools,BrowserGateway} from '../src/agency/index.js';
const setup=()=>{const a=createAgency({allowedTools:['read']});a.agents.register({id:'worker',instructions:'test',tools:['read']});a.requireToolProfiles();return new ToolEngine(a);};
const schema=objectSchema({key:'string'});
test('schema rejects extra and invalid fields',()=>{const v=compileToolSchema(schema);assert.equal(v({key:'a'}),true);assert.equal(v({key:1}),false);assert.equal(v({key:'a',extra:1}),false);assert.throws(()=>compileToolSchema({...schema,oneOf:[]}));});
test('tool invocation enforces profile',async()=>{const e=setup();e.register({id:'read',schema,execute:x=>x.key});assert.equal(await e.invoke('worker','read',{key:'a'}),'a');await assert.rejects(e.invoke('assistant','read',{key:'a'}));});
test('inventory is isolated from mutation',()=>{const e=setup();e.register({id:'read',schema,execute:()=>1});e.list()[0].schema.required.length=0;assert.deepEqual(e.list()[0].schema.required,['key']);});
test('MCP discovery filters host allowlist',async()=>{const e=setup();assert.deepEqual(await e.discover({listTools:async()=>({tools:[{name:'a'},{name:'b'}]}),callTool:async()=>{}},{allow:['a']}),[{name:'a',description:''}]);});
test('MCP import uses fixed remote name',async()=>{const e=setup();e.importMCP({callTool:async x=>x},{id:'read',remoteName:'remote',schema});assert.deepEqual(await e.invoke('worker','read',{key:'a'}),{name:'remote',arguments:{key:'a'}});});
test('MCP handlers enforce exposure and agent permissions',async()=>{const e=setup();e.register({id:'read',schema,execute:x=>x.key});const h=e.mcpHandlers('worker',{allow:['read']});assert.equal(h.listTools().tools.length,1);assert.equal((await h.callTool({name:'read',arguments:{key:'a'}})).content[0].text,'"a"');await assert.rejects(h.callTool({name:'other',arguments:{}}));});
test('database read binds collection',async()=>{const d=new DatabaseTools(':memory:',{collections:['records']});try{d.put('records','a',42,{confirm:true});const e=setup();e.registerDatabaseRead('read',d,'records');assert.equal(await e.invoke('worker','read',{key:'a'}),42);}finally{d.close();}});
test('browser read respects gateway origins',async()=>{const e=setup();e.registerBrowserRead('read',new BrowserGateway({readPage:async url=>({url,text:'ok'})},{origins:['https://example.com']}));assert.equal((await e.invoke('worker','read',{url:'https://example.com/'})).text,'ok');await assert.rejects(e.invoke('worker','read',{url:'https://other.example/'}));});

test('MCP inventory honors current permissions and revocation as well as exposure',async()=>{
  const agency=createAgency({allowedTools:['read']});
  agency.requireToolProfiles();
  agency.agents.register({id:'worker',tools:['read','extra']});
  let enabled=true;
  agency.setExecutionGuard(()=>{if(!enabled)throw Error('suspended');});
  const engine=new ToolEngine(agency);
  for(const id of ['read','extra'])engine.register({id,schema,execute:()=>1});
  assert.throws(()=>engine.mcpHandlers(undefined,{allow:['read']}));
  const allow=['read','extra'];
  const handlers=engine.mcpHandlers('worker',{allow});
  assert.deepEqual(handlers.listTools().tools.map(t=>t.name),['read']);
  assert.deepEqual(engine.mcpHandlers('assistant',{allow}).listTools().tools,[]);
  enabled=false;
  assert.deepEqual(handlers.listTools().tools,[]);
  await assert.rejects(handlers.callTool({name:'read',arguments:{key:'x'}}),/suspended/);
});

test('plugin schemas constrain nested arrays independently of custom predicates',async()=>{
  const {ToolPlugins}=await import('../src/agency/index.js');
  const agency=createAgency({allowedTools:['demo-read']});
  const plugins=new ToolPlugins(agency);
  const items={type:'array',minItems:1,maxItems:2,items:objectSchema({count:'integer'})};
  const shape={type:'object',properties:{items},required:['items'],additionalProperties:false};
  let calls=0;
  plugins.register({id:'demo',tools:[{id:'read',schema:shape,validate:x=>x.items[0].count>0,execute:x=>{calls++;return x.items.length;}}]});
  items.maxItems=20;
  const invoke=items=>agency.invokeTool('demo-read',{items});
  assert.equal(await invoke([{count:1}]),1);
  for(const value of [[],[{}],[{count:0}],[{count:1.5}],[{count:1,extra:true}],Array(2),Array(3).fill({count:2})])
    await assert.rejects(invoke(value),/Invalid input/);
  assert.equal(calls,1);
});

test('bad schemas reject the complete plugin before registration',async()=>{
  const {ToolPlugins}=await import('../src/agency/index.js');
  const agency=createAgency();
  const plugins=new ToolPlugins(agency);
  for(const bad of [{type:'array',items:schema},{type:'array',maxItems:1000,items:schema},{...schema,required:['key','key']}]){
    const first={id:'one',schema,execute:()=>1};
    assert.throws(()=>plugins.register({id:'demo',tools:[first,{...first,id:'two',schema:{...schema,properties:{key:bad}}}]}));
    assert.deepEqual(agency.tools.list(),[]);
  }
});
