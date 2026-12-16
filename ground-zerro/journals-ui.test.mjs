// Batch 80 — dependency-free tests of the shipped journal renderer and handlers.
// A minimal DOM double exercises state and text projection; it is not a browser
// layout or accessibility test. Live browser checks are separate.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(new URL('../src/agency/studio/index.html',import.meta.url),'utf8');
const script=readFileSync(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');
const start=script.indexOf('// Batch 80: Obsidian bridge and responsive, read-only project inspection.');
assert(start>=0);
const renderer=script.slice(start,script.indexOf('// Batch 83 — local conversational chat',start));

class Element {
 constructor(tag='div'){
  this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attributes={};
  this.value='';this.hidden=false;this.disabled=false;this.open=false;this._text='';
 }
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){
  this._text='';this.children=[...children];
  if(this.tagName==='SELECT')this.value=children[0]?.value??'';
 }
 setAttribute(key,value){this.attributes[key]=String(value);}
 getAttribute(key){return this.attributes[key]??null;}
 removeAttribute(key){delete this.attributes[key];}
 querySelectorAll(tag){return this.children.filter(c=>c.tagName===tag.toUpperCase());}
 focus(){this.focused=true;}
}
function project(id,title,category='desktop'){
 return {id,title,category,revision:2,continuityStatus:'current',
  workforce:{team:[{id:'reviewer',division:'Engineering',responsibilities:['Review']} ]},
  tasks:[{title:'Plan desktop UI',status:'needs-review',specialistId:'reviewer',dependsOn:[],acceptance:['Check keyboard access']}],
  gaps:[{capability:'UI verification',status:'unverified',evidenceRequired:['Browser evidence']}],
  blockers:['Confirm scope'],history:[{number:1,digest:'first'},{number:2,digest:'second'}],
  progress:{state:'planned',notBefore:null,checkpoints:[{taskId:'review',at:'2026-12-16'}]},authorized:false};
}
function load(projects){return {status:'loaded',projects,authorized:false};}
function harness(){
 const elements=new Map([...html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\bid="([^"]+)"/gi)].map(m=>[m[2],new Element(m[1])]));
 const $=id=>{assert(elements.has(id),'Missing HTML element: '+id);return elements.get(id);};
 const buttons=[...html.matchAll(/data-journal-view="([^"]+)"/g)].map(m=>{const el=new Element('button');el.dataset.journalView=m[1];return el;});
 const ctx={document:{createElement:tag=>new Element(tag),querySelectorAll:()=>buttons},$,generation:0,
  refresh:async()=>ctx.renderJournals(load([])),clearEvidence:()=>ctx.renderJournals(null)};
 runInNewContext(renderer,ctx);
 return {ctx,$,buttons};
}

test('disconnected, missing configuration, empty registry and unavailable registry are distinct',()=>{
 const {ctx,$}=harness();
 assert.equal($('journalsBadgeText').textContent,'Disconnected');
 assert.equal($('journalsTotal').textContent,'—');
 assert.equal($('journalsWorkspace').hidden,true);
 assert.equal($('journalsConnect').hidden,false);
 assert.equal($('journalsSearch').disabled,true);
 ctx.renderJournals({status:'not-configured'});
 assert.equal($('journalsBadgeText').textContent,'Setup required');
 assert.equal($('journalsSetup').open,true);
 assert.equal($('journalsConnect').hidden,true);
 ctx.renderJournals(load([]));
 assert.equal($('journalsTotal').textContent,'0');
 assert.equal($('journalsTaskTotal').textContent,'0');
 assert.equal($('journalsGapTotal').textContent,'0');
 assert.equal($('journalsEmptyTitle').textContent,'No registered projects');
 ctx.renderJournals({status:'unavailable'});
 assert.equal($('journalsBadgeText').textContent,'Registry unavailable');
 assert.equal($('journalsTotal').textContent,'—');
});

test('project library filters by title and category, selects records, and clears no-match state',()=>{
 const {ctx,$}=harness();
 ctx.renderJournals(load([project('p1','Desktop journal'),project('p2','Research notebook','research')]));
 assert.equal($('journalsTotal').textContent,'2');
 assert.equal($('journalsTaskTotal').textContent,'2');
 assert.equal($('journalsGapTotal').textContent,'2');
 assert.equal($('journalsWorkspace').hidden,false);
 assert.equal($('journalsEmpty').hidden,true);
 assert.equal($('journalsProjectTitle').textContent,'Desktop journal');
 $('journalsProjectList').children[1].onclick();
 assert.equal($('journalsProjectTitle').textContent,'Research notebook');
 assert.equal($('journalsProjectList').children[1].getAttribute('aria-pressed'),'true');
 $('journalsSearch').value='DESKTOP';$('journalsSearch').oninput();
 assert.equal($('journalsProjectTitle').textContent,'Desktop journal');
 assert.equal($('journalsMatchCount').textContent,'1 / 2');
 $('journalsSearch').value='absent';$('journalsSearch').oninput();
 assert.equal($('journalsViewControls').hidden,true);
 assert.equal($('journalsProjectTitle').textContent,'');
 assert.match($('journalsDetails').textContent,/No matching projects/);
 $('journalsClear').onclick();
 assert.equal($('journalsSearch').value,'');
 assert.equal($('journalsSearch').focused,true);
 assert.equal($('journalsMatchCount').textContent,'2 / 2');
});

