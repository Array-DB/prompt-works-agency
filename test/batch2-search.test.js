import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runSearchAgents} from '../src/search/agents.js';
test('search adapters reject malformed payloads independently', async t => {
  for (const key of ['BRAVE_SEARCH_API_KEY','GOOGLE_API_KEY','GOOGLE_CSE_ID']) { const old=process.env[key]; process.env[key]='fixture'; t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;}); }
  const result=await runSearchAgents({query:'test',agents:['brave','google','reddit'],fetchImpl:async()=>new Response('{}')});
  assert.equal(result.digest.failed_agents.length,3);
});
test('DuckDuckGo rejects unsafe result URLs',async()=>{
  const html='<a class="result__a" href="javascript:alert(1)">Test</a><a class="result__snippet">Text</a>';
  const r=await runSearchAgents({query:'test',fetchImpl:async()=>new Response(html)});
  assert.equal(r.agents[0].ok,false);
});
test('Reddit accepts valid results and empty listings',async()=>{
  for(const children of [[],[{data:{title:'Test',permalink:'/r/test/comments/abc/test'}}]]){
    const r=await runSearchAgents({query:'test',agents:['reddit'],fetchImpl:async()=>Response.json({data:{children}})});
    assert.equal(r.agents[0].ok,true);assert.equal(r.agents[0].results.length,children.length);
  }
});
