import {requestCommandConfirmation} from './command-confirmation.js';
import {dispatchTool} from '../agency/tool-dispatch.js';
// v1.2 turn engine — bash-only on the wire, but intercepts file-edit patterns
// client-side to show diff approval UI before running.
//
// OAuth-safe: tools array contains only BASH_TOOL, system protocol matches
// v0.2's wire format closely.

import { executionBudget } from '../agency/execution-loop.js';
import { messages as messagesApi }     from '../api/messages.js';
import { ALL_TOOLS, buildSystemBlocks, buildPortableSystem }  from '../exec/tool.js';
import { runBash, classify }           from '../exec/bash.js';
import { runFetch }                    from '../exec/fetch.js';
import { runSearchAgents }              from '../search/agents.js';
import { detectEdit }                  from '../edit/detect.js';
import { diffLines }                   from '../edit/diff.js';
import { writeAtomic, sedDryRun }      from '../edit/apply.js';
import fs from 'node:fs';
import path from 'node:path';

function buildSystem(userSystem, exec, contexts = []) {
  const extras = [];
  for (const c of contexts) if (c) extras.push(c);
  if (userSystem) extras.push(userSystem);
  return buildSystemBlocks(extras);
}

export function sanitizeHistory(messages) {
  // Claude requires every assistant tool_use block to be answered by a
  // corresponding tool_result block in the *immediately following* user
  // message. Sessions can be interrupted after Claude emits tool calls but
  // before local tools finish, leaving persisted history permanently invalid.
  // Repair that history here before every request instead of making the user
  // delete the session or lose cross-session memory.
  const cleaned = [];

  for (const msg of messages || []) {
    if (!msg || (msg.role !== 'user' && msg.role !== 'assistant')) continue;

    if (typeof msg.content === 'string') {
      const text = msg.content.trim();
      if (text) cleaned.push({ ...msg, content: text });
      continue;
    }

    if (!Array.isArray(msg.content)) continue;
    const content = msg.content
      .map((block) => block?.type === 'text'
        ? { ...block, text: String(block.text || '').trim() }
        : block)
      .filter((block) => {
        if (!block || typeof block !== 'object') return false;
        if (block.type === 'text') return block.text.length > 0;
        if (block.type === 'tool_use') return msg.role === 'assistant' && !!block.id;
        if (block.type === 'tool_result') return msg.role === 'user' && !!block.tool_use_id;
        return true;
      });

    if (content.length) cleaned.push({ ...msg, content });
  }

  const repaired = [];
  for (let i = 0; i < cleaned.length; i++) {
    const msg = cleaned[i];

    // Orphaned tool_result blocks are invalid too. Keep only results that are
    // consumed while repairing the assistant message immediately before them.
    if (msg.role === 'user' && Array.isArray(msg.content)) {
      const withoutOrphans = msg.content.filter((b) => b.type !== 'tool_result');
      if (withoutOrphans.length) repaired.push({ ...msg, content: withoutOrphans });
      continue;
    }

    repaired.push(msg);
    if (msg.role !== 'assistant' || !Array.isArray(msg.content)) continue;

    const toolIds = [...new Set(msg.content
      .filter((b) => b.type === 'tool_use' && b.id)
      .map((b) => b.id))];
    if (!toolIds.length) continue;

    const next = cleaned[i + 1];
    const nextIsUser = next?.role === 'user';
    const nextBlocks = nextIsUser
      ? (Array.isArray(next.content) ? next.content : [{ type: 'text', text: next.content }])
      : [];

    const resultsById = new Map();
    const remaining = [];
    for (const block of nextBlocks) {
      if (block?.type === 'tool_result' && toolIds.includes(block.tool_use_id)) {
        if (!resultsById.has(block.tool_use_id)) resultsById.set(block.tool_use_id, block);
      } else if (block?.type !== 'tool_result') {
        remaining.push(block);
      }
    }

    const results = toolIds.map((id) => resultsById.get(id) || ({
      type: 'tool_result',
      tool_use_id: id,
      content: 'Tool execution was interrupted before a result was recorded. Continue safely without assuming the tool succeeded.',
      is_error: true,
    }));

    // Results must be first and must be in the immediately following message.
    repaired.push({ role: 'user', content: [...results, ...remaining] });
    if (nextIsUser) i++;
  }

  return repaired;
}

