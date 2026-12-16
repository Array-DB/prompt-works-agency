import test from 'node:test';
import assert from 'node:assert/strict';
import { readLines } from '../src/providers/base.js';
import { OllamaProvider } from '../src/providers/ollama.js';

test('line reader cancels and unlocks on early exit', async () => {
  let cancelled = false;
  const stream = new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('hello\n'));},cancel(){cancelled=true;}});
  for await (const line of readLines(stream)) { assert.equal(line,'hello'); break; }
  assert.equal(cancelled,true); assert.equal(stream.locked,false);
});
test('line reader rejects oversized lines', async () => {
  const stream = new Response('x'.repeat(4*1024*1024+1)).body;
  await assert.rejects(async()=>{for await(const line of readLines(stream)){}}, /exceeds limit/);
  assert.equal(stream.locked,false);
});
test('Ollama rejects malformed and incomplete streams and preserves tool stop reason', async () => {
  const original=globalThis.fetch;
  const p=new OllamaProvider({});
  const collect=async()=>{const events=[];for await(const e of p.stream({messages:[]}))events.push(e);return events;};
  try {
    globalThis.fetch=async()=>new Response('bad\n');
    await assert.rejects(collect,/Malformed stream/);
    globalThis.fetch=async()=>new Response('{"done":false}\n');
    await assert.rejects(collect,/before completion/);
    globalThis.fetch=async()=>new Response('{"message":{"tool_calls":[{"function":{"name":"example","arguments":{}}}]},"done":false}\n{"done":true}\n');
    assert.equal((await collect()).at(-1).reason,'tool_use');
  } finally {globalThis.fetch=original;}
});
