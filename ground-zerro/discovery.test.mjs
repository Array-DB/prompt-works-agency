import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discoverTalent} from './talent-discovery.mjs';
const exact=(a,b)=>a===b, folded=(a,b)=>a.normalize('NFD').replace(/\p{M}/gu,'')===b.normalize('NFD').replace(/\p{M}/gu,'');
const cases=(x,y)=>[{a:x+'é',b:x+'e',context:'strict',expected:false},{a:y+'é',b:y+'e',context:'loose',expected:true},{a:x,b:x,context:'strict',expected:true},{a:x,b:y,context:'loose',expected:false}];
const input=()=>({tools:[{id:'exact@1',predict:exact},{id:'folded@1',predict:folded}],development:cases('a','b'),validation:cases('c','d')});
test('discovery selects on development and measures held-out confusion matrix',()=>{const r=discoverTalent(input());assert.equal(r.rule,'strict-first');assert.equal(r.gain,.25);assert.equal(r.validation.precision,1);assert.equal(r.validation.recall,1);assert.equal(r.status,'candidate');assert.equal(r.approved,false);assert.equal(r.independent,false);});
test('discovery rejects overlapping and duplicate cases',()=>{const i=input();assert.throws(()=>discoverTalent({...i,validation:i.development}),/overlap/);assert.throws(()=>discoverTalent({...i,validation:[...i.validation,i.validation[0]]}),/Duplicate/);});
test('discovery rejects no improvement and invalid metrics contract',()=>{const i=input();i.tools[1].predict=exact;assert.equal(discoverTalent(i).status,'rejected');assert.throws(()=>discoverTalent({...i,minGain:0}),/gain/);i.tools[0].predict=()=>1;assert.throws(()=>discoverTalent(i),/boolean/);});