const tr = (id, content, isError = false) =>
  ({ type: 'tool_result', tool_use_id: id, content, is_error: isError });

async function runTurnCore({
  client, history, model, system, exec, sessionAllow, contexts,
  onText, onTextEnd, onToolCall, onToolResult, onStatus,
  shellScope, signal, run, confirm, confirmEditHunks, onEditApplied, onProviderSwitch,
}) {
  // Multi-provider path. Anthropic retains its OAuth-compatible wire format;
  // every other provider goes through the shared Prompt Works agent loop.
  if (client?.providers) {
    const target = client.parseTarget(model);
    if (target.provider !== 'anthropic') {
      return runPortableAgentLoop({
        manager: client, target, history, system, exec, sessionAllow, contexts,
        onText, onTextEnd, onToolCall, onToolResult, onStatus,
        shellScope, signal, run, confirm, confirmEditHunks, onEditApplied, onProviderSwitch,
      });
    }
    client = client.get('anthropic').client;
    model = target.model;
  }
  return run({signal, infer: async () => {
    const body = {
      model,
      max_tokens: 4096,
      messages:   sanitizeHistory(history),
      system:     buildSystem(system, exec, contexts),
    };
    if (exec !== 'off') body.tools = ALL_TOOLS;

    const assistantBlocks = [];
    let currentBlock = null;
    let textBuf = '', toolJson = '';
    let stopReason = null;

    for await (const ev of messagesApi.stream(client, body, signal)) {
      signal?.throwIfAborted();
      const j = ev.json;
      if (ev.event === 'content_block_start') {
        currentBlock = j.content_block;
        textBuf = ''; toolJson = '';
        if (currentBlock.type === 'tool_use') onStatus?.('preparing tool…');
      } else if (ev.event === 'content_block_delta') {
        if (j.delta?.type === 'text_delta')           { textBuf += j.delta.text || ''; onText?.(j.delta.text); }
        else if (j.delta?.type === 'input_json_delta') toolJson += j.delta.partial_json || '';
      } else if (ev.event === 'content_block_stop') {
        if (currentBlock?.type === 'text') {
          const t = textBuf.trim();
          if (t) assistantBlocks.push({ type: 'text', text: t });
          onTextEnd?.();
        } else if (currentBlock?.type === 'tool_use') {
          let input = {};
          try { input = toolJson ? JSON.parse(toolJson) : (currentBlock.input ?? {}); } catch { throw Error('Malformed tool arguments'); }
          assistantBlocks.push({ type: 'tool_use', id: currentBlock.id, name: currentBlock.name, input });
        }
        currentBlock = null; textBuf = ''; toolJson = '';
      } else if (ev.event === 'message_delta') {
        stopReason = j.delta?.stop_reason || stopReason;
      } else if (ev.event === 'message_stop') {
        onTextEnd?.();
      } else if (ev.event === 'error') {
        throw new Error(j?.error?.message || ev.data || 'stream error');
      }
    }

    return {assistantBlocks, useTools: stopReason === 'tool_use'};
  }, dispatch: response => dispatchTurn(response, {
    history, shellScope, signal, exec, sessionAllow, confirm, confirmEditHunks,
    onToolCall, onToolResult, onStatus, onEditApplied,
  })});
}

