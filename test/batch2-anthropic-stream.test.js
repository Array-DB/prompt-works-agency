import test from 'node:test';
import assert from 'node:assert/strict';
import { AnthropicProvider } from '../src/providers/anthropic.js';
const event=(event,json)=>({event,json});
function provider(events){
  const p=Object.create(AnthropicProvider.prototype);
  p.model='test'; p.client={async *stream(){yield* events;}}; return p;
}
async function collect(p){const out=[]; for await(const e of p.stream({messages:[]})) out.push(e); return out;}
test('Anthropic merges initial and final usage and waits for message_stop',async()=>{
  const p=provider([event('message_start',{message:{usage:{input_tokens:12,output_tokens:1}}}),event('content_block_delta',{delta:{type:'text_delta',text:'hello'}}),event('message_delta',{delta:{stop_reason:'end_turn'},usage:{output_tokens:5}}),event('message_stop',{})]);
  assert.deepEqual(await collect(p),[{type:'text',text:'hello'},{type:'done',reason:'end_turn',usage:{input_tokens:12,output_tokens:5}}]);
});
test('Anthropic rejects truncated and error streams',async()=>{
  await assert.rejects(collect(provider([event('message_delta',{delta:{stop_reason:'end_turn'}})])),/Incomplete/);
  await assert.rejects(collect(provider([event('error',{error:{message:'failure'}})])),/failure/);
});
