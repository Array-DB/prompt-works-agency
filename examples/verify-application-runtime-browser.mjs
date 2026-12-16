// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Real shipped Studio HTML/JS/CSS, real authenticated HTTP router and runtime.
// Fixtures only: never accesses the user's Vault, installed Studio or other apps.
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {createAgencyServer} from '../src/agency/integration.js';
import {createApplicationRuntimeManager} from '../ground-zerro/application-runtime.mjs';
const base=await mkdtemp(join(tmpdir(),'runtime-browser-')),root=join(base,'workspaces'),vault=join(base,'vault'),workspace=join(root,'mission-browser');
let browser,server,runtime;
try{
 await mkdir(workspace,{recursive:true});await mkdir(vault);await writeFile(join(workspace,'index.html'),'<h1>Browser fixture application</h1>');
 const job={id:'e'.repeat(32),digest:'f'.repeat(64),title:'Browser fixture',status:'report-ready',workspaceAuthorized:true,report:{workspace,engineering:{validation:'passed'}}};
 runtime=createApplicationRuntimeManager({vault,root,directory:join(base,'state'),intervalMs:100});
 const token='browser-fixture-token-not-a-real-secret';
 const assets=new URL('../src/agency/studio/',import.meta.url),icons={};
 for(const file of await readdir(new URL('icons/',assets)))if(file.endsWith('.svg'))icons[file.slice(0,-4)]=await readFile(new URL('icons/'+file,assets));
 const studio={html:await readFile(new URL('index.html',assets),'utf8'),js:await readFile(new URL('studio.js',assets),'utf8'),css:await readFile(new URL('studio.css',assets),'utf8'),icons,
  applicationRuntime:runtime,missionControl:{status:async()=>({vault,entries:[],jobs:[job],workspaceEnabled:true,running:false})},
  overview:async()=>({journals:{status:'loaded',projects:[],authorized:false},operations:{errors:[],audit:[]},agents:[],tasks:[],schedule:[],workflows:[],knowledgeAccess:false,scheduleAccess:false})};
 server=createAgencyServer({},{token,studio});const {port}=await server.listen();const url='http://127.0.0.1:'+port;
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
 const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url+'/#connection');await page.locator('#token').fill(token);
 await page.evaluate(()=>location.hash='journalsPanel');await page.locator('#mcRefresh').click();
 await page.getByRole('button',{name:'Review & launch WebApp'}).click();
 await page.getByRole('button',{name:'Launch WebApp',exact:true}).click();
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal((await runtime.status()).applications.length,0);
 await page.getByRole('button',{name:'Launch WebApp',exact:true}).click();
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 const open=page.getByRole('link',{name:'Open WebApp'});await open.waitFor({timeout:15000});
 const [app]=await Promise.all([page.waitForEvent('popup'),open.click()]);await app.getByRole('heading',{name:'Browser fixture application'}).waitFor();await app.close();
 await page.getByRole('button',{name:'Restart',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#runtimeApps .mcState')?.textContent==='running',{},{timeout:20000});
 await page.getByRole('button',{name:'Stop',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#runtimeApps .mcState')?.textContent==='stopped',{},{timeout:15000});
 assert.equal(await open.count(),0);assert.equal(await page.getByText('Artifacts & Deliverables').count(),1);
 assert.deepEqual(errors,[]);
 await page.setViewportSize({width:360,height:800});
 assert(await page.locator('#runtimeApps').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Runtime card overflows on mobile');
 console.log('PASS: real Mission Control discovery, cancel, launch, open, restart, stop, artifact panel and mobile runtime card');
}finally{await browser?.close();await server?.close();await runtime?.close();await rm(base,{recursive:true,force:true});}