test('all six views preserve recorded details and represent text literally',()=>{
 const {ctx,$,buttons}=harness();
 const title='<img src=x onerror=alert(1)>';
 ctx.renderJournals(load([project('p1',title)]));
 assert.equal($('journalsProjectTitle').textContent,title);
 for(const [view,expected] of [
  ['overview','Confirm scope'],['workforce','reviewer'],['roadmap','Check keyboard access'],
  ['gaps','Browser evidence'],['continuity','2026-12-16'],['history','second']
 ]){
  const button=buttons.find(b=>b.dataset.journalView===view);
  button.onclick();
  assert.match($('journalsDetails').textContent,new RegExp(expected));
  assert.equal(button.getAttribute('aria-pressed'),'true');
  assert.equal($('journalsView').value,view);
 }
 assert.ok($('journalsDetails').textContent.indexOf('second')<$('journalsDetails').textContent.indexOf('first'));
 // Native select is the narrow-screen alternative.
 $('journalsView').value='overview';$('journalsView').onchange();
 assert.match($('journalsDetails').textContent,/Execution authorizationNone/);
});

test('refresh is single-flight, failures clear visible evidence, token clearing removes details',async()=>{
 const {ctx,$}=harness();
 ctx.renderJournals(load([project('p1','Private project')]));
 let reject,requests=0;
 ctx.refresh=()=>{requests++;return new Promise((_,r)=>{reject=r;});};
 const pending=$('journalsRefresh').onclick();
 assert.equal($('journalsRefresh').disabled,true);
 await $('journalsRefresh').onclick();
 assert.equal(requests,1);
 reject(new Error('Request failed: 401'));await pending;
 assert.equal($('journalsRefresh').disabled,false);
 assert.equal($('journalsBadgeText').textContent,'Connection failed');
 assert.equal($('journalsTotal').textContent,'—');
 assert.equal($('journalsProjectTitle').textContent,'');
 assert.equal($('journalsDetails').textContent,'No project records loaded.');
 assert.equal($('journalsProjectList').children.length,0);
 assert.equal($('journalsProject').children.length,0);
 // A completion belonging to an older token must not restore the failure state.
 const stale=$('journalsRefresh').onclick();
 ctx.generation++;ctx.clearEvidence();
 reject(new Error('Disconnected'));await stale;
 assert.equal($('journalsBadgeText').textContent,'Disconnected');
 assert.equal($('journalsRefresh').disabled,false);
});

test('category filter and sort use registered data without changing record order; counts clear on disconnect',()=>{
 const {ctx,$}=harness();
 const a=project('a','Zulu desktop');
 const b=project('b','Alpha research','research');b.revision=5;b.continuityStatus='missing';b.gaps=[];
 const c=project('c','Beta desktop');c.revision=3;
 const records=[a,b,c];
 ctx.renderJournals(load(records));
 assert.equal($('journalsContinuityTotal').textContent,'2');
 assert.equal($('journalsReadTime').hidden,false);
 $('journalsSort').value='title';$('journalsSort').onchange();
 assert.deepEqual($('journalsProjectList').children.map(el=>el.dataset.journalProject),['b','c','a']);
 $('journalsCategoryFilter').value='desktop';$('journalsCategoryFilter').onchange();
 assert.equal($('journalsMatchCount').textContent,'2 / 3');
 $('journalsSearch').value='Beta';$('journalsSearch').oninput();
 assert.equal($('journalsProjectTitle').textContent,'Beta desktop');
 $('journalsClear').onclick();
 assert.equal($('journalsCategoryFilter').value,'');
 assert.equal($('journalsMatchCount').textContent,'3 / 3');
 $('journalsSort').value='revision';$('journalsSort').onchange();
 assert.deepEqual($('journalsProjectList').children.map(el=>el.dataset.journalProject),['b','c','a']);
 assert.deepEqual(records.map(p=>p.id),['a','b','c']);
 ctx.renderJournals(null);
 assert.equal($('journalsContinuityTotal').textContent,'—');
 assert.equal($('journalsReadTime').textContent,'');
 assert.equal($('journalsReadTime').hidden,true);
 assert.equal($('journalsCategoryFilter').disabled,true);
});

test('Obsidian bridge uses a fixed open-only URI and setup is explicit',()=>{
 const {ctx,$}=harness();
 assert.equal($('journalsOpenObsidian').getAttribute('href'),'obsidian://open?vault=Prompt%20Works%20G0%20Journals&file=Prompt%20Works%20Journals.md');
 $('journalsVaultName').value='My vault &file=Other';$('journalsVaultName').oninput();
 assert.equal($('journalsOpenObsidian').getAttribute('href'),'obsidian://open?vault=My%20vault%20%26file%3DOther&file=Prompt%20Works%20Journals.md');
 $('journalsVaultName').value=' ';$('journalsVaultName').oninput();
 assert.equal($('journalsOpenObsidian').hidden,true);
 assert.equal($('journalsOpenObsidian').getAttribute('href'),null);
 $('journalsSetupAction').onclick();
 assert.equal($('journalsSetup').open,true);
 assert.equal($('journalsSetupSummary').focused,true);
 assert.equal($('journalsBadgeText').textContent,'Disconnected');
});

test('copy buttons copy only displayed static commands and report clipboard failures',async()=>{
 const {ctx,$}=harness();
 const copied=[];
 ctx.navigator={clipboard:{writeText:async text=>{copied.push(text);}}};
 $('journalsSetupCommand').textContent='node examples/setup-obsidian-journal.mjs';
 await $('journalsCopySetup').onclick();
 assert.deepEqual(copied,['node examples/setup-obsidian-journal.mjs']);
 assert.equal($('journalsCopyStatus').textContent,'Command copied.');
 ctx.navigator={clipboard:{writeText:async()=>{throw Error('denied');}}};
 await $('journalsCopyLaunch').onclick();
 assert.match($('journalsCopyStatus').textContent,/Clipboard unavailable/);
});
