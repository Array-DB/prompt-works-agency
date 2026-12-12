// Per-hunk diff approval renderer.
//
// Layout responds to terminal width:
//   wide   → "▶ edit  path   — N hunks, reviewing X/N" on one line
//   narrow → header stacks: title row, then path row (truncated), then meta
//
// The hunk box ─────── rule shrinks to fit; both ╭ and ╰ rows stay on one
// line regardless of width.

import React, { useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import htm from 'htm';

import { frameWidth } from './layout.js';
const html = htm.bind(React.createElement);

function termCols() {
  return process.stdout.columns || 80;
}

// Available width for the diff content area. Diff is rendered with paddingX=1
// around the whole component, so we lose 2 cols of edge margin.
function ruleWidth() {
  return Math.max(1, frameWidth() - 2);
}

// Truncate a path to fit, but keep the basename intact (it's the most useful
// part). e.g. "/home/array/Documents/very/long/path/foo.md" → "…/path/foo.md"
function truncPath(p, max) {
  if (!p || p.length <= max) return p || '';
  // Keep the last `max` chars but try to break on a / so it looks intentional.
  const tail = p.slice(p.length - max + 1);
  const slash = tail.indexOf('/');
  return '…' + (slash >= 0 ? tail.slice(slash) : tail);
}

function Hunk({ hunk, active, decision }) {
  const border = active ? 'blueBright' : 'gray';
  const W = ruleWidth();
  // Top/bottom rule width — leave room for "╭─ hunk " (8 chars) on top and
  // a bit of slack on the bottom so neither overflows.
  const topRule = '─'.repeat(Math.max(0, W - 9));
  return html`
    <${Box} flexDirection="column" marginY=${0}>
      <${Box}>
        <${Text} color=${border}>╭─ <//>
        <${Text} color=${border} bold>hunk<//>
        <${Text} color=${border}> ${topRule}<//>
      <//>
      ${hunk.ops.map((op, i) => {
        if (op.op === 'add') return html`<${Box} key=${i}><${Text} color=${border}>│ <//><${Text} color="green" wrap="truncate-end">+ ${op.line}<//><//>`;
        if (op.op === 'del') return html`<${Box} key=${i}><${Text} color=${border}>│ <//><${Text} color="red" wrap="truncate-end">- ${op.line}<//><//>`;
        return html`<${Box} key=${i}><${Text} color=${border}>│ <//><${Text} dimColor wrap="truncate-end">  ${op.line}<//><//>`;
      })}
      <${Box}>
        <${Text} color=${border}>╰─ <//>
        ${decision === true  && html`<${Text} color="green">accepted<//>`}
        ${decision === false && html`<${Text} color="red">rejected<//>`}
        ${active && html`<${Text} color="yellow">${W < 40 ? '[y] [N] [a] [s]kip' : '[y]es · [N]o · [a]ll · [s]kip-file'}<//>`}
      <//>
    <//>
  `;
}

export function DiffView({ path, hunks, onDone }) {
  const [decisions, setDecisions] = useState(() => hunks.map(() => null));
  const [idx, setIdx] = useState(0);
  // Ignore key events for the first 250ms so any buffered Enter from the
  // previous prompt-submit doesn't auto-decide the first hunk.
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setArmed(true), 250);
    return () => clearTimeout(t);
  }, []);

  useInput((ch, key) => {
    if (!armed) return;
    const lower = (ch || '').toLowerCase();
    if (lower === 'y') {
      const next = [...decisions]; next[idx] = true; setDecisions(next);
      advance(next);
    } else if (lower === 'n' || key.escape) {
      const next = [...decisions]; next[idx] = false; setDecisions(next);
      advance(next);
    } else if (key.return) {
      // Enter = same as 'N' (default deny — safer)
      const next = [...decisions]; next[idx] = false; setDecisions(next);
      advance(next);
    } else if (lower === 'a') {
      onDone('all');
    } else if (lower === 's') {
      onDone('skip');
    }
  });

  function advance(current) {
    if (idx + 1 >= hunks.length) onDone(current);
    else setIdx(idx + 1);
  }

  // Header layout: try to fit title + path + meta on one row; if too wide,
  // stack into separate rows so the path doesn't break mid-word.
  const meta = `— ${hunks.length} hunk${hunks.length === 1 ? '' : 's'}, reviewing ${idx + 1}/${hunks.length}`;
  const cols = frameWidth() - 2;
  const headerOneLineLen = 2 + 4 + 2 + (path?.length || 0) + 2 + meta.length;  // ▶ edit  path  meta
  const compact = headerOneLineLen > cols - 2;

  const headerCompact = html`
    <${Box} flexDirection="column">
      <${Box}>
        <${Text} color="blueBright">▶ <//>
        <${Text} bold>edit<//>
        ${!armed && html`<${Text} dimColor>  (ready in a moment…)<//>`}
      <//>
      <${Box}>
        <${Text} color="cyan" wrap="truncate-start">${truncPath(path || '', cols - 4)}<//>
      <//>
      <${Box}>
        <${Text} dimColor>${meta}<//>
      <//>
    <//>
  `;

  const headerWide = html`
    <${Box}>
      <${Text} color="blueBright">▶ <//>
      <${Text} bold>edit<//>
      <${Text}>  <//>
      <${Text} color="cyan" wrap="truncate-start">${path}<//>
      <${Text} dimColor>  ${meta}<//>
      ${!armed && html`<${Text} dimColor>  (ready in a moment…)<//>`}
    <//>
  `;

  return html`
    <${Box} flexDirection="column" paddingX=${1}>
      ${compact ? headerCompact : headerWide}
      ${hunks.map((h, i) => html`
        <${Hunk} key=${i} hunk=${h} active=${i === idx} decision=${decisions[i]} />
      `)}
    <//>
  `;
}
