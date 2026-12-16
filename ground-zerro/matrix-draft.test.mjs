import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateDraft} from './matrix-draft.mjs';
const nodes=[{id:'a'},{id:'b'}], edge={from:'a',to:'b',kind:'execution'};
test('draft orders immediate edges and allows delayed feedback without authorization',()=>{assert.deepEqual(validateDraft(nodes,[edge,{from:'b',to:'a',kind:'feedback'}]),{order:['a','b'],automaticPromotion:false,authorized:false});});
test('draft rejects cycles, unknown endpoints and duplicates',()=>{for(const edges of [[edge,{from:'b',to:'a',kind:'execution'}],[edge,edge],[{...edge,to:'missing'}]])assert.throws(()=>validateDraft(nodes,edges));});
test('Studio embeds identical validator and all editor controls',async()=>{const js=await readFile(new URL('../src/agency/studio/studio.js',import.meta.url),'utf8');const html=await readFile(new URL('../src/agency/studio/index.html',import.meta.url),'utf8');const source=await readFile(new URL('./matrix-draft.mjs',import.meta.url),'utf8');assert.ok(js.includes(source.replace('export function','function')));for(const id of ['matrixNodes','matrixInspect','matrixFrom','matrixTo','matrixKind','matrixAdd','matrixReset','matrixExport','matrixEdges','matrixStatus'])assert.ok(html.includes(`id="${id}"`));});
