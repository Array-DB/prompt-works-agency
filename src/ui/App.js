// Ink chat UI — v1.4.1.
//
// Two layout changes vs v1.4.0:
//
//   1. The chat log no longer grows forever. Only the *current turn* is
//      rendered in the dynamic area; when the user submits a new message,
//      the previous turn collapses (becomes invisible). Ctrl+R collapses
//      whatever is currently visible. Everything is still kept in
//      `state.log` for /history, /sessions and auto-compaction — only the
//      display is trimmed.
//
//   2. Consecutive tool entries are grouped and rendered through ToolTrail,
//      a compact, icon-based vertical timeline (▷ bash · cmd ✓ │ ▤ edit …).
//
// The Banner is rendered inline (NOT in <Static>) so the whole UI re-flows
// cleanly on terminal resize. Trade-off: the banner scrolls up with the
// conversation rather than staying pinned. Static + resize produces ugly
// stacked border fragments — we'd rather have a clean resize.

import { CleanBatch } from '../protocols/clean-batch.js';
import { execFile } from 'node:child_process';
import { getMaintainOrderPrompt, buildMaintainOrderTurn, getAgentCleanPrompt, buildAgentCleanTurn } from '../protocols/maintainOrder.js';
import React, { useMemo, useReducer, useRef, useState, useEffect } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { SmartInput } from './SmartInput.js';
import htm from 'htm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { Banner, frameWidth } from './Banner.js';
import { inputWidth, hotkeyText } from './layout.js';
import { Message }   from './Message.js';
import { DiffView }  from './DiffView.js';
import { ToolTrail } from './ToolTrail.js';
import { ThinkingIndicator } from './ThinkingIndicator.js';
import { StatusBar } from './StatusBar.js';
import { HelpPanel } from './HelpPanel.js';

import { runTurn }            from '../engine/turn.js';
import { loadPromptWorksMd, contextsFromPromptWorksMd,
         saveSession, loadSession, listSessions,
         makeSessionId, compactHistory,
         estimateTokens, shouldAutoCompact } from '../engine/context.js';
import {closeScope} from '../exec/pwsh.js';
import { popUndo }             from '../edit/apply.js';
import { saveConfig }          from '../config.js';
import { loadHistory, appendHistory, historyFile } from '../history/store.js';
import { loadAll, setPersona, addPreference, removePreference,
         addFact, removeFact, findProjectRoot } from '../engine/memory.js';
import { listPersonas, getPersona, buildMemoryContext, DEFAULT_PERSONA } from '../engine/persona.js';
import { observeToolEvent }   from '../engine/learn.js';
import { buildNetworkContext } from '../engine/network.js';
import { stampSessionIfNew, buildJournalContext } from '../engine/journalWatch.js';
import { codexStatus, loginCodex } from '../local/codex.js';
import { runLogin } from '../commands/login.js';
import { loadOAuth } from '../auth/store.js';

const html = htm.bind(React.createElement);

const __dir = dirname(fileURLToPath(import.meta.url));
const VERSION = JSON.parse(readFileSync(join(__dir, '..', '..', 'package.json'), 'utf8')).version;

const initial = {
  log: [],                 // full archive of every entry this session
  visibleStart: 0,         // first index of `log` that is rendered to screen
  streaming: null,
  pending: null,           // { kind: 'cmd'|'path'|'edit', ... }
  busy: false, execMode: 'ask', model: 'claude-opus-4-7', status: '',
  startedAt: Date.now(), turns: 0, cmdsRun: 0, filesEdited: 0,
};

function reducer(s, a) {
  switch (a.type) {
    case 'PUSH': {
      // Pushing a `user` entry starts a fresh turn — collapse everything that
      // came before by snapping `visibleStart` to the new entry's index.
      const entry = { id: crypto.randomUUID(), ...a.entry };
      const newLog = [...s.log, entry];
      if (entry.kind === 'user') {
        return { ...s, log: newLog, visibleStart: s.log.length };
      }
      // Pushing a useless tool result (no preview, no changes) — drop it.
      if (entry.kind === 'tool' && entry.action === 'result'
          && !entry.preview && entry.ok === false && entry.exit == null) {
        return s;
      }
      return { ...s, log: newLog };
    }
    case 'STREAM':    return { ...s, streaming: (s.streaming || '') + a.chunk };
    case 'FLUSH':     return s.streaming == null ? s
      : { ...s, streaming: null,
          log: [...s.log, { id: crypto.randomUUID(), kind: 'assistant', text: s.streaming }] };
    case 'ASK':       return { ...s, pending: a.pending, busy: false };
    case 'CLEAR_ASK': return { ...s, pending: null, busy: true };
    case 'BUSY':      return { ...s, busy: a.busy, status: a.status ?? s.status };
    case 'STATUS':    return { ...s, status: a.status };
    case 'SET_MODEL': return { ...s, model: a.model };
    case 'SET_EXEC':  return { ...s, execMode: a.mode };
    case 'BUMP_TURN': return { ...s, turns: s.turns + 1 };
    case 'BUMP_CMD':  return { ...s, cmdsRun: s.cmdsRun + 1 };
    case 'BUMP_EDIT': return { ...s, filesEdited: s.filesEdited + 1 };
    case 'COLLAPSE':  return { ...s, visibleStart: s.log.length };
    case 'RESET':     return { ...initial, execMode: s.execMode, model: s.model, startedAt: Date.now() };
    case 'REPLACE_LOG': return { ...s, log: a.log, visibleStart: a.log.length };
    default: return s;
  }
}

