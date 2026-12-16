import test from 'node:test';
import assert from 'node:assert/strict';
import { frameWidth,inputWidth,bannerLayout } from '../src/ui/layout.js';
import { mkdtempSync,mkdirSync,symlinkSync,writeFileSync,readFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
test('invalid terminal geometry produces finite integer widths',()=>{
 for(const value of [NaN,Infinity,-Infinity,-5,0,3.8,'80']) {assert.ok(Number.isInteger(frameWidth(value)));assert.ok(inputWidth(value)>=1);}
 assert.equal(bannerLayout(NaN,36),'tiny');
});
test('launcher replaces icon symlink without modifying its target',{skip:process.platform!=='linux'},t=>{
 const home=mkdtempSync(join(tmpdir(),'launcher-test-'));t.after(()=>rmSync(home,{recursive:true,force:true}));
 const dir=join(home,'prompt-works','launcher');mkdirSync(dir,{recursive:true});const target=join(home,'target');writeFileSync(target,'untouched');symlinkSync(target,join(dir,'prompt-works.png'));
 execFileSync(process.execPath,['scripts/install-launcher.js'],{env:{...process.env,XDG_DATA_HOME:home}});assert.equal(readFileSync(target,'utf8'),'untouched');assert.deepEqual(readFileSync(join(dir,'prompt-works.png')),readFileSync('assets/launcher-icon.png'));
});
test('extension rejects malformed UUID and bounds authenticated requests',async()=>{
 const commands={};let inputs=['------------------------------------'];const requests=[];
 const vscode={workspace:{getConfiguration:()=>({get:()=>8765}),openTextDocument:async()=>({})},window:{showInputBox:async()=>inputs.shift(),showTextDocument:async()=>{},showErrorMessage:e=>assert.fail(e)},commands:{registerCommand:(id,fn)=>{commands[id]=fn;}}};
 const module={exports:{}};runInNewContext(readFileSync('extensions/vscode/extension.cjs','utf8'),{module,require:()=>vscode,AbortSignal,fetch:async(url,options)=>{requests.push({url,options});return {ok:true,json:async()=>({})};}});module.exports.activate({subscriptions:[]});await commands['agency.taskStatus']();assert.equal(requests.length,0);
 inputs=['12345678-1234-1234-1234-123456789abc','token'];await commands['agency.taskStatus']();assert.equal(requests.length,1);assert.equal(requests[0].options.redirect,'error');assert.ok(requests[0].options.signal instanceof AbortSignal);
});
