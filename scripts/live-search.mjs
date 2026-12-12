// Public read-only search and developer integration. No secrets in output.
import assert from 'node:assert/strict';
import {createAgency,ToolEngine,DeveloperToolkit} from '../src/agency/index.js';
const agency=createAgency({allowedTools:['lookup']});
agency.agents.register({id:'reader',instructions:'Find sources',tools:['lookup']});
agency.requireToolProfiles();
const tools=new ToolEngine(agency);
tools.registerSearch('lookup',{agents:['github','huggingface'],limit:3});
const result=await tools.invoke('reader','lookup',{query:'bert'});
console.log(JSON.stringify({providers:result.providers,failed:result.failed,hits:result.hits.map(h=>h.url)}));
for(const [agent,hostname] of [['github','github.com'],['huggingface','huggingface.co']]){
  assert.ok(result.hits.some(h=>h.agent===agent&&h.rank===1&&new URL(h.url).hostname===hostname));
}
const repo=await new DeveloperToolkit().githubSnapshot('nodejs/node');
assert.equal(repo.repository,'nodejs/node');
console.log(JSON.stringify({repository:repo.repository,branch:repo.branch,sha:repo.sha}));