// Group consecutive `tool` entries from the visible slice into a single
// ToolTrail block; everything else passes through as a Message.
function groupForRender(entries) {
  const groups = [];
  let trail = null;
  for (const e of entries) {
    if (e.kind === 'tool') {
      if (!trail) { trail = { kind: 'trail', entries: [], id: e.id }; groups.push(trail); }
      trail.entries.push(e);
    } else {
      trail = null;
      groups.push(e);
    }
  }
  return groups;
}

export function App({ cfg, client, auth, exec = 'ask', initialSystem = '', resumeSession = null }) {
  const { exit } = useApp();
  const [state, dispatch] = useReducer(reducer, {
    ...initial, execMode: exec, model: cfg.model || initial.model,
  });
  const [input, setInput] = useState('');
  const [providerStatus, setProviderStatus] = useState(null);
  const activeTurn = useRef(null);
  const shellScope = useRef({});
  useEffect(()=>()=>closeScope(shellScope.current),[]);
  const history = useRef([]);
  const agentCleanReview = useRef(null);
  const userSystem = useRef(initialSystem);
  const sessionAllow = useRef(new Set());
  const sessionId = useRef(makeSessionId());
  const promptWorksMdFiles = useRef(loadPromptWorksMd(process.cwd()));
  const lastCompactedTurn = useRef(null);
  const lastToolCmd = useRef('');     // for the auto-fact-learner
  const [inputHistory, setInputHistory] = useState(() => loadHistory());
  // Memory state — re-loaded on demand and on /persona /remember /forget so
  // changes apply immediately to the next turn.
  const [memory, setMemory] = useState(() => loadAll(process.cwd()));
  const reloadMemory = () => setMemory(loadAll(process.cwd()));

  async function refreshProviderStatus(modelValue = state.model) {
    try {
      const target = client.parseTarget(modelValue);
      const provider = client.get(target.provider);
      const status = await provider.status();
      setProviderStatus({ id: target.provider, name: provider.name, model: target.model, ...status });
      return { id: target.provider, name: provider.name, model: target.model, ...status };
    } catch (error) {
      const target = client.parseTarget(modelValue);
      const value = { id: target.provider, name: target.provider, model: target.model, configured: false, connected: false, ready: false, label: error.message || 'Unavailable' };
      setProviderStatus(value);
      return value;
    }
  }

  useEffect(() => {
    refreshProviderStatus(state.model);
  }, [state.model]);

  // Build the system-prompt contexts for the current turn: PromptWorks.md files
  // first (project facts the user wrote down themselves), then the live
  // memory layer (persona + prefs + auto-learned facts), then the network
  // state (hosts seen in previous commands — so the model can reference
  // "the pi at array@192.168.1.29" without the user re-stating it), and
  // finally the recent journal (v1.5.3) — auto-stamped summaries of past
  // sessions so cross-session continuity actually reaches the model.
  function buildContexts() {
    const promptWorksMd = contextsFromPromptWorksMd(promptWorksMdFiles.current);
    const memCtx = buildMemoryContext({
      persona:     memory.global.persona === 'default' ? 'g0' : memory.global.persona,
      preferences: memory.global.preferences || [],
      facts:       memory.project.facts || [],
    });
    const netCtx     = buildNetworkContext();   // null when store is empty
    const journalCtx = buildJournalContext();   // null when journal is empty
    const out = [...promptWorksMd];
    if (memCtx)     out.push(memCtx);
    if (netCtx)     out.push(netCtx);
    if (journalCtx) out.push(journalCtx);
    return out;
  }

  // Resume an earlier session if requested.
  useEffect(() => {
    if (!resumeSession) return;
    const data = loadSession(resumeSession);
    if (!data) return;
    history.current = data.history || [];
    const entries = (data.log || []).map((e, i) => ({ ...e, id: `resumed-${i}` }));
    dispatch({ type: 'REPLACE_LOG', log: entries });   // also collapses (sets visibleStart = end)
    sessionId.current = resumeSession;
  }, []);

  // Auto-save session after each change.
  useEffect(() => {
    if (state.log.length === 0 && history.current.length === 0) return;
    saveSession(sessionId.current, {
      history: history.current,
      log: state.log,
      cwd: process.cwd(),
      model: state.model,
      savedAt: new Date().toISOString(),
    });
  }, [state.log, state.turns]);

  // Recompute responsive geometry on resize; Ink manages terminal output.
  const [, forceRerender] = useState(0);
  useEffect(() => {
    const onResize = () => {
      // Ink owns screen clearing and cursor positioning.
      forceRerender((n) => n + 1);
    };
    process.stdout.on('resize', onResize);
    return () => process.stdout.off('resize', onResize);
  }, []);

  const onSubmit = async (raw) => {
    const text = (raw || '').trim();
    if (!text || state.busy || state.pending) return;
    setInput('');

    if (text === '?' || text.startsWith('/')) { handleSlash(text === '?' ? '/help' : text); return; }

    agentCleanReview.current = null;
    await submitTurn(text);
  };

  const submitTurn = async (text, { display = text, protocol = false } = {}) => {
    if (activeTurn.current) return false;
    const controller = new AbortController();
    activeTurn.current = controller;
    appendHistory(display);
    setInputHistory((h) => h[h.length - 1] === display ? h : [...h, display]);

    dispatch({ type: 'PUSH', entry: { kind: 'user', text: display } });
    dispatch({ type: 'BUMP_TURN' });
    history.current.push({ role: 'user', content: text });

    try {
      dispatch({ type: 'BUSY', busy: true, status: 'checking provider…' });
      const target = client.parseTarget(state.model);
      if (target.provider === 'ollama') {
        const health = await refreshProviderStatus(state.model);
        if (!health.connected) {
          throw new Error('Ollama is offline. Run /connect ollama to install/start it and verify Qwen before chatting.');
        }
        if (health.ready === false) {
          throw new Error(`Ollama is running, but ${target.model} is not installed. Run /connect ollama to pull and activate it.`);
        }
      }
      dispatch({ type: 'STATUS', status: 'thinking…' });
      await runTurn({
        shellScope: shellScope.current,
        signal: controller.signal,
        client,
        history:  history.current,
        model:    state.model,
        system:   userSystem.current,
        exec:     protocol ? 'off' : state.execMode,
        sessionAllow: protocol ? new Set() : sessionAllow.current,
        contexts: buildContexts(),
        onText:       (chunk) => dispatch({ type: 'STREAM', chunk }),
        onTextEnd:    ()      => dispatch({ type: 'FLUSH' }),
        onToolCall:   (e)     => {
          // Remember the cmd so we can attribute the result to it (for the
          // auto-fact-learner). Interactive dispatch is sequential.
          lastToolCmd.current = e.cmd || '';
          dispatch({ type: 'PUSH', entry: { kind: 'tool', ...e } });
        },
        onToolResult: (e)     => {
          dispatch({ type: 'PUSH', entry: { kind: 'tool', ...e } });
          if (e.ok && e.exit !== null && e.exit !== undefined) dispatch({ type: 'BUMP_CMD' });
          // Auto-learn project facts from successful commands. New facts are
          // surfaced as a dim system message so the user knows what's in
          // their per-project memory.
          try {
            const learned = observeToolEvent({
              cmd:     lastToolCmd.current,
              ok:      e.ok,
              exit:    e.exit,
              preview: e.preview,
              cwd:     process.cwd(),
            });
            if (learned.length > 0) {
              reloadMemory();
              for (const f of learned) {
                dispatch({ type: 'PUSH', entry: {
                  kind: 'assistant',
                  text: `[learned] ${f.text}`,
                  meta: { dim: true },
                }});
              }
            }
          } catch { /* never let memory learning break a turn */ }
        },
        onStatus:     (s)     => dispatch({ type: 'STATUS', status: s }),
        onEditApplied: ()     => dispatch({ type: 'BUMP_EDIT' }),
        onProviderSwitch: ({ provider, model }) => {
          const next = `${provider}:${model}`;
          dispatch({ type: 'SET_MODEL', model: next });
          refreshProviderStatus(next);
        },
        confirm: (cmd) => new Promise((resolve) => {
          dispatch({ type: 'ASK', pending: { kind: 'cmd', cmd, resolve } });
        }),
        confirmPath: (op, reason) => new Promise((resolve) => {
          dispatch({ type: 'ASK', pending: { kind: 'path', op, reason, resolve } });
        }),
        confirmEditHunks: ({ path, hunks }) => new Promise((resolve) => {
          dispatch({ type: 'ASK', pending: { kind: 'edit', path, hunks, resolve } });
        }),
      });
      return true;
    } catch (err) {
      dispatch({ type: 'FLUSH' });
      dispatch({ type: 'PUSH', entry: { kind: 'error', text: err.message || String(err) } });
    } finally {
      activeTurn.current = null;
      dispatch({ type: 'BUSY', busy: false, status: '' });
      // Auto-compact if the wire history has grown beyond the threshold.
      if (shouldAutoCompact(history.current, lastCompactedTurn.current)) {
        const beforeTokens = estimateTokens(history.current);
        // v1.5.0: stamp journal before auto-compact happens. Otherwise
        // the pre-compact state lives only in the session JSON.
        try { stampSessionIfNew(sessionId.current, {
          history: history.current,
          log: state.log,
          cwd: process.cwd(),
        }); } catch {}
        const r = compactHistory(history.current, { keep: 10 });
        history.current = r.history;
        lastCompactedTurn.current = history.current.length;
        const afterTokens = estimateTokens(history.current);
        dispatch({ type: 'PUSH', entry: {
          kind: 'assistant',
          text: `[auto-compact] context was ~${beforeTokens.toLocaleString()} tokens → compacted ${r.droppedTurns} older turn${r.droppedTurns === 1 ? '' : 's'} into a summary, now ~${afterTokens.toLocaleString()} tokens.`,
          meta: { dim: true },
        }});
      }
    }
  };

  async function handleSlash(text) {
    const [cmd, ...rest] = text.slice(1).split(/\s+/);
    let arg = rest.join(' ');
    const say = (t) => dispatch({ type: 'PUSH', entry: { kind: 'assistant', text: t, meta: { dim: true } } });

    const previous=agentCleanReview.current;
    agentCleanReview.current=null;
    const reviewLocal=kind=>{
      try{
        const batch=new CleanBatch();
        const plan=batch.review();
        if(!plan.entries.length){say([...plan.areas,'No eligible loose files. No changes proposed.'].join('\n'));return;}
        agentCleanReview.current={kind,batch,plan};
        const command=kind==='agent-clean'?'/agent-clean apply':'/maintain Order apply';
        say(['Local batch '+plan.id+' • no changes yet',...plan.areas,
          ...plan.entries.map(e=>e.id+'. Move '+e.origin+' → '+e.target+' (SHA-256 '+e.stamp.split(':').at(-1)+')'),
          'Only loose, unlinked document, picture and video candidates are eligible (up to three per intake area). Check references and file purpose yourself before approval.',
          'Music, projects, paired assets, archives and duplicate disposal require manual review.',
          'Review within ten minutes. '+command+' asks for final confirmation.',
          'Rollback after a move: agency maintain-order rollback '+plan.id+' --confirm'].join('\n'));
      }catch(error){say(error.message);}
    };
    switch (cmd) {
      case 'agent-clean': case 'maintain': case 'maintain-order': {
        const kind=cmd==='agent-clean'?'agent-clean':'maintain-order';
        const clean=kind==='agent-clean';
        const action=clean?arg.toLowerCase():arg.toLowerCase().replace(/^order(?:\s+|$)/,'');
        if(action==='prompt'){say(clean?getAgentCleanPrompt():getMaintainOrderPrompt());break;}
        if(action==='advice'){
          const prompt=clean?buildAgentCleanTurn('review'):buildMaintainOrderTurn('review');
          await submitTurn(prompt+'\nAdvisory checklist only. Tools are disabled. Do not claim to have inspected real files.',{display:text,protocol:true});
          break;
        }
        if(action==='apply'){
          if(previous?.kind!==kind){say('Review the local batch for '+kind+' immediately before apply.');break;}
          if(state.execMode==='off'){say('Tool execution disabled. No files moved.');break;}
          const decision=await new Promise(resolve=>dispatch({type:'ASK',pending:{
            kind:'cleanup',resolve,op:previous.plan.entries.map(e=>e.origin+' → '+e.target).join('\n'),
            reason:'Confirm these exact moves only if you verified classification and references.'
          }}));
          try{
            if(decision!=='allow'){say('Batch denied. Nothing moved.');break;}
            const result=previous.batch.apply(previous.plan,{confirm:true,referencesChecked:true});
            say([result.moved+' moved. No disk space reclaimed.',
              ...result.outcomes.map(o=>o.id+' '+o.status+' '+o.origin+' → '+o.target+(o.reason?' ('+o.reason+')':'')),
              'Receipt: '+result.receipt].join('\n'));
          }catch(error){say(error.message);}
          finally{dispatch({type:'BUSY',busy:false,status:''});}
          break;
        }
        if(action==='review'||(!action&&clean)){reviewLocal(kind);break;}
        if(action){say('Use review, advice, apply or prompt.');break;}
        dispatch({type:'BUSY',busy:true,status:'running Maintain Order…'});
        const cli=fileURLToPath(new URL('../../bin/prompt-works.js',import.meta.url));
        execFile(process.execPath,[cli,'maintain-order','run'],(error,stdout,stderr)=>{
          dispatch({type:'BUSY',busy:false,status:''});
          if(error){say(stderr.trim()||error.message);return;}
          say(stdout.trim());
          reviewLocal(kind);
        });
        break;
      }
      case 'settings': {
        say(`LEGACY settings\nProvider: ${client.parseTarget(state.model).provider}\nExecution profile: ${client.get('chatgpt').execution ? 'promptworksdk' : 'personal'}\nFallback: ${cfg.fallbackEnabled ? 'enabled' : 'disabled'}\n/connect codex — browser login\n/model — model selection\n/status — session details`); break;
      }
      case 'journal': {
        const vault = process.env.PROMPT_WORKS_VAULT;
        if (!vault) { say('Set PROMPT_WORKS_VAULT to your Obsidian vault path before launch.'); break; }
        try { const {readJournal}=await import('../../ground-zerro/journal-intake.mjs'); const snapshot=await readJournal(vault); say(snapshot.original.slice(-3000)); } catch(e) { say(`Journal unavailable: ${e.message}`); } break;
      }
      case 'team': { say('Autonomous Journal scheduler is not connected. Use prompt-works agents list to inspect framework profiles.'); break; }
      case 'help': case '?': {
        const active = client.parseTarget(state.model);
        dispatch({ type: 'PUSH', entry: {
          kind: 'help',
          version: VERSION,
          activeProvider: active.provider,
          activeModel: active.model,
          fallbackEnabled: cfg.fallbackEnabled,
          fallbackOrder: (cfg.fallbackOrder || []).join(' → '),
        }});
        break;
      }
      case 'clear':
        // v1.5.0: stamp the journal before wiping in-memory state so the
        // session's activity isn't lost. The stamper dedups via the
        // state file, so repeat /clear without new activity is a no-op.
        try { stampSessionIfNew(sessionId.current, {
          history: history.current,
          log: state.log,
          cwd: process.cwd(),
        }); } catch {}
        closeScope(shellScope.current);
        shellScope.current={};
        sessionAllow.current.clear();
        history.current = [];
        dispatch({ type: 'RESET' });
        break;
      case 'collapse':
        dispatch({ type: 'COLLAPSE' });
        break;
      case 'persona': {
        if (!arg || arg === 'list') {
          const lines = listPersonas().map((p) => {
            const mark = (memory.global.persona || DEFAULT_PERSONA) === p.name ? '●' : '○';
            return `  ${mark} ${p.name.padEnd(10)} ${p.description}`;
          });
          say('Personas:\n' + lines.join('\n')
            + `\n\ncurrent: ${memory.global.persona || DEFAULT_PERSONA}`
            + '\nuse: /persona <name>');
          break;
        }
        const target = getPersona(arg);
        if (!target || target.name !== arg) { say(`unknown persona: ${arg}. try /persona list`); break; }
        setPersona(arg);
        reloadMemory();
        say(`persona → ${arg}`);
        break;
      }
      case 'remember': {
        if (!arg) { say('usage: /remember <fact you want me to keep across sessions>'); break; }
        const entry = addPreference(arg);
        reloadMemory();
        say(`saved [${entry.id}]: ${entry.text}`);
        break;
      }
      case 'forget': {
        if (!arg) { say('usage: /forget <id|all>  (see /memory for ids)'); break; }
        const n = removePreference(arg);
        reloadMemory();
        say(n === 0 ? 'no preferences matched.' : `forgot ${n} preference${n === 1 ? '' : 's'}.`);
        break;
      }
      case 'memory': {
        const m = memory;
        const persona = m.global.persona || DEFAULT_PERSONA;
        const prefs = m.global.preferences || [];
        const facts = m.project.facts || [];
        const root = m.projectRoot;
        const lines = [
          `Persona:        ${persona}`,
          '',
          `Preferences (${prefs.length}, global):`,
          ...(prefs.length === 0 ? ['  (none — use /remember <fact>)']
              : prefs.map((p) => `  [${p.id}] ${p.text}`)),
          '',
          root
            ? `Project facts (${facts.length}, ${root}):`
            : 'Project facts: (no git repo here — project memory disabled)',
          ...(root && facts.length === 0 ? ['  (none — facts auto-learn from successful tool calls, or use /facts add <text>)']
              : facts.map((f) => `  [${f.id}] ${f.text}  ${f.source === 'auto' ? '(auto)' : '(manual)'}`)),
        ];
        say(lines.join('\n'));
        break;
      }
      case 'facts': {
        const [sub, ...subRest] = arg.split(/\s+/);
        const subArg = subRest.join(' ');
        if (sub === 'add') {
          if (!subArg) { say('usage: /facts add <text>'); break; }
          if (!findProjectRoot(process.cwd())) { say('no git repo here — facts need a project root.'); break; }
          const entry = addFact(subArg, { source: 'manual', cwd: process.cwd() });
          if (!entry) { say('that fact is already saved (or no project root).'); break; }
          reloadMemory();
          say(`saved fact [${entry.id}]: ${entry.text}`);
        } else if (sub === 'forget') {
          if (!subArg) { say('usage: /facts forget <id|all>'); break; }
          const n = removeFact(subArg, { cwd: process.cwd() });
          reloadMemory();
          say(n === 0 ? 'no facts matched.' : `forgot ${n} fact${n === 1 ? '' : 's'}.`);
        } else {
          say('usage: /facts add <text>  |  /facts forget <id|all>  |  /memory to view');
        }
        break;
      }
      case 'system':
        userSystem.current = arg;
        say(arg ? 'system prompt set.' : 'system prompt cleared.');
        break;
      case 'models': {
        say('checking provider models…');
        const rows = await client.models();
        say(rows.map((r) => `${r.configured ? '✓' : '○'} ${r.name}
${r.models.map((m) => `    • ${r.id}:${m}`).join('\n') || '    (none discovered)'}`).join('\n\n'));
        break;
      }
      case 'connections': {
        say('checking connections…');
        const rows = await client.statuses();
        say(rows.map((r) => `${r.connected ? '✓' : r.configured ? '!' : '○'} ${r.name.padEnd(16)} ${r.label}`).join('\n'));
        break;
      }
      case 'connect': {
        if (!arg) { say(`active provider: ${client.parseTarget(state.model).provider}`); break; }
        // User-facing provider name is "claude"; internally the provider remains
        // "anthropic" so existing credentials/configuration stay compatible.
        if (arg.toLowerCase() === 'claude') arg = 'anthropic';
        try {
          if (arg === 'ollama') {
            const model = cfg.providers?.ollama?.model || 'qwen3:4b-instruct-2507-q4_K_M';
            say(`Preparing local Ollama · ${model} …`);
            const { ensureOllama } = await import('../local/ollama.js');
            await ensureOllama(model, { install: true, start: true, pull: true, mode: 'docker' });
            client.get('ollama').model = model;
            const target = `ollama:${model}`;
            const health = await refreshProviderStatus(target);
            if (!health.connected || health.ready === false) {
              throw new Error(health.label || 'Ollama health check failed after setup.');
            }
            client.setActive('ollama');
            dispatch({ type: 'SET_MODEL', model: target });
            saveConfig({ defaultProvider: 'ollama', providers: { ollama: { model } } });
            say(`✓ Ollama connected
✓ ${model} ready
✓ active provider → Ollama`);
            break;
          }

          if (arg === 'anthropic') {
            let oauth = loadOAuth();
            if (!oauth?.access_token) {
              say('Opening Claude browser login through Anthropic OAuth…');
              await runLogin({ opts: { provider: 'claude', mode: 'max', device: false } });
              oauth = loadOAuth();
            }
            if (!oauth?.access_token) {
              throw new Error('Claude browser login did not complete. Try /connect claude again, or run prompt-works login --provider claude.');
            }
            const provider = client.setActive('anthropic');
            const target = `anthropic:${provider.model}`;
            dispatch({ type: 'SET_MODEL', model: target });
            saveConfig({ defaultProvider: 'anthropic' });
            const health = await refreshProviderStatus(target);
            if (!health.connected) throw new Error(health.label || 'Claude OAuth login was not detected after authentication.');
            say(`✓ signed in with Claude
✓ Anthropic OAuth session ready
✓ active provider → Claude`);
            break;
          }

          if (arg === 'chatgpt' || arg === 'codex') {
            const execution = client.get('chatgpt').execution === true;
            let status = codexStatus({execution});
            if (!status.loggedIn) {
              say(status.installed
                ? 'Opening ChatGPT browser login through the official Codex CLI…'
                : 'Installing the official Codex CLI, then opening ChatGPT browser login…');
              status = await loginCodex({ device: false, execution });
            }
            if (!status.loggedIn) {
              throw new Error('ChatGPT browser login did not complete. Try /connect chatgpt again, or run prompt-works login --provider chatgpt.');
            }
            const provider = client.setActive('chatgpt');
            const target = `chatgpt:${provider.model}`;
            dispatch({ type: 'SET_MODEL', model: target });
            saveConfig({ defaultProvider: 'chatgpt' });
            const health = await refreshProviderStatus(target);
            if (!health.connected) throw new Error(health.label || 'ChatGPT login was not detected after authentication.');
            say(`✓ signed in with ChatGPT
✓ authentication managed by official Codex CLI
✓ active provider → ${provider.name}`);
            break;
          }

          const provider = client.setActive(arg);
          const target = `${arg}:${provider.model}`;
          dispatch({ type: 'SET_MODEL', model: target });
          saveConfig({ defaultProvider: arg });
          const health = await refreshProviderStatus(target);
          say(`active provider → ${provider.name}
model → ${provider.model}
status → ${health.label || (health.connected ? 'connected' : 'not connected')}`);
        } catch (e) { say(`connect failed: ${e.message}`); }
        break;
      }
      case 'model':
        if (arg) {
          const target = client.parseTarget(arg);
          const value = `${target.provider}:${target.model}`;
          dispatch({ type: 'SET_MODEL', model: value });
          try {
            saveConfig({ defaultProvider: target.provider, providers: { [target.provider]: { model: target.model } } });
            client.setActive(target.provider);
            client.get(target.provider).model = target.model;
            say(`switched to ${client.get(target.provider).name} / ${target.model}`);
          } catch {
            say(`model → ${value} (this session only)`);
          }
        } else say(`current model: ${state.model}`);
        break;
      case 'install-local': {
        const model = arg || cfg.providers?.ollama?.model || 'qwen3:4b-instruct-2507-q4_K_M';
        say(`installing/configuring Ollama and pulling ${model}…`);
        try {
          const { ensureOllama } = await import('../local/ollama.js');
          await ensureOllama(model, { install: true, start: true, pull: true, mode: 'docker' });
          client.get('ollama').model = model;
          client.setActive('ollama');
          const target = `ollama:${model}`;
          dispatch({ type: 'SET_MODEL', model: target });
          saveConfig({ defaultProvider: 'ollama', providers: { ollama: { model } } });
          await refreshProviderStatus(target);
          say(`✓ Ollama ready and selected · ${model}`);
        } catch (e) { say(`local install failed: ${e.message}`); }
        break;
      }
      case 'exec':
        if (!['off','ask','allow','yolo'].includes(arg)) { say('usage: /exec off|ask|allow|yolo'); break; }
        dispatch({ type: 'SET_EXEC', mode: arg });
        say(`exec mode → ${arg}`);
        break;
      case 'compact': {
        const before = history.current.length;
        // v1.5.0: stamp before compact so the pre-compact state lives on
        // in journal.md even after the wire history collapses.
        try { stampSessionIfNew(sessionId.current, {
          history: history.current,
          log: state.log,
          cwd: process.cwd(),
        }); } catch {}
        const r = compactHistory(history.current, { keep: 10 });
        history.current = r.history;
        say(`compacted ${r.droppedTurns} turn${r.droppedTurns === 1 ? '' : 's'} (was ${before}, now ${r.history.length}).`);
        break;
      }
      case 'undo': {
        const n = parseInt(arg, 10) || 1;
        let done = 0, last;
        for (let i = 0; i < n; i++) { const r = popUndo(); if (!r) break; done++; last = r; }
        say(done === 0 ? 'nothing to undo.' : `undid ${done} edit${done === 1 ? '' : 's'}${last ? ` (last: ${last.path})` : ''}.`);
        break;
      }
      case 'status': {
        const secs = Math.round((Date.now() - state.startedAt) / 1000);
        const mins = Math.floor(secs / 60), rsecs = secs % 60;
        const tokens = estimateTokens(history.current);
        const lines = [
          `session:    ${sessionId.current}`,
          `model:      ${state.model}`,
          `exec:       ${state.execMode}`,
          `elapsed:    ${mins}m ${rsecs}s`,
          `turns:      ${state.turns}`,
          `commands:   ${state.cmdsRun}`,
          `edits:      ${state.filesEdited}`,
          `context tokens (estimate): ~${tokens.toLocaleString()} (auto-compacts at ~50,000)`,
          `billing:    not measured by this command`,
          `Context:    ${promptWorksMdFiles.current.length > 0 ? 'PromptWorks.md' : 'none'}`,
          `cwd:        ${process.cwd()}`,
        ];
        say(lines.join('\n'));
        break;
      }
      case 'history': {
        const recent = inputHistory.slice(-20);
        if (!recent.length) { say('no history yet.'); break; }
        say(recent.map((h, i) => `${(inputHistory.length - recent.length + i + 1).toString().padStart(4)}  ${h}`).join('\n')
            + `\n\n(history file: ${historyFile()})`);
        break;
      }
      case 'sessions': {
        const s = listSessions(10);
        if (!s.length) { say('no saved sessions.'); break; }
        say(s.map(x => `${x.id}  ${x.turns} turns  ${x.model}  ${x.cwd}`).join('\n'));
        break;
      }
      case 'resume':
        if (!arg) { say('usage: /resume <id>  (see /sessions)'); break; }
        say(`restart with: prompt-works chat --resume ${arg}`);
        break;
      case 'exit': case 'quit':
        try { stampSessionIfNew(sessionId.current, {
          history: history.current,
          log: state.log,
          cwd: process.cwd(),
        }); } catch {}
        exit(); break;
      default:
        say(`unknown: /${cmd}`);
    }
  }

  // Confirmation key handling + Ctrl+R for manual collapse.
  useInput((ch, key) => {
    if (key.escape && activeTurn.current && !state.pending) {
      activeTurn.current.abort(new Error('Turn cancelled'));
      return;
    }
    if (key.ctrl && (ch || '').toLowerCase() === 'r' && !state.pending) {
      dispatch({ type: 'COLLAPSE' });
      return;
    }
    if (!state.pending) return;
    if (state.pending.kind === 'edit') return;    // DiffView handles its own keys
    const { resolve, cmd } = state.pending;
    const lower = (ch || '').toLowerCase();
    if (key.return || lower === 'n') { resolve('deny');  dispatch({ type: 'CLEAR_ASK' }); }
    else if (lower === 'y')          { resolve('allow'); dispatch({ type: 'CLEAR_ASK' }); }
    else if (lower === 'a' && cmd)   { sessionAllow.current.add(cmd); resolve('allow'); dispatch({ type: 'CLEAR_ASK' }); }
  });

  // Banner is committed once via <Static> so it stays in scrollback. The
  // chat log itself is dynamic so we can collapse old turns without leaving
  // a permanent stair-step in the terminal.
  const visible = useMemo(
    () => state.log.slice(state.visibleStart),
    [state.log, state.visibleStart]
  );
  const grouped = useMemo(() => groupForRender(visible), [visible]);

  const renderGroup = (g, i) => {
    if (g.kind === 'help') {
      return html`<${HelpPanel} key=${g.id} version=${g.version} activeProvider=${g.activeProvider} activeModel=${g.activeModel} fallbackEnabled=${g.fallbackEnabled} fallbackOrder=${g.fallbackOrder} />`;
    }
    if (g.kind === 'trail') {
      return html`<${ToolTrail} key=${'trail-' + g.id + '-' + i} entries=${g.entries} />`;
    }
    return html`<${Message} key=${g.id} entry=${g} />`;
  };

  const inputHint = frameWidth() < 48 ? 'Enter / for commands' : 'Enter @ to mention files or / for commands';

  // Banner — rendered inline (no <Static>) so the whole UI re-flows cleanly
  // when the terminal is resized. The trade-off: the banner scrolls up with
  // the conversation instead of staying pinned in scrollback. We accept that
  // because Static + resize produces ugly border fragments stacking up.
  // Tying the Banner's key to startedAt makes React re-mount it whenever the
  // session resets (RESET dispatches a new startedAt), which replays the
  // boot-blink animation on /clear and Ctrl+L. On initial mount it just
  // plays once like normal.
  const bannerEl = html`<${Banner} key=${'banner-' + state.startedAt}
    version=${VERSION}
    model=${state.model}
    cwd=${process.cwd()}
    auth=${auth}
    providerStatus=${providerStatus}
    exec=${state.execMode}
    contexts=${promptWorksMdFiles.current.length}
    user=${auth?.oauth?.account?.email || auth?.oauth?.account?.name || null}
  />`;

  return html`
    <${Box} flexDirection="column" marginLeft=${2} width=${frameWidth()} minHeight=${process.env.PROMPT_WORKS_LEGACY_WINDOW === '1' ? Math.max(1,(process.stdout.rows || 45)-2) : undefined}>
      ${bannerEl}

      <${Box} flexDirection="column" marginTop=${1} flexGrow=${1}>
        ${grouped.length === 0 && !state.streaming && html`<${Text}>Welcome to LEGACY. Boss, what’s the mission? Type /help or /settings.<//>`}
        ${grouped.map(renderGroup)}
        ${state.streaming != null && html`
          <${Message} entry=${{ kind: 'assistant', text: state.streaming, streaming: true }} />
        `}
      <//>

      <${Box} flexDirection="column" marginTop=${1} width=${frameWidth()}>
        ${!state.pending && html`
          <${Box} flexDirection="column">
            ${/* dim rule above status bar to delineate from chat above */ ''}
            <${Box}>
              <${Text} dimColor>${'─'.repeat(Math.max(0, frameWidth()))}<//>
            <//>
            <${StatusBar}
              cwd=${process.cwd()}
              exec=${state.execMode}
              model=${state.model}
              persona=${memory.global.persona === 'default' ? 'g0' : memory.global.persona}
            />
          <//>
        `}
        ${state.pending && state.pending.kind === 'edit' ? html`
          <${DiffView}
            path=${state.pending.path}
            hunks=${state.pending.hunks}
            onDone=${(result) => { state.pending.resolve(result); dispatch({ type: 'CLEAR_ASK' }); }} />
        ` : state.pending && ['path','cleanup'].includes(state.pending.kind) ? html`
          <${Box} paddingX=${1} flexDirection="column">
            <${Box}>
              <${Text} color="yellow">⚠ <//>
              <${Text} bold>${state.pending.kind==='cleanup'?'Confirm reviewed cleanup':'path outside project'}<//>
            <//>
            <${Box} paddingLeft=${2}><${Text}>${state.pending.op}  <${Text} dimColor>(${state.pending.reason})<//><//><//>
            <${Box} paddingLeft=${2}>
              <${Text} dimColor>allow? <//>
              <${Text} color="green">[y]<//><${Text} dimColor>es · <//>
              <${Text} color="red">[N]<//><${Text} dimColor>o<//>
            <//>
          <//>
        ` : state.pending && state.pending.kind === 'cmd' ? html`
          <${Box} paddingX=${1} flexDirection="column">
            <${Box}><${Text} color="cyanBright">▷ <//><${Text} bold>bash<//><//>
            <${Box} paddingLeft=${2}><${Text} color="cyan">${state.pending.cmd}<//><//>
            <${Box} paddingLeft=${2}>
              <${Text} dimColor>run? <//>
              <${Text} color="green">[y]<//><${Text} dimColor>es · <//>
              <${Text} color="red">[N]<//><${Text} dimColor>o · <//>
              <${Text} color="yellow">[a]<//><${Text} dimColor>lways-in-session<//>
            <//>
          <//>
        ` : html`
          <${Box} borderStyle="single" borderColor="cyanBright" paddingX=${1} width=${frameWidth()}>
            <${Text} color="cyanBright" bold>> <//>
            ${state.busy
              ? html`<${ThinkingIndicator} status=${state.status} />`
              : html`<${SmartInput}
                  value=${input}
                  onChange=${setInput}
                  onSubmit=${onSubmit}
                  placeholder=${inputHint}
                  history=${inputHistory}
                  width=${inputWidth(frameWidth())}
                />`}
          <//>
        `}

        <${Box} paddingLeft=${1}>
          <${Text} color="cyanBright" dimColor>${hotkeyText(frameWidth())}<//>
        <//>
      <//>
    <//>
  `;
}
