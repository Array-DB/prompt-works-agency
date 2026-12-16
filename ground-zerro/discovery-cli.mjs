// Offline demonstration; synthetic examples are not independent real-world evidence.
import {discoverTalent} from './talent-discovery.mjs';
const exact=(a,b)=>a===b;
const folded=(a,b)=>a.normalize('NFD').replace(/\p{M}/gu,'')===b.normalize('NFD').replace(/\p{M}/gu,'');
const cases=(x,y)=>[{a:x+'é',b:x+'e',context:'strict',expected:false},{a:y+'é',b:y+'e',context:'loose',expected:true},{a:x,b:x,context:'strict',expected:true},{a:x,b:y,context:'loose',expected:false}];
console.log(JSON.stringify(discoverTalent({tools:[{id:'demo-exact@1',predict:exact},{id:'demo-folded@1',predict:folded}],development:cases('a','b'),validation:cases('c','d')}),null,2));
