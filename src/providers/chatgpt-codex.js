import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { findCodex, codexStatus, executionCodexEnv } from '../local/codex.js';
import { normalizeMessages, ProviderError } from './base.js';

function serializePrompt(messages, system) {
  const normalized = normalizeMessages(messages, system);
  return normalized.map((m) => `${String(m.role || 'user').toUpperCase()}:\n${m.content}`).join('\n\n');
}

export function parseBridgeReply(text, tools) {
  const unwrapped = text.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
  const reply = JSON.parse(unwrapped);
  if (!reply || typeof reply.answer !== 'string' || !Array.isArray(reply.tool_calls)) {
    throw new Error('Invalid response envelope');
  }
  const calls = reply.tool_calls.map(call => {
    const tool = tools.find(candidate => candidate.name === call?.name);
    if (!tool) throw new Error('Unknown tool');
    const input = typeof call.arguments === 'string' ? JSON.parse(call.arguments) : call.arguments;
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid arguments');
    for (const key of tool.input_schema?.required || []) {
      if (!Object.hasOwn(input, key)) throw new Error('Missing required argument');
      const type = tool.input_schema.properties?.[key]?.type;
      if (type === 'string' && (typeof input[key] !== 'string' || !input[key].trim())) {
        throw new Error('Invalid required string argument');
      }
    }
    return { name: call.name, arguments: input };
  });
  return { answer: reply.answer, calls };
}

export class ChatGPTCodexProvider {
  constructor(cfg = {}) {
    this.execution = cfg.execution === true;
    this.sandbox = cfg.sandbox || process.env.CHATGPT_CODEX_SANDBOX || 'read-only';
    this.id = 'chatgpt';
    this.name = 'ChatGPT (Codex OAuth)';
    this.model = cfg.model || 'default';
  }

  isConfigured() { return codexStatus({execution:this.execution}).loggedIn; }

  async status() {
    const status = codexStatus({execution:this.execution});
    return {
      configured: status.loggedIn,
      connected: status.loggedIn,
      label: !status.installed ? 'Codex Not Installed' : status.loggedIn ? 'Logged in with ChatGPT' : 'Login Required',
    };
  }

  async listModels() { return ['default']; }

  async complete(req) {
    let text = '';
    for await (const ev of this.stream(req)) if (ev.type === 'text') text += ev.text || '';
    return { text, model: req.model || this.model, usage: {}, raw: null };
  }

  async *stream({ signal, messages, model = this.model, system = '', tools = [], onActivity, exec, cwd = process.cwd() }) {
    const binary = findCodex();
    if (!binary) throw new ProviderError(this.id, 'Official Codex CLI is not installed. Run `prompt-works login --provider chatgpt --execution` for the execution profile.');
    if (!codexStatus({execution:this.execution}).loggedIn) throw new ProviderError(this.id, 'No ChatGPT login found. Run `prompt-works login --provider chatgpt --execution` for the execution profile.');

    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-works-codex-'));
    const output = path.join(dir, 'last-message.txt');
    const useBridge = tools.length > 0 && exec !== 'off' && exec !== 'yolo';
    const args = ['exec', '--ephemeral', '--sandbox', exec === 'yolo' ? this.sandbox : 'read-only', '--skip-git-repo-check', '--output-last-message', output];
    if (model && model !== 'default') args.push('--model', model);

    try {
      let bridgeNotice = 'You are being invoked by PromptWorks through the official Codex CLI. Return a normal final answer and respect the Codex sandbox.';
      if (useBridge) {
        const schemaPath = path.join(dir, 'bridge-schema.json');
        await fs.writeFile(schemaPath, JSON.stringify({
          type: 'object',
          additionalProperties: false,
          required: ['answer', 'tool_calls'],
          properties: {
            answer: { type: 'string' },
            tool_calls: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['name', 'arguments'],
                properties: {
                  name: { type: 'string', enum: tools.map(tool => tool.name) },
                  arguments: { type: 'string' },
                },
              },
            },
          },
        }));
        args.push('--output-schema', schemaPath);
        bridgeNotice = [
          'You are the planning component of PromptWorks. The inner Codex sandbox does not run PromptWorks tools.',
          'When an action is required, submit a tool request in your final structured response instead of running the command with native Codex tools.',
          'Set answer to an empty string and put requests in tool_calls. Encode each arguments object as a JSON string.',
          'PromptWorks will handle local command approvals and send back the actual tool results. The inner Codex permission settings do not describe the result of a PromptWorks command.',
          'Report an execution blocker only when supported by a PromptWorks tool result. If no action is needed, put the final response in answer and leave tool_calls empty.',
          `Available PromptWorks tools: ${JSON.stringify(tools)}`,
        ].join('\n');
      }
      if(onActivity) args.push('--json');
      args.push('-');

      const runCodex = async (notice) => {
        await fs.rm(output, { force: true });
        const prompt = serializePrompt(messages, `${notice}\n\n${system || ''}`);
        signal?.throwIfAborted();
        const child = spawn(binary, args, { signal, env:executionCodexEnv(), cwd, stdio: ['pipe', onActivity?'pipe':'ignore', 'pipe'] });
        let stderr = '';
        let pending='', activity=Promise.resolve();
        child.stdout?.setEncoding('utf8');
        child.stdout?.on('data', chunk=>{pending+=chunk; if(pending.length>1000000)pending=''; const lines=pending.split('\n');pending=lines.pop();for(const line of lines){try{const e=JSON.parse(line);const item=e.item;if(e.type==='item.completed' && item?.type==='agent_message' && typeof item.text==='string'){activity=activity.then(()=>onActivity(item.text.slice(0,4000)));activity.catch(()=>{});}}catch{}}});
        child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-16384); });
        child.stdin.on('error', () => { /* The child exit supplies the diagnostic. */ });
        child.stdin.end(prompt);
        const code = await new Promise((resolve, reject) => {
          child.on('error', reject);
          child.on('close', resolve);
        });
        await activity;
        if (code !== 0) throw new ProviderError(this.id, `Codex exited with code ${code}: ${stderr.trim() || 'unknown error'}`);
        return fs.readFile(output, 'utf8');
      };

      const text = await runCodex(bridgeNotice);
      let requestedTools = false;
      if (useBridge) {
        let reply;
        try {
          reply = parseBridgeReply(text, tools);
        } catch {
          const retry = await runCodex(`${bridgeNotice}\nThe previous reply could not be decoded. Return exactly one JSON object with answer (string) and tool_calls (array). Each call needs an available tool name and valid JSON arguments. Use ordinary JSON escaping for newlines in shell commands.`);
          try {
            reply = parseBridgeReply(retry, tools);
          } catch {
            throw new ProviderError(this.id, 'Codex returned an invalid PromptWorks tool response twice. No commands from those replies ran. Earlier tool results remain valid.');
          }
        }
        requestedTools = reply.calls.length > 0;
        for (const [i, call] of reply.calls.entries()) {
          yield { type: 'tool_call', id: `codex-${randomUUID()}-${i}`, ...call };
        }
        if (!reply.calls.length && reply.answer) yield { type: 'text', text: reply.answer };
      } else if (text) {
        yield { type: 'text', text };
      }
      yield { type: 'done', reason: requestedTools ? 'tool_use' : 'stop', usage: {} };
    } finally {
      await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

export { serializePrompt };
