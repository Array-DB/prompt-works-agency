// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {PassThrough} from 'node:stream';
import {render,Box} from 'ink';
import {ThinkingIndicator} from '../src/ui/ThinkingIndicator.js';
import {ToolTrail} from '../src/ui/ToolTrail.js';
import {setTimeout as wait} from 'node:timers/promises';

test('Ink keeps the latest results and animates during a 10000-call transcript',async()=>{
 const entries=[];
 for(let i=0;i<10000;i++)entries.push({action:'call',name:'bash',cmd:'run-'+i},{action:'result',ok:i%2===0,exit:i%2});
 entries.push({action:'call',name:'bash',cmd:'last-running'});
 const stdout=new PassThrough();
 stdout.columns=80;
 let output='';
 stdout.on('data',chunk=>{output+=chunk.toString();});
 const h=React.createElement;
 const tree=status=>h(Box,{flexDirection:'column'},h(ThinkingIndicator,{status}),h(ToolTrail,{entries}));
 const app=render(tree('working…'),{stdout,stdin:new PassThrough(),stderr:new PassThrough(),debug:true,patchConsole:false,exitOnCtrlC:false});
 try{
   for(let i=0;i<40&&!/⠙/.test(output);i++)await wait(50);
   assert.match(output,/Thinking/);
   assert.match(output,/⠙/);
   assert.match(output,/9989 earlier tool steps/);
   assert.match(output,/last-running/);
   assert.doesNotMatch(output,/run-1000/);
   assert.match(output,/✓/);
   assert.match(output,/✖/);
   app.rerender(tree('Checking results'));
   await wait(100);
   assert.match(output,/Checking results/);
   assert.equal(entries.length,20001);
 }finally{app.unmount();app.cleanup();}
});
