// Batch 80 — run after installing project dev dependencies and Chromium.
// This browser test serves the actual Studio UI with disposable fixture data;
// it never contacts a live provider, personal vault, or registered project.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {openProjectRegistry} from '../ground-zerro/project-registry.mjs';
import {journalsReport} from '../ground-zerro/journals-report.mjs';

const directory=await mkdtemp(join(tmpdir(),'journals-ui-'));
let browser;
try{
 const registry=await openProjectRegistry(directory);
 try{
  await registry.ingest('## Desktop project\nDesign a desktop interface.\n## Research <img src=x onerror=alert(1)>\nResearch a documentation workflow.');
 }finally{await registry.close();}
 const loaded=await journalsReport({registry:directory});
 assert.equal(loaded.status,'loaded');
 assert.equal(loaded.projects.length,2);
 const fixtureToken='journals-ui-fixture-token-not-a-real-secret';
 const base='http://journals.test';
 const root=new URL('../',import.meta.url);
 const studio=new URL('src/agency/studio/',root);
 const staticFiles=new Map([
  ['/','index.html'],['/studio.js','studio.js'],['/studio.css','studio.css']
 ]);
 const icons=new Set(['house','box','cog','network','sparkles','clipboard-check','book-open','calendar-clock','shield-check','activity','settings','plus','mic','arrow-up']);
 const assets=new Map([
  ['agency-guide.webp','agency-studio-guide.webp'],
  ...['agency-logo.webp','agency-team.webp','Ground_Zerro_Logo.png','Neon_Logo.png','menu-agent.webp','menu-clover.webp','menu-astronaut.webp','agent-g0.webp','agent-g0-orchestrator.webp','agent-g0-poster.webp','world-model-ground-zerro.webp','agency-home-art.webp','neural-network.webp','neural-capability-matrix.webp','agency-mascot.webp'].map(name=>[name,name])
 ]);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 for(const width of [1440,477,360,320]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],methods=[];
  let report=loaded,fail=false;
  page.on('pageerror',error=>errors.push(error.message));
  // Intercept all requests: only the bundled UI assets and mock GET /overview
  // are allowed. No real network request is performed.
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url());
   if(url.origin!==base)return route.abort();
   const path=url.pathname;
   if(path==='/overview'){
    methods.push(request.method());
    if(fail||request.headers().authorization!=='Bearer '+fixtureToken)return route.fulfill({status:401,body:'Unauthorized'});
    assert.equal(request.method(),'GET');
    return route.fulfill({json:{journals:report,operations:{errors:[],audit:[]},agents:[],tasks:[],schedule:[],workflows:[],knowledgeAccess:false,scheduleAccess:false}});
   }
   if(staticFiles.has(path)){
    const name=staticFiles.get(path);
    const type=name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'text/css';
    return route.fulfill({contentType:type,body:await readFile(new URL(name,studio))});
   }
   const icon=path.match(/^\/icons\/([a-z-]+)\.svg$/);
   if(icon&&icons.has(icon[1]))return route.fulfill({contentType:'image/svg+xml',body:await readFile(new URL('icons/'+icon[1]+'.svg',studio))});
   const asset=assets.get(path.slice(1));
   if(asset)return route.fulfill({contentType:asset.endsWith('.png')?'image/png':'image/webp',body:await readFile(new URL('assets/'+asset,root))});
   return route.fulfill({status:404,body:'Not found'});
  });
  async function fit(){
   assert(await page.locator('#journalsPanel').evaluate(el=>{
    const rect=el.getBoundingClientRect();
    return rect.left>=-1&&rect.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;
   }),'Journal panel overflows at '+width);
   assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth+1),'Document overflows at '+width);
  }
  async function refresh(expected){
   await page.locator('#journalsRefresh').click();
   await page.waitForFunction(text=>document.getElementById('journalsBadgeText').textContent===text&&!document.getElementById('journalsRefresh').disabled,expected);
  }
  await page.goto(base+'/#journalsPanel');
  assert(await page.locator('#journalsEmpty').isVisible());
  assert.equal(await page.locator('#journalsTotal').textContent(),'—');
  await fit();
  await page.locator('#journalsConnect').click();
  await page.locator('#token').fill(fixtureToken);
  await page.locator('#refresh').click();
  await page.waitForFunction(()=>document.getElementById('status').textContent==='Connected');
  await page.locator('#studioBack').click();
  await page.locator('#journalsWorkspace').waitFor({state:'visible'});
  assert.equal(await page.locator('#journalsTotal').textContent(),'2');
  assert.equal(await page.locator('#journalsContinuityTotal').textContent(),'0');
  assert(await page.locator('#journalsOpenObsidianQuick').isVisible());
  await page.locator('#journalsVaultName').fill('My vault &file=Other');
  assert.equal(await page.locator('#journalsOpenObsidianQuick').getAttribute('href'),'obsidian://open?vault=My%20vault%20%26file%3DOther&file=Prompt%20Works%20Journals.md');
  await page.locator('#journalsSort').selectOption('title');
  await page.locator('#journalsCategoryFilter').selectOption('research');
  assert.equal(await page.locator('#journalsMatchCount').textContent(),'1 / 2');
  await fit();
  await page.locator('#journalsSearch').fill('research');
  assert.equal(await page.locator('#journalsProjectTitle').textContent(),loaded.projects[1].title);
  assert.equal(await page.locator('#journalsProjectTitle img').count(),0);
  for(const view of ['overview','workforce','roadmap','gaps','continuity','history']){
   if(await page.locator('#journalsView').isVisible())await page.locator('#journalsView').selectOption(view);
   else await page.locator('[data-journal-view="'+view+'"]').click();
   assert.equal(await page.locator('#journalsView').inputValue(),view);
   assert((await page.locator('#journalsDetails').textContent()).trim().length>0);
   await fit();
  }
  await page.locator('#journalsSearch').fill('no fixture matches');
  assert.match(await page.locator('#journalsDetails').textContent(),/No matching projects/);
  await page.locator('#journalsClear').click();
  assert.equal(await page.locator('#journalsMatchCount').textContent(),'2 / 2');
  report={status:'not-configured',projects:[],authorized:false};
  await refresh('Setup required');
  assert(await page.locator('#journalsSetup').evaluate(el=>el.open));
  report={status:'loaded',projects:[],authorized:false};
  await refresh('Registry loaded');
  assert.equal(await page.locator('#journalsTotal').textContent(),'0');
  report=loaded;
  await refresh('Registry loaded');
  assert.equal(await page.locator('#journalsTotal').textContent(),'2');
  fail=true;
  await refresh('Connection failed');
  assert(await page.locator('#journalsWorkspace').isHidden());
  assert.equal(await page.locator('#journalsProjectTitle').textContent(),'');
  assert.equal(await page.locator('#journalsTotal').textContent(),'—');
  assert(methods.every(method=>method==='GET'));
  assert.deepEqual(errors,[]);
  await fit();
  await page.close();
  console.log('PASS '+width+'px: disconnected, loaded, six views, filtering, registry states, error clearing, width, GET only');
 }
}finally{
 await browser?.close();
 await rm(directory,{recursive:true,force:true});
}
