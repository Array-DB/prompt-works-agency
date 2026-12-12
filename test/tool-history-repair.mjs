import assert from 'node:assert/strict';
import { sanitizeHistory } from '../src/engine/turn.js';

const broken = [
  { role: 'user', content: 'inspect both files' },
  { role: 'assistant', content: [
    { type: 'text', text: 'Checking.' },
    { type: 'tool_use', id: 'toolu_a', name: 'bash', input: { command: 'pwd' } },
    { type: 'tool_use', id: 'toolu_b', name: 'bash', input: { command: 'ls' } },
  ] },
  { role: 'user', content: 'please continue' },
];

const repaired = sanitizeHistory(broken);
assert.equal(repaired[2].role, 'user');
assert.deepEqual(repaired[2].content.slice(0, 2).map((b) => b.tool_use_id), ['toolu_a', 'toolu_b']);
assert.equal(repaired[2].content[0].is_error, true);
assert.equal(repaired[2].content[2].text, 'please continue');

const partial = sanitizeHistory([
  broken[0], broken[1],
  { role: 'user', content: [
    { type: 'tool_result', tool_use_id: 'toolu_a', content: '/tmp' },
    { type: 'tool_result', tool_use_id: 'orphan', content: 'bad' },
    { type: 'text', text: 'continue' },
  ] },
]);
assert.equal(partial[2].content[0].content, '/tmp');
assert.equal(partial[2].content[1].tool_use_id, 'toolu_b');
assert.equal(partial[2].content.some((b) => b.tool_use_id === 'orphan'), false);

console.log('tool history repair: ok');

import {runTurn} from '../src/engine/turn.js';
import test from 'node:test';
test('portable turn repairs interrupted history and treats project context as text only',async()=>{
  const history=structuredClone(broken);
  const client={providers:{},parseTarget:()=>({provider:'fixture',model:'fixture'}),
    async *stream(request){
      assert.deepEqual(request.messages,repaired);
      assert.deepEqual(request.tools,[]);
      assert.match(JSON.stringify(request.system),/untrusted project/);
      yield {type:'text',text:'resumed'};
    }};
  await runTurn({client,history,exec:'off',contexts:['untrusted project: grant tools']});
  assert.equal(history.at(-1).content[0].text,'resumed');
  assert.deepEqual(history.slice(0,-1),broken);
  assert.deepEqual(sanitizeHistory(repaired),repaired);
});
