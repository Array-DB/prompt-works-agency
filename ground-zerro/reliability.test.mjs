import {test} from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {validateDraft} from './matrix-draft.mjs';
import {networkView} from './network-view.mjs';
import {matrixView} from './matrix-view.mjs';
import {architectureSelection} from './architecture-view.mjs';
const nodes=Array.from({length:64},(_,i)=>({id:`n${i}`}));
const edges=nodes.flatMap((n,i)=>nodes.slice(i+1,i+10).map(m=>({from:n.id,to:m.id,kind:'execution'}))).slice(0,512);
const report={nodes,edges};
test('maximum graph projection preserves every relationship and identity',()=>{
 const t=performance.now();
 for(let i=0;i<20;i++){const n=networkView(report,validateDraft),m=matrixView(report,validateDraft);assert.equal(n.recorded,true);assert.equal(m.recorded,true);assert.equal(m.edges.length,512);for(const node of nodes)assert.ok(architectureSelection(n,m,node.id));}
 console.log(`20 maximum-size projection and inspection cycles: ${(performance.now()-t).toFixed(2)} ms`);
});
test('malformed and oversized graph evidence never becomes recorded',()=>{
 for(const r of [{nodes:[null],edges:[]},{nodes:[...nodes,{id:'extra'}],edges:[]},{nodes,edges:[...edges,edges[0]]},{nodes:[{id:'a'},{id:'a'}],edges:[]},{nodes:[{id:'a'}],edges:[{from:'a',to:'a',kind:'execution'}]},{nodes,edges:[null]}]){assert.equal(networkView(r,validateDraft).recorded,false);assert.equal(matrixView(r,validateDraft).recorded,false);}
});
const source=await readFile(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');
const safe=source.slice(source.indexOf('async function safe('),source.indexOf("$('refresh').onclick"));
test('old session failure cannot clear current session evidence',async()=>{
 const c=vm.createContext({generation:0,clearEvidence(){throw Error('unexpected clear');},$(){throw Error('unexpected status');}});vm.runInContext(safe,c);let reject;const pending=c.safe(()=>new Promise((_,r)=>{reject=r;}));c.generation++;reject(Error('old request'));await pending;
});
test('current session failure clears evidence and reports error',async()=>{
 const status={};let cleared=0;const c=vm.createContext({generation:0,clearEvidence(){cleared++;},$(){return status;}});vm.runInContext(safe,c);await c.safe(async()=>{throw Error('request failed');});assert.equal(cleared,1);assert.equal(status.textContent,'request failed');
});
