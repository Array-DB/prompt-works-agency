// Batch 81: exercise the exact shipped desktop sign-in browser function
// without pretending to have executed a real browser or GNOME session.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');
const start=script.indexOf('async function connectDesktopLaunch(){');
const end=script.indexOf("window.addEventListener('DOMContentLoaded',()=>void connectDesktopLaunch()",start);
assert(start>=0&&end>start);
const source=script.slice(start,end);
const code='a'.repeat(64),token='b'.repeat(64);
function harness(hash='#desktop='+code+'&view=journalsPanel'){
 const elements={token:{value:''},status:{textContent:''}},events=[],location={hash};
 const ctx={location,generation:0,$:id=>elements[id],history:{replaceState:(_a,_b,hash)=>{events.push('scrub');location.hash=hash;}},
  selectModule:()=>events.push('route'),clearEvidence:()=>events.push('clear'),refresh:async()=>events.push('refresh'),
  AbortSignal,fetch:async(path,options)=>{events.push('fetch');assert.equal(path,'/desktop-session');assert.equal(options.headers.authorization,'Desktop '+code);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');return {ok:true,json:async()=>({token})};}};
 runInNewContext(source,ctx);return {ctx,elements,events};
}
test('desktop UI scrubs the one-time fragment before exchanging and refreshes the selected route',async()=>{
 const {ctx,elements,events}=harness();
 await ctx.connectDesktopLaunch();
 assert.equal(ctx.location.hash,'#journalsPanel');
 assert.equal(elements.token.value,token);
 assert.deepEqual(events,['scrub','route','fetch','clear','refresh']);
});
test('manual routes do not exchange credentials, malformed launch is cleared, expired launch fails closed',async()=>{
 const manual=harness('#connection');
 await manual.ctx.connectDesktopLaunch();assert.deepEqual(manual.events,[]);
 const malformed=harness('#desktop=invalid&view=home');
 await malformed.ctx.connectDesktopLaunch();
 assert.equal(malformed.ctx.location.hash,'connection');assert(!malformed.events.includes('fetch'));
 const expired=harness();expired.ctx.fetch=async()=>({ok:false,status:401});
 await expired.ctx.connectDesktopLaunch();
 assert.equal(expired.elements.token.value,'');
 assert.match(expired.elements.status.textContent,/Desktop sign-in failed: HTTP 401/);
 assert.equal(expired.ctx.location.hash,'connection');
});
test('an in-flight desktop exchange cannot override a newer manually changed session',async()=>{
 const {ctx,elements,events}=harness();
 let resolve;ctx.fetch=()=>new Promise(r=>{resolve=r;});
 const pending=ctx.connectDesktopLaunch();
 ctx.generation++;elements.token.value='manual-session';
 resolve({ok:true,json:async()=>({token})});await pending;
 assert.equal(elements.token.value,'manual-session');assert(!events.includes('refresh'));
});
