// Real browser rendering with deterministic local response bodies. No external traffic.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createBrowserReader,createAgency,ToolEngine} from '../src/agency/index.js';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'chromium',headless:true});
try{
  const origin='https://docs.example';
  let calls=0;
  const fetcher=async url=>{
    calls++;
    const html=url.endsWith('/big')?'x'.repeat(1048577):
      '<h1>Research</h1><p>Visible evidence</p><p hidden>hidden</p><script>document.body.innerText="wrong"</script>';
    const r=new Response(html,{headers:{'content-type':'text/html'}});
    Object.defineProperty(r,'url',{value:url.endsWith('/redirect')?'https://other.example/':url});
    return r;
  };
  const agency=createAgency({allowedTools:['page']});
  agency.requireToolProfiles();
  agency.agents.register({id:'reader',instructions:'read',tools:['page']});
  const engine=new ToolEngine(agency);
  engine.registerBrowserRead('page',createBrowserReader(browser,{origins:[origin],fetcher}));
  const read=(url,signal)=>engine.invoke('reader','page',{url},{signal});
  await assert.rejects(read('https://other.example'),/denied/);
  await assert.rejects(read(origin,AbortSignal.abort()),{name:'AbortError'});
  await assert.rejects(engine.invoke('assistant','page',{url:origin}),/permission/);
  assert.equal(calls,0);
  await assert.rejects(read(origin+'/redirect'),/denied/);
  await assert.rejects(read(origin+'/big'),/too large/);
  const {text}=await read(origin+'/manual');
  assert.match(text,/Visible evidence/);
  assert.doesNotMatch(text,/wrong|hidden/);
  assert.equal(browser.contexts().length,0);
  console.log('PASS',browser.version(),'ToolEngine, BrowserGateway, script-free render, scope, redirects, size, abort, cleanup');
}finally{await browser.close();}
