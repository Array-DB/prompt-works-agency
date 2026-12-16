import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCompositionGraph} from './recursive-composition.mjs';
import {adaptiveMatrix} from './adaptive-matrix.mjs';
const cases=(x,y)=>[{a:x+'é',b:x+'e',context:'strict',expected:false},{a:y+'é',b:y+'e',context:'loose',expected:true},{a:x,b:x,context:'strict',expected:true},{a:x,b:y,context:'loose',expected:false}];
function setup(){const graph=createCompositionGraph({roots:[{id:'a',predict:(a,b)=>a===b},{id:'b',predict:(a,b)=>a.normalize('NFD').replace(/\p{M}/gu,'')===b.normalize('NFD').replace(/\p{M}/gu,'')}]});const n=graph.experiment({parents:['a','b'],development:cases('a','b'),validation:cases('c','d')});return {graph,n};}
const opts={weights:{precision:.75,recall:.25},input:{a:'fé',b:'fe',context:'loose'}};
test('adaptive matrix selects reviewed composition and executes prediction',async()=>{const {graph,n}=setup();graph.review(n.id,{reviewer:'test',reason:'fixture'});const r=await adaptiveMatrix({graph,...opts});assert.equal(r.status,'completed');assert.equal(r.turns[0].nodes[0].value.selected,n.id);assert.equal(r.turns[0].nodes[1].value.prediction,true);assert.equal(r.automaticPromotion,false);});
test('adaptive matrix excludes unreviewed candidates and missing evidence',async()=>{const {graph,n}=setup();await assert.rejects(adaptiveMatrix({graph,...opts}),/reviewed evidence/);assert.throws(()=>graph.predict(n.id,'a','a','strict'),/review/);});
test('adaptive matrix rejects invalid weights and insufficient cohort',async()=>{const {graph,n}=setup();graph.review(n.id,{reviewer:'test',reason:'fixture'});await assert.rejects(adaptiveMatrix({graph,...opts,weights:{precision:1,recall:1}}),/sum/);await assert.rejects(adaptiveMatrix({graph,...opts,minCases:5}),/cohort/);});
