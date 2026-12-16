// Batch 57: local, read-only browser smoke test. Run against your own Studio.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
assert(process.env.STUDIO_URL,'Set STUDIO_URL to the actual printed Studio URL');
const url=new URL(process.env.STUDIO_URL);
assert(url.port && !url.username && !url.password && url.pathname==='/' && !url.search && !url.hash,'Use the printed loopback root URL');
assert.equal(url.hostname,'127.0.0.1','Loopback Studio only');
assert.equal(url.protocol,'http:');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try {
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url.href);
  await page.locator('#navToggle').click();
  assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'),'false');
  for(const route of ['cubePanel','g0','neuralNetworkPanel','matrixPanel','journalsPanel','agentG0Panel','worldModelPanel','home']){
   await page.locator('#navToggle').click();
   await page.locator(`#studioNav a[href="#${route}"]`).click();
   await page.locator(`#${route}`).waitFor({state:'visible'});
   assert.equal(await page.locator('[data-view]:visible').count(),1);
   // Batch 75: decode visible artwork and check horizontal fit on every route.
   const images=page.locator(`#${route} img:visible`);
   for(const img of await images.all()){
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(el=>el.decode());
    assert(await img.evaluate(el=>el.naturalWidth>0 && el.naturalHeight>0),`Artwork decode: ${route}`);
   }
   assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth+1),`Horizontal overflow: ${route} at ${width}`);
  }
  await page.locator('#navToggle').click();
  await page.locator('#studioNav a[href="#journalsPanel"]').click();
  await page.locator('#journalsPanel').waitFor({state:'visible'});
  assert(await page.locator('#journalsEmpty').isVisible());
  assert(await page.locator('#journalsConnect').isVisible());
  assert(await page.locator('#journalsWorkspace').isHidden());
  assert(await page.locator('#journalsSearch').isDisabled());
  assert(await page.locator('#journalsProject').isDisabled());
  assert(await page.locator('#journalsView').isDisabled());
  assert.deepEqual(await page.locator('#journalsView option').evaluateAll(options=>options.map(o=>o.value)),['overview','workforce','roadmap','gaps','continuity','history']);
  await page.locator('#journalsRefresh').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Request failed:'));
  assert(await page.locator('#journalsProject').isDisabled());
  assert(await page.locator('#journalsSearch').isDisabled());
  assert.equal(await page.locator('#journalsDetails').textContent(),'No project records loaded.');
  assert.equal(await page.locator('#journalsBadgeText').textContent(),'Connection failed');
  assert(await page.locator('#journalsConnect').isVisible());
  assert(await page.locator('#journalsTotal').textContent()==='—');
  await page.locator('#navToggle').click();
  await page.locator('#studioNav a[href="#home"]').click();
  assert.equal(await page.locator('.header-emblems img').count(),2);
  assert(await page.locator('.header-emblems img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)));
  const poster=page.locator('#home .home-original-art img');
  await poster.scrollIntoViewIfNeeded();
  await poster.evaluate(img=>img.decode());
  assert(await poster.evaluate(img=>img.naturalWidth===1089 && img.naturalHeight===2048),'Original poster dimensions');
  assert(await poster.evaluate(img=>{
   const figure=img.parentElement, rect=img.getBoundingClientRect();
   return figure.previousElementSibling.matches('.checkpoint') &&
    figure.nextElementSibling.matches('.home-chat') && rect.width>0 &&
    Math.abs(rect.height-rect.width*2048/1089)<2 && rect.left>=-1 && rect.right<=innerWidth+1;
  }),'Poster placement, proportions and viewport fit');
  assert(await page.locator('.chat-send').isDisabled());
  assert(await page.locator('body').evaluate(el=>el.scrollWidth<=innerWidth+1),'Horizontal page overflow');
  assert.deepEqual(errors,[]);
  console.log(`PASS viewport ${width}: navigation, route artwork, emblems, draft chat, page width`);
  await page.close();
 }
} finally {await browser.close();}