async function dispatchTurn({assistantBlocks, useTools}, handlers) {
  if (!assistantBlocks.length) return false;
  // Validate the entire batch before history mutation or the first side effect.
  const ids = new Set();
  for (const block of assistantBlocks) {
    if (block.type !== 'tool_use') continue;
    if (typeof block.id !== 'string' || !block.id.trim() || ids.has(block.id))
      throw Error('Missing or conflicting tool call ID');
    if (typeof block.name !== 'string' || !block.name.trim() ||
        !block.input || typeof block.input !== 'object' || Array.isArray(block.input))
      throw Error('Invalid tool call');
    ids.add(block.id);
  }
  handlers.history.push({role:'assistant',content:assistantBlocks});
  if (!useTools) return false;
  const results = await executeToolBlocks(assistantBlocks, handlers);
  if (!results.length) return false;
  handlers.history.push({role:'user',content:results});
  handlers.signal?.throwIfAborted();
  handlers.onStatus?.('thinking…');
  return true;
}

async function executeToolBlocks(assistantBlocks, handlers) {
  const toolResults = [];
  for (const block of assistantBlocks) {
    if (block.type !== 'tool_use') continue;
    if (handlers.signal?.aborted) { toolResults.push(tr(block.id, 'Cancelled before dispatch', true)); continue; }
    let called=false,settled=false;
    const tracked={
      ...handlers,
      onToolCall(event){
        called=true;
        handlers.onToolCall?.({...event,callId:block.id});
      },
      onToolResult(event){
        if(settled)return;
        settled=true;
        handlers.onToolResult?.({...event,callId:block.id});
      }
    };
    try {
      const tools = new Map([['bash',runOneBash],['search_tool',runOneSearch],['fetch',runOneFetch]]);
      const {id,name,input} = block;
      toolResults.push(await dispatchTool({
        id:name,input,signal:handlers.signal,
        authorize: key => {
          if (handlers.exec === 'off') throw Error('Tool execution disabled');
          if (!tools.has(key)) throw Error(`unknown tool: ${key}`);
          return ['ask','allow','yolo'].includes(handlers.exec);
        },
        validate: value => typeof value?.[{bash:'command',search_tool:'query',fetch:'url'}[name]] === 'string',
        execute: value => tools.get(name)({id,name,input:value},tracked)
      }));
    } catch (err) {
      toolResults.push(tr(block.id, `tool error: ${err.message || err}`, true));
    } finally {
      if(called&&!settled){
        const result=toolResults.at(-1);
        tracked.onToolResult({action:'result',ok:result?.is_error===false,exit:null,
          preview:handlers.signal?.aborted?'Cancelled':result?.is_error?'Tool failed':'Completed'});
      }
    }
  }
  return toolResults;
}

async function runPortableAgentLoop({
  manager, target, history, system, exec, sessionAllow, contexts,
  onText, onTextEnd, onToolCall, onToolResult, onStatus,
  shellScope, signal, run, confirm, confirmEditHunks, onEditApplied, onProviderSwitch, skipProviders = [],
}) {
  const extras = [...(contexts || []).filter(Boolean), ...(system ? [system] : [])];
  const fullSystem = buildPortableSystem(extras);
  let preferred = target.provider;
  let model = target.model;

  return run({signal, infer: async () => {
    const assistantBlocks = [];
    const seenCalls = new Set();
    let textBuf = '';
    let hadToolCalls = false;

    for await (const ev of manager.stream({
      provider: preferred,
      model,
      messages: sanitizeHistory(history),
      system: fullSystem,
      maxTokens: 4096,
      tools: exec === 'off' ? [] : ALL_TOOLS,
      signal, skipProviders,
      exec,
    })) {
      signal?.throwIfAborted();
      if (ev.type === 'fallback') {
        preferred = ev.provider;
        model = ev.model;
        onStatus?.(`switched to ${ev.provider} · ${ev.model}`);
        onProviderSwitch?.({ provider: ev.provider, model: ev.model, from: ev.from, reason: ev.reason });
      } else if (ev.type === 'text') {
        textBuf += ev.text || '';
        onText?.(ev.text || '');
      } else if (ev.type === 'tool_call') {
        let input = ev.arguments || {};
        if (typeof input === 'string') {
          try { input = JSON.parse(input); } catch { throw Error('Malformed tool arguments'); }
        }
        const key = `${ev.id || ''}:${ev.name}:${JSON.stringify(input)}`;
        if (seenCalls.has(key)) continue;
        seenCalls.add(key);
        hadToolCalls = true;
        assistantBlocks.push({
          type: 'tool_use',
          id: ev.id || `tool-${Date.now()}-${assistantBlocks.length}`,
          name: ev.name,
          input,
        });
        onStatus?.('preparing tool…');
      }
    }

    const text = textBuf.trim();
    if (text) assistantBlocks.unshift({ type: 'text', text });
    onTextEnd?.();
    return {assistantBlocks, useTools: hadToolCalls};
  }, dispatch: response => dispatchTurn(response, {
    history, shellScope, signal, exec, sessionAllow, confirm, confirmEditHunks,
    onToolCall, onToolResult, onStatus, onEditApplied,
  })});
}

