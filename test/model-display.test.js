import test from 'node:test';
import assert from 'node:assert/strict';
import { displayModelName } from '../src/ui/modelDisplay.js';

test('Qwen local model IDs get a clean UI label', () => {
  assert.equal(displayModelName('ollama:qwen3:4b-instruct-2507-q4_K_M'), 'qwen3:4b-instruct');
  assert.equal(displayModelName('qwen3:4b-instruct-2507-q4_K_M'), 'qwen3:4b-instruct');
  assert.equal(displayModelName('ollama:qwen3:4b-instruct'), 'qwen3:4b-instruct');
});

test('other model IDs remain readable without provider prefix', () => {
  assert.equal(displayModelName('anthropic:claude-sonnet-4'), 'anthropic: claude');
  assert.equal(displayModelName('chatgpt:default'), 'default');
});

test('Anthropic models use the premium Claude display label', () => {
  assert.equal(displayModelName('anthropic:claude-sonnet-4-5'), 'anthropic: claude');
});
