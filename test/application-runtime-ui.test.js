// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Dependency-free DOM projection test of the shipped alpha.19 runtime panel.
// Complement the real browser fixture in examples/verify-application-runtime-browser.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../src/agency/studio/index.html',import.meta.url),'utf8');
const source=readFileSync(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.value='';this.disabled=false;this._text='';}
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 append(...children){this.children.push(...children);if(this.tagName==='select'&&!this.value)this.value=this.children[0]?.value??'';}
 replaceChildren(...children){this._text='';this.children=children;}
}
const descendants=e=>[e,...e.children.flatMap(descendants)];
const find=(e,text)=>descendants(e).find(x=>x.textContent===text&&x.children.length===0);
test('shipped Mission Control panel projects discovery, explicit confirmation, owned URL, stop, restart and disconnect',async()=>{
 for(const id of ['runtimeRefresh','runtimeStatus','runtimeApps'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(source,/card\.append\(runtimeLaunchPanel\(job\)\)/);
 assert.match(source,/Artifacts & Deliverables/);
 const id='a'.repeat(32),digest='b'.repeat(64),plan={id:'candidate',kind:'static',project:'.',entry:'index.html',healthPath:'/'};
 let apps=[],confirmed=false;const actions=[],elements=new Map();
 const $=key=>{if(!elements.has(key))elements.set(key,new Element('div'));return elements.get(key);};$('token').value='fixture';
 const ctx={document:{createElement:tag=>new Element(tag)},$,generation:1,URLSearchParams,AbortSignal,
  studioConfirm:async()=>confirmed,mcIcon:()=>new Element('img'),mcCopyButton:()=>new Element('button'),setInterval:()=>{},
  fetch:async(path,options)=>{let response;if(options.method==='POST'){
   assert.equal(options.headers.authorization,'Bearer fixture');const action=JSON.parse(options.body);actions.push(action);
   apps=[{id,digest,title:'Fixture',plan,state:action.action==='stop'?'stopped':'running',health:'Owned HTTP health',port:12345,url:action.action==='stop'?null:'http://127.0.0.1:12345/',note:'/note.md'}];response=apps[0];
  }else if(path.includes('?'))response={candidates:[plan]};else response={applications:apps};
  return {ok:true,json:async()=>response};}};
 runInNewContext(source.slice(source.indexOf('// Alpha.19 — runtime operations')),ctx);
 const panel=ctx.runtimeLaunchPanel({id,digest});
 await find(panel,'Review & launch WebApp').onclick();
 let launch=find(panel,'Launch WebApp');assert(launch);await launch.onclick();assert.equal(actions.length,0);
 confirmed=true;await launch.onclick();assert.equal(actions[0].action,'launch');assert.equal(actions[0].confirm,true);
 const opened=find($('runtimeApps'),'Open WebApp');assert.equal(opened.href,'http://127.0.0.1:12345/');assert.equal(opened.rel,'noopener noreferrer');
 await find($('runtimeApps'),'Restart').onclick();assert.equal(actions[1].action,'restart');
 await find($('runtimeApps'),'Stop').onclick();assert.equal(actions[2].action,'stop');assert.equal(find($('runtimeApps'),'Open WebApp'),undefined);
 apps=[{...apps[0],state:'running',url:'https://unrelated.invalid/'}];await ctx.refreshRuntimes(true);assert.equal(find($('runtimeApps'),'Open WebApp'),undefined);
 ctx.clearRuntimeEvidence();assert.equal($('runtimeApps').children.length,0);
});
