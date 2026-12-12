// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted host registration; no automatic execution or permission grants.
import {normalizeAgents,runSearchAgents} from '../search/agents.js';
const name=v=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(v);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
// Closed objects and bounded arrays only. No implicit coercion, external
// references, user-defined regular expressions or executable schema hooks.
export function compileToolSchema(schema){
  let nodes=0;
  function compile(s,depth){
    if(!plain(s)||depth>6||++nodes>256)throw Error('Unsupported schema');
    const only=keys=>{
      if(Object.keys(s).some(k=>!keys.includes(k)))throw Error('Unsupported schema keyword');
    };
    if(s.type==='object'){
      only(['type','properties','required','additionalProperties']);
      if(s.additionalProperties!==false||!plain(s.properties))throw Error('Unsupported schema');
      const entries=Object.entries(s.properties);
      const required=Object.hasOwn(s,'required')?s.required:[];
      if(entries.length>50||!Array.isArray(required)||required.length>entries.length||
         new Set(required).size!==required.length||
         Array.from(required).some(k=>typeof k!=='string'||!Object.hasOwn(s.properties,k)))throw Error('Invalid schema');
      const fields=new Map(entries.map(([key,child])=>{
        if(!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key))throw Error('Unsupported property');
        return [key,compile(child,depth+1)];
      }));
      return (v,budget)=>plain(v)&&required.every(k=>Object.hasOwn(v,k))&&
        Object.keys(v).every(k=>--budget.left>=0&&fields.has(k)&&fields.get(k)(v[k],budget));
    }
    if(s.type==='array'){
      only(['type','items','minItems','maxItems']);
      const min=Object.hasOwn(s,'minItems')?s.minItems:0;
      if(!Number.isInteger(min)||min<0||!Number.isInteger(s.maxItems)||s.maxItems<min||s.maxItems>256)
        throw Error('Invalid array limits');
      const item=compile(s.items,depth+1);
      return (v,budget)=>Array.isArray(v)&&v.length>=min&&v.length<=s.maxItems&&
        Object.keys(v).length===v.length&&Array.from(v).every(x=>--budget.left>=0&&item(x,budget));
    }
    only(['type']);
    if(!['string','number','integer','boolean'].includes(s.type))throw Error('Unsupported property');
    return v=>s.type==='integer'?Number.isSafeInteger(v):s.type==='number'?Number.isFinite(v):
      typeof v===s.type&&(s.type!=='string'||v.length<=16000);
  }
  if(!plain(schema)||schema.type!=='object')throw Error('Unsupported schema');
  const validate=compile(structuredClone(schema),0);
  return value=>validate(value,{left:4096});
}
export class ToolEngine {
  #agency; #entries=new Map();
  constructor(agency){this.#agency=agency;}
  register({id,schema,execute,source='host'}){if(!name(id)||typeof execute!=='function'||!name(source))throw Error('Invalid tool');const validate=compileToolSchema(schema);const copy=structuredClone(schema);this.#agency.tools.register({id,validate,execute});this.#entries.set(id,{id,source,schema:copy});return id;}
  list(){return structuredClone([...this.#entries.values()]);}
  async invoke(agent,id,input,{signal}={}){if(!this.#entries.has(id)||typeof agent!=='string')throw Error('Tool denied');return this.#agency.invokeTool(id,structuredClone(input),{agent,signal});}
  async discover(client,{allow=[]}={}){if(typeof client?.listTools!=='function'||typeof client?.callTool!=='function'||!Array.isArray(allow))throw Error('Invalid MCP client');const result=await client.listTools();if(!Array.isArray(result?.tools)||result.tools.length>100)throw Error('Invalid MCP inventory');return result.tools.filter(t=>allow.includes(t.name)).map(t=>({name:t.name,description:typeof t.description==='string'?t.description.slice(0,1000):''}));}
  importMCP(client,{id,remoteName,schema}){if(typeof client?.callTool!=='function'||typeof remoteName!=='string'||!remoteName||remoteName.length>128)throw Error('Invalid MCP tool');return this.register({id,schema,source:'mcp',execute:async(input,{signal}={})=>{
    const result=await client.callTool({name:remoteName,arguments:input},undefined,{signal});
    if(result?.isError)throw Error('MCP tool request failed');
    if(JSON.stringify(result??null).length>64000)throw Error('MCP tool result too large');
    return result;
  }});}
  registerSearch(id,{agents,limit=5,fetchImpl=globalThis.fetch}={}){
    if(!Array.isArray(agents)||!agents.length||!Number.isInteger(limit)||limit<1||limit>10)throw Error('Explicit search scope required');
    const scope=normalizeAgents(agents);
    if(!scope.length||scope.length>6)throw Error('Invalid search scope');
    return this.register({id,source:'search',schema:objectSchema({query:'string'}),execute:async({query},{signal})=>{
      const result=await runSearchAgents({query,agents:scope,limit,fetchImpl,signal});
      if(!result.digest.ok_agents.length)throw Error('No search provider succeeded');
      return {untrusted:true,providers:result.digest.ok_agents,failed:result.digest.failed_agents.map(x=>x.agent),
        hits:result.digest.data_points.map(({agent,rank,title,url})=>({agent,rank,title:title.slice(0,240),url}))};
    }});
  }
  registerDatabaseRead(id,database,collection){return this.register({id,source:'database',schema:objectSchema({key:'string'}),execute:({key})=>database.get(collection,key)});}
  registerBrowserRead(id,gateway){return this.register({id,source:'browser',schema:objectSchema({url:'string'}),execute:({url},{signal}={})=>gateway.read(url,{signal})});}
  // Transport-neutral MCP handlers. Host binds a fixed agent identity.
  mcpHandlers(agent,{allow=[]}={}){if(!name(agent)||!Array.isArray(allow)||!Array.from(allow).every(name))throw Error("Invalid MCP exposure");const ids=new Set(allow);return Object.freeze({listTools:()=>({tools:this.list().filter(t=>ids.has(t.id)&&this.#agency.canInvokeTool(t.id,agent)).map(t=>({name:t.id,inputSchema:t.schema}))}),callTool:async({name,arguments:input},{signal}={})=>{if(!ids.has(name))throw Error('Tool denied');const result=await this.invoke(agent,name,input,{signal});const text=JSON.stringify(result??null);if(text.length>64000)throw Error('Tool result too large');return {content:[{type:'text',text}]};}});}
}
export function objectSchema(fields){return {type:'object',additionalProperties:false,properties:Object.fromEntries(Object.entries(fields).map(([k,type])=>[k,{type}])),required:Object.keys(fields)};}