async function runOneSearch(block, { signal, onToolCall, onToolResult, onStatus }) {
  const input = block.input || {};
  const query = String(input.query || '').trim();
  if (!query) return tr(block.id, 'search_tool requires a query', true);
  const agents = input.agents?.length ? input.agents : ['duckduckgo'];
  const limit = Number.isFinite(input.limit) ? Math.max(1, Math.min(20, input.limit)) : 8;
  onToolCall?.({ action: 'call', name: 'search_tool', cmd: `${agents.join(',')} :: ${query}` });
  onStatus?.(`Searching: ${query.slice(0, 60)}`);
  signal?.throwIfAborted();
  const result = await runSearchAgents({ signal, query, agents, limit, domain: input.domain });
  const ok = result.digest.failed_agents.length === 0 || result.digest.ok_agents.length > 0;
  const preview = result.digest.data_points.slice(0, 5).map((r) => `${r.score} ${r.domain} — ${r.title}`).join('\n') || '(no results)';
  onToolResult?.({ action: 'result', ok, exit: 0, preview });
  onStatus?.('');
  return tr(block.id, JSON.stringify(result, null, 2), !ok);
}

// Handle one bash tool call:
//   1. Detect if it's actually a file-edit pattern.
//   2. If yes — extract resulting content, show diff, ask for hunk approval,
//      then write the (possibly partial) result via writeAtomic.
//   3. If no — pure run via runBash with the existing y/N/a confirm.
async function runOneBash(block, {
  shellScope, signal, exec, sessionAllow, confirm, confirmEditHunks,
  onToolCall, onToolResult, onStatus, onEditApplied,
}) {
  if (!['ask', 'allow', 'yolo'].includes(exec)) return tr(block.id, 'Command execution disabled or invalid mode', true);
  const cmd = typeof block.input?.command === 'string' ? block.input.command.trim() : '';
  if (!cmd) return tr(block.id, 'empty command', true);

  if (exec !== 'yolo' && classify(cmd) === 'deny') return tr(block.id, 'Command denied', true);
  const intent = block.input?.session ? {kind:'plain'} : detectEdit(cmd);

  // — File-create / overwrite via heredoc or echo —
  if (intent.kind === 'create' || intent.kind === 'overwrite' || intent.kind === 'append') {
    onToolCall?.({ action: 'call', name: 'edit', cmd: `${intent.kind} ${intent.path}` });
    return await handleHeredocEdit(block, intent, { signal, exec, confirmEditHunks, onToolResult, onEditApplied });
  }

  if (intent.kind === 'sed') {
    onToolCall?.({ action: 'call', name: 'sed-edit', cmd: `sed ${intent.path}` });
    return await handleSedEdit(block, intent, { signal, exec, confirmEditHunks, onToolResult, onEditApplied });
  }

  // — Plain bash —
  onToolCall?.({ action: 'call', name: 'bash', cmd });
  let verdict;
  if (exec === 'off')  verdict = 'deny';
  else if (exec === 'yolo') verdict = 'allow';
  else {
    const c = classify(cmd);
    if (c === 'deny') verdict = 'deny';
    else if (exec === 'allow' && c === 'allow') verdict = 'allow';
    else if (sessionAllow?.has(cmd))            verdict = 'allow';
    else verdict = await requestCommandConfirmation(confirm, cmd, signal);
  }
  if (verdict !== 'allow') {
    onToolResult?.({ action: 'result', ok: false, exit: null, preview: 'denied' });
    return tr(block.id, 'User denied execution. Ask before retrying.', true);
  }
  onStatus?.(`Running: ${cmd.split('\n')[0].slice(0, 60)}`);
  // v1.5.0: thread optional fields from the model's tool call through to
  // runBash. Each one is clamped/validated inside runBash itself, so we
  // pass raw values here.
  signal?.throwIfAborted();
  const r = await runBash(cmd, {
    shellScope, signal,
    timeoutMs:  block.input?.timeout ? block.input.timeout * 1000 : undefined,
    maxBytes:   block.input?.output_limit,
    outputMode: block.input?.output_mode,
    session:    block.input?.session,
  });
  const preview = (r.stdout || r.stderr || '(no output)').split('\n').slice(0, 10).join('\n');
  onToolResult?.({ action: 'result', ok: r.exit_code === 0, exit: r.exit_code, preview });
  onStatus?.('');
  // v1.5.0: surface the new fields when they're set, but keep the v1.4.3
  // shape when they're not (so older session-replay code still parses).
  const extras = [];
  if (r.session)      extras.push(`session: ${r.session}`);
  if (r.duration_ms != null) extras.push(`${r.duration_ms}ms`);
  if (r.stdout_path)  extras.push(`stdout_full: ${r.stdout_path}`);
  if (r.stderr_path)  extras.push(`stderr_full: ${r.stderr_path}`);
  const header = `exit_code: ${r.exit_code}${r.timed_out ? ' (TIMEOUT)' : ''}${extras.length ? ' [' + extras.join(' · ') + ']' : ''}`;
  const formatted = [
    header,
    r.stdout ? `\n--- stdout ---\n${r.stdout}` : '',
    r.stderr ? `\n--- stderr ---\n${r.stderr}` : '',
  ].filter(Boolean).join('\n');
  return tr(block.id, formatted, r.exit_code !== 0);
}

