// Batch 81: test the actual startup script's resource lifecycle with a fake
// Studio, so no dependency installation, persistent user data or port kills.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('../examples/start-studio.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'');
function run({port='0',listenError=null}={}){
 let created=0,closed=0,portSeen;
 const signals=new Map();
 const studio={server:{listen:async value=>{portSeen=value;if(listenError)throw listenError;return {port:45891};}},close:async()=>{closed++;}};
 const ctx={createDesktopHandoff:()=>({issue:()=> 'test-code'}),discoverJournal:async()=>null,homedir:()=>'/tmp/test-home',join:(...parts)=>parts.join('/'),mkdir:async()=>{},randomBytes:()=>({toString:()=> 'a'.repeat(64)}),
  createStudio:()=>{created++;return studio;},createResearchStudio:async()=>{created++;return studio;},
  process:{argv:['node','start-studio','--research','--offline'],env:{STUDIO_PORT:port},once:(name,fn)=>signals.set(name,fn)},
  console:{log(){},error(){}}};
 const completion=runInNewContext('(async()=>{'+script+'})()',ctx);
 return {completion,signals,get created(){return created;},get closed(){return closed;},get portSeen(){return portSeen;}};
}
test('invalid manual Studio port fails before allocating a framework',async()=>{
 const state=run({port:'65536'});
 await assert.rejects(state.completion,/Invalid STUDIO_PORT/);assert.equal(state.created,0);
});
test('failed manual listen closes allocated Studio resources',async()=>{
 const state=run({listenError:Error('EADDRINUSE')});
 await assert.rejects(state.completion,/EADDRINUSE/);assert.equal(state.created,1);assert.equal(state.closed,1);
});
test('automatic port selection and both shutdown signals use one close operation',async()=>{
 const state=run();await state.completion;assert.equal(state.portSeen,0);
 assert(state.signals.has('SIGTERM'));assert(state.signals.has('SIGINT'));
 state.signals.get('SIGTERM')();state.signals.get('SIGINT')();
 assert.equal(state.closed,1);
});
