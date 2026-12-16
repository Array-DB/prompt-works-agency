import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ChatGPTCodexProvider, parseBridgeReply, serializePrompt } from '../src/providers/chatgpt-codex.js';
import { loginCodex } from '../src/local/codex.js';

function fakeCodex({ bridge = false, retry = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-fake-codex-'));
  const file = path.join(dir, 'codex');
  fs.writeFileSync(file, `#!/bin/sh
if [ "$1" = "--version" ]; then echo "codex-cli 0.154.0"; exit 0; fi
if [ "$1" = "login" ] && [ "$2" = "status" ]; then echo "Logged in using ChatGPT"; exit 0; fi
if [ "$1" = "login" ]; then echo "Opening browser for ChatGPT login"; exit 0; fi
if [ "$1" = "exec" ]; then
  out=""
  schema=""
  sandbox=""
  while [ $# -gt 0 ]; do
    if [ "$1" = "--output-last-message" ]; then shift; out="$1"; fi
    if [ "$1" = "--output-schema" ]; then shift; schema="$1"; fi
    if [ "$1" = "--sandbox" ]; then shift; sandbox="$1"; fi
    shift
  done
  prompt=$(cat)
  ${retry ? `case "$prompt" in
    *"previous reply could not be decoded"*) ;;
    *) printf "invalid response" > "$out"; exit 0 ;;
  esac` : ''}
  ${bridge ? `[ "$sandbox" = "read-only" ] && [ -s "$schema" ] || exit 2
  cat > "$out" <<'JSON'
{"answer":"","tool_calls":[{"name":"bash","arguments":"{\\"command\\":\\"pwd\\"}"}]}
JSON` : 'printf "hello from chatgpt" > "$out"'}
  exit 0
fi
exit 1
`, { mode: 0o755 });
  return { dir, file };
}

test('serializes conversation for Codex bridge', () => {
  const text = serializePrompt([{ role: 'user', content: 'hello' }], 'system rules');
  assert.match(text, /SYSTEM:\nsystem rules/);
  assert.match(text, /USER:\nhello/);
});

test('ChatGPT Codex provider streams official Codex final answer', async () => {
  const fake = fakeCodex();
  const old = process.env.CODEX_PATH;
  process.env.CODEX_PATH = fake.file;
  try {
    const provider = new ChatGPTCodexProvider({ sandbox: 'read-only' });
    assert.equal(provider.isConfigured(), true);
    let text = '';
    for await (const ev of provider.stream({ messages: [{ role: 'user', content: 'hi' }], system: '' })) {
      if (ev.type === 'text') text += ev.text;
    }
    assert.equal(text, 'hello from chatgpt');
  } finally {
    if (old === undefined) delete process.env.CODEX_PATH; else process.env.CODEX_PATH = old;
    fs.rmSync(fake.dir, { recursive: true, force: true });
  }
});


test('ChatGPT browser login uses the official Codex login flow', async () => {
  const fake = fakeCodex();
  const old = process.env.CODEX_PATH;
  process.env.CODEX_PATH = fake.file;
  try {
    const status = await loginCodex();
    assert.equal(status.installed, true);
    assert.equal(status.loggedIn, true);
  } finally {
    if (old === undefined) delete process.env.CODEX_PATH; else process.env.CODEX_PATH = old;
    fs.rmSync(fake.dir, { recursive: true, force: true });
  }
});

test('Codex retries malformed output and hands a structured call back to PromptWorks', async (t) => {
  const fake = fakeCodex({ bridge: true, retry: true });
  const old = process.env.CODEX_PATH;
  process.env.CODEX_PATH = fake.file;
  t.after(() => {
    if (old === undefined) delete process.env.CODEX_PATH; else process.env.CODEX_PATH = old;
    fs.rmSync(fake.dir, { recursive: true, force: true });
  });
  const provider = new ChatGPTCodexProvider({ sandbox: 'workspace-write' });
  const events = [];
  for await (const event of provider.stream({
    messages: [{ role: 'user', content: 'Check the working directory' }],
    exec: 'ask',
    tools: [{ name: 'bash' }],
  })) events.push(event);
  assert.equal(events[0].type, 'tool_call');
  assert.equal(events[0].name, 'bash');
  assert.deepEqual(events[0].arguments, { command: 'pwd' });
  assert.equal(events[1].type, 'done');
  assert.equal(events[1].reason, 'tool_use');
});

test('bridge accepts fenced JSON and object arguments, rejecting mixed invalid calls', () => {
  const tools = [{ name: 'bash', input_schema: { required: ['command'], properties: { command: { type: 'string' } } } }];
  const valid = { name: 'bash', arguments: { command: 'pwd' } };
  const envelope = { answer: '', tool_calls: [valid] };
  const fence = String.fromCharCode(96).repeat(3);
  assert.deepEqual(parseBridgeReply(fence + 'json\n' + JSON.stringify(envelope) + '\n' + fence, tools).calls, [valid]);
  assert.throws(() => parseBridgeReply(JSON.stringify({
    ...envelope, tool_calls: [valid, { name: 'bash', arguments: {} }],
  }), tools), /Missing required argument/);
});
