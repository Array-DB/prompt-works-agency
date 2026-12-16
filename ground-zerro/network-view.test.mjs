import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {networkView} from './network-view.mjs';
import {validateDraft} from './matrix-draft.mjs';
test('network preview never claims recorded evidence',()=>{const v=networkView(null,validateDraft);assert.equal(v.recorded,false);assert.equal(v.nodes.length,11);assert.equal(v.edges.length,24);});
test('network projection preserves only recorded relationship fields',()=>{const r={nodes:[{id:'a',formFactor:'tool',secret:'hidden'},{id:'b'}],edges:[{from:'a',to:'b',kind:'execution',secret:'hidden'}]};const v=networkView(r,validateDraft);assert.equal(v.recorded,true);assert.equal(v.edges.length,1);assert.ok(!JSON.stringify(v).includes('hidden'));assert.equal(r.nodes[0].secret,'hidden');});
test('invalid graph falls back to architecture',()=>{assert.equal(networkView({nodes:[{id:'a'}],edges:[{from:'a',to:'missing',kind:'execution'}]},validateDraft).recorded,false);});
test('browser projection matches tested source',async()=>{const source=await readFile(new URL('./network-view.mjs',import.meta.url),'utf8');const js=await readFile(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');assert.ok(js.includes(source.replace('export function','function')));});