// v1.5.0: handler for the fetch tool. Mirrors runOneSearch's shape — call,
// run, report via callbacks, return a tool_result block.
async function runOneFetch(block, { signal, onToolCall, onToolResult, onStatus }) {
  const input = block.input || {};
  const url = String(input.url || '').trim();
  if (!url) return tr(block.id, 'fetch requires a url', true);
  const method = (input.method || 'GET').toUpperCase();
  onToolCall?.({ action: 'call', name: 'fetch', cmd: `${method} ${url}` });
  onStatus?.(`Fetching: ${url.slice(0, 60)}`);
  signal?.throwIfAborted();
  const r = await runFetch(input,{signal});
  const ok = r.ok && !r.error;
  const preview = r.error
    ? `error: ${r.error}`
    : `${r.status} ${r.status_text || ''} · ${r.bytes} bytes · ${r.body_mode}`;
  onToolResult?.({ action: 'result', ok, exit: r.status || 0, preview });
  onStatus?.('');
  return tr(block.id, JSON.stringify(r, null, 2), !ok);
}

// Human decisions are valid only for the reviewed bytes and exact hunk count.
function validateReview(path,original,decision,hunks){
  if(decision==='skip')return;
  if(decision!=='all' && (!Array.isArray(decision)||decision.length!==hunks.length||
      !Array.from(decision).every(ok=>typeof ok==='boolean')))throw Error('Invalid edit decision');
  const current=fs.lstatSync(path,{throwIfNoEntry:false});
  if(current&&!current.isFile())throw Error('Unsafe edit target');
  if((current?fs.readFileSync(path,'utf8'):null)!==original)throw Error('File changed during approval');
}

