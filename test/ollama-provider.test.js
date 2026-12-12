import test from 'node:test';
import assert from 'node:assert/strict';
import { OllamaProvider } from '../src/providers/ollama.js';
import { BASH_TOOL } from '../src/exec/tool.js';

test('Ollama body exposes Prompt Works tools and converts tool history', () => {
  const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', model: 'qwen3:4b-instruct-2507-q4_K_M' });
  const body = p.buildBody({
    stream: false,
    tools: [BASH_TOOL],
    system: 'Prompt Works local system',
    messages: [
      { role: 'user', content: 'list files' },
      { role: 'assistant', content: [{ type: 'tool_use', id: 'call-1', name: 'bash', input: { command: 'ls' } }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call-1', content: 'README.md' }] },
    ],
  });

  assert.equal(body.model, 'qwen3:4b-instruct-2507-q4_K_M');
  assert.equal(body.tools[0].type, 'function');
  assert.equal(body.tools[0].function.name, 'bash');
  assert.equal(body.tools[0].function.parameters.required[0], 'command');
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[2].role, 'assistant');
  assert.equal(body.messages[2].tool_calls[0].function.name, 'bash');
  assert.deepEqual(body.messages[2].tool_calls[0].function.arguments, { command: 'ls' });
  assert.equal(body.messages[3].role, 'tool');
  assert.equal(body.messages[3].tool_call_id, 'call-1');
});

test('Ollama stream emits normalized tool_call events', async () => {
  const originalFetch = globalThis.fetch;
  const encoder = new TextEncoder();
  globalThis.fetch = async () => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(JSON.stringify({ message: { content: '', tool_calls: [{ function: { name: 'bash', arguments: { command: 'pwd' } } }] }, done: false }) + '\n'));
      controller.enqueue(encoder.encode(JSON.stringify({ message: { content: '' }, done: true, done_reason: 'stop' }) + '\n'));
      controller.close();
    },
  }), { status: 200, headers: { 'content-type': 'application/x-ndjson' } });

  try {
    const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', model: 'qwen3:4b-instruct-2507-q4_K_M' });
    const events = [];
    for await (const event of p.stream({ messages: [{ role: 'user', content: 'pwd' }], tools: [BASH_TOOL] })) events.push(event);
    const call = events.find((e) => e.type === 'tool_call');
    assert.equal(call.name, 'bash');
    assert.deepEqual(call.arguments, { command: 'pwd' });
    assert.ok(events.some((e) => e.type === 'done'));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Ollama status distinguishes running service from ready configured model', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    models: [{ name: 'qwen3:4b-instruct-2507-q4_K_M' }],
  }), { status: 200, headers: { 'content-type': 'application/json' } });

  try {
    const p = new OllamaProvider({ baseUrl: 'http://localhost:11434', model: 'qwen3:4b-instruct-2507-q4_K_M' });
    const status = await p.status();
    assert.equal(status.connected, true);
    assert.equal(status.ready, true);
    assert.equal(status.modelInstalled, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
