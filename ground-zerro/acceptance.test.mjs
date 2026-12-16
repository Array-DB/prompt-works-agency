import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reconcile} from './acceptance.mjs';
const baseline=await readFile(new URL('../FEATURE-MATRIX.md',import.meta.url),'utf8');
const register=await readFile(new URL('../docs/ACCEPTANCE-5.29.md',import.meta.url),'utf8');
test('formal decisions reconcile without new acceptance',()=>{const r=reconcile(baseline,register);assert.equal(r.accepted,90);assert.equal(r.open,41);assert.equal(r.requirements.length,131);assert.ok(r.requirements.every(x=>!x.freshVerification));});
test('missing or duplicate requirements rejected',()=>{const row=register.split('\n').find(l=>l.startsWith('| 01.01 '));assert.throws(()=>reconcile(baseline,register.replace(row,'')));assert.throws(()=>reconcile(baseline,register+'\n'+row));});
test('altered decisions and requirement names rejected',()=>{assert.throws(()=>reconcile(baseline,register.replace('| ACCEPTED |','| PARTIAL |')));assert.throws(()=>reconcile(baseline,register.replace('Agent execution loop','Changed requirement')));});