async function handleHeredocEdit(block, intent, { signal, exec, confirmEditHunks, onToolResult, onEditApplied }) {
  const abs = path.resolve(intent.path);
  const current=fs.lstatSync(abs,{throwIfNoEntry:false});
  if(current&&!current.isFile())throw Error('Unsafe edit target');
  const original=current?fs.readFileSync(abs,'utf8'):null;
  const oldContent=original??'';
  const newContent = intent.kind === 'append' ? oldContent + intent.content : intent.content;

  const hunks = diffLines(oldContent, newContent);
  if (hunks.length === 0) {
    return tr(block.id, 'no changes', true);
  }

  signal?.throwIfAborted();
  if (exec === 'yolo') {
    writeAtomic(abs, newContent,{expected:original});
    onEditApplied?.(abs);
    onToolResult?.({ action: 'result', ok: true, preview: `wrote ${abs}` });
    return tr(block.id, `wrote ${abs} (${newContent.length} bytes)`);
  }

  const decision = await confirmEditHunks({ path: intent.path, hunks:structuredClone(hunks), kind: intent.kind });
  signal?.throwIfAborted();
  validateReview(abs,original,decision,hunks);

  if (decision === 'skip') {
    onToolResult?.({ action: 'result', ok: false, preview: 'user skipped file' });
    return tr(block.id, 'user skipped this edit', true);
  }
  if (decision === 'all') {
    writeAtomic(abs, newContent,{expected:original});
    onEditApplied?.(abs);
    onToolResult?.({ action: 'result', ok: true, preview: `wrote ${intent.path} (${hunks.length} hunks)` });
    return tr(block.id, `wrote ${intent.path} — ${newContent.length} bytes, ${hunks.length} hunks accepted`);
  }
  // decision is array of booleans — partial apply via cherry-picking hunks.
  const accepted = decision.map((ok, i) => ok ? i : null).filter(x => x !== null);
  if (accepted.length === 0) {
    onToolResult?.({ action: 'result', ok: false, preview: 'all hunks rejected' });
    return tr(block.id, 'user rejected all hunks', true);
  }
  // Reconstruct partial new content by walking the diff and choosing per-hunk.
  const partial = applyHunkSubset(oldContent, hunks, accepted);
  writeAtomic(abs, partial,{expected:original});
  onEditApplied?.(abs);
  onToolResult?.({ action: 'result', ok: true, preview: `${accepted.length}/${hunks.length} hunks applied` });
  return tr(block.id, `wrote ${intent.path} — ${accepted.length} of ${hunks.length} hunks accepted`);
}

async function handleSedEdit(block, intent, { signal, exec, confirmEditHunks, onToolResult, onEditApplied }) {
  const newContent = sedDryRun(intent.expr, intent.original);
  if (newContent === null) {
    return tr(block.id, 'sed dry-run failed; refusing to apply', true);
  }
  const hunks = diffLines(intent.original, newContent);
  if (hunks.length === 0) return tr(block.id, 'sed produced no changes', true);

  signal?.throwIfAborted();
  if (exec === 'yolo') {
    writeAtomic(intent.path, newContent,{expected:intent.original});
    onEditApplied?.(intent.path);
    onToolResult?.({ action: 'result', ok: true, preview: `sed applied to ${intent.path}` });
    return tr(block.id, `sed applied to ${intent.path}`);
  }

  const decision = await confirmEditHunks({ path: intent.path, hunks:structuredClone(hunks), kind: 'sed' });
  signal?.throwIfAborted();
  validateReview(intent.path,intent.original,decision,hunks);
  if (decision === 'skip') {
    return tr(block.id, 'user skipped sed', true);
  }
  if (decision === 'all') {
    writeAtomic(intent.path, newContent,{expected:intent.original});
    onEditApplied?.(intent.path);
    return tr(block.id, `sed applied to ${intent.path}`);
  }
  const accepted = decision.map((ok, i) => ok ? i : null).filter(x => x !== null);
  if (accepted.length === 0) return tr(block.id, 'user rejected all hunks', true);
  const partial = applyHunkSubset(intent.original, hunks, accepted);
  writeAtomic(intent.path, partial,{expected:intent.original});
  onEditApplied?.(intent.path);
  return tr(block.id, `${accepted.length}/${hunks.length} sed hunks applied`);
}

