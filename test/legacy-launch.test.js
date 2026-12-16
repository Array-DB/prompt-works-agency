import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geometry,terminalArgs,launchLegacy} from '../bin/legacy-launch.js';
test('portrait launch preserves argv and uses 42x45 cells',()=>{assert.equal(geometry,'42x45');assert.deepEqual(terminalArgs('gnome-terminal',['node','a b','--in-terminal']).slice(-3),['node','a b','--in-terminal']);assert.ok(terminalArgs('xterm',[]).includes(geometry));});
test('child window never recursively launches',async()=>{const old=process.env.PROMPT_WORKS_LEGACY_WINDOW;process.env.PROMPT_WORKS_LEGACY_WINDOW='1';try{assert.equal(await launchLegacy(),false);}finally{if(old===undefined)delete process.env.PROMPT_WORKS_LEGACY_WINDOW;else process.env.PROMPT_WORKS_LEGACY_WINDOW=old;}});