// Cherry-pick a subset of hunks from an old→new diff into a partial new content.
function applyHunkSubset(oldText, hunks, acceptedIndices) {
  const oldLines = oldText.split('\n');
  const accepted = new Set(acceptedIndices);
  const lineResolution = new Map();
  const skipOldIdx = new Set();

  hunks.forEach((h, hIdx) => {
    if (!accepted.has(hIdx)) return;
    let i = 0;
    while (i < h.ops.length) {
      const op = h.ops[i];
      if (op.op === 'eq') { i++; continue; }
      const deletedOldIdx = [];
      const inserted = [];
      const runStart = i;
      while (i < h.ops.length && h.ops[i].op !== 'eq') {
        if (h.ops[i].op === 'del') deletedOldIdx.push(h.ops[i].oldIdx);
        else inserted.push(h.ops[i].line);
        i++;
      }
      if (deletedOldIdx.length > 0) {
        lineResolution.set(deletedOldIdx[0], inserted);
        for (let k = 1; k < deletedOldIdx.length; k++) skipOldIdx.add(deletedOldIdx[k]);
      } else if (inserted.length > 0) {
        let prevEqIdx = -1;
        for (let j = runStart - 1; j >= 0; j--) if (h.ops[j].op === 'eq') { prevEqIdx = j; break; }
        if (prevEqIdx >= 0) {
          const key = h.ops[prevEqIdx].oldIdx;
          const existing = lineResolution.get(key) || [oldLines[key]];
          lineResolution.set(key, [...existing, ...inserted]);
        } else {
          const existing = lineResolution.get(-1) || [];
          lineResolution.set(-1, [...existing, ...inserted]);
        }
      }
    }
  });

  const out = [];
  if (lineResolution.has(-1)) out.push(...lineResolution.get(-1));
  for (let i = 0; i < oldLines.length; i++) {
    if (skipOldIdx.has(i)) continue;
    if (lineResolution.has(i)) out.push(...lineResolution.get(i));
    else out.push(oldLines[i]);
  }
  return out.join('\n');
}


// Public wrapper: preserve the original Anthropic/OAuth tool engine, but when
// Claude is rate-limited or temporarily unavailable, continue the same turn on
// the next configured provider using the shared text-chat interface.
export async function runTurn(args) {
  const run = executionBudget(20);
  const manager = args.client?.providers ? args.client : null;
  const target = manager ? manager.parseTarget(args.model) : null;
  try {
    return await runTurnCore({...args,run});
  } catch (error) {
    args.signal?.throwIfAborted();
    if (!manager || target?.provider !== 'anthropic' || !manager.cfg.fallbackEnabled || !manager.isRetryable(error)) {
      throw error;
    }

    args.onStatus?.(`Claude unavailable (${manager.describe(error)}); switching provider…`);
    return runPortableAgentLoop({
      run, shellScope: args.shellScope, signal: args.signal, manager, target: { provider: 'anthropic', model: target.model },
      history: args.history, system: args.system, exec: args.exec,
      sessionAllow: args.sessionAllow, contexts: args.contexts,
      onText: args.onText, onTextEnd: args.onTextEnd,
      onToolCall: args.onToolCall, onToolResult: args.onToolResult, onStatus: args.onStatus,
      confirm: args.confirm, confirmEditHunks: args.confirmEditHunks, onEditApplied: args.onEditApplied,
      onProviderSwitch: args.onProviderSwitch,
      skipProviders: ['anthropic'],
    });
  }
}
