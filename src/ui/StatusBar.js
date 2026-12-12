// StatusBar — one-line context strip rendered just above the input box.
//
// Always-visible session context: cwd, git branch, exec mode, model, persona.
// Adapts to terminal width: drops segments from the right when too narrow,
// keeping the most important info (cwd + branch) intact.
//
//   ~/Documents/prompt-works  [⌐ main] · exec: ask · claude-opus-4-7 · @hacker
//
// At narrow widths, less-essential segments fall off:
//   ~/Documents/prompt-works  [⌐ main] · ask · @hacker
//   ~/Documents/promp…  [⌐ main] · ask
//   …/prompt-works  main

import React from 'react';
import { Box, Text } from 'ink';
import htm from 'htm';
import fs from 'node:fs';
import path from 'node:path';
import { frameWidth } from './layout.js';
import { displayModelName } from './modelDisplay.js';

const html = htm.bind(React.createElement);

function termCols() {
  return process.stdout.columns || 80;
}

// Walk up from cwd looking for `.git/HEAD` and read the current branch.
// Returns the branch name, the short SHA for detached HEAD, or null.
function readGitBranch(cwd) {
  let dir = path.resolve(cwd);
  for (let i = 0; i < 32; i++) {
    const head = path.join(dir, '.git', 'HEAD');
    try {
      const s = fs.readFileSync(head, 'utf8').trim();
      const m = s.match(/^ref:\s+refs\/heads\/(.+)$/);
      if (m) return m[1];
      return s.slice(0, 7);
    } catch { /* keep walking */ }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

// Tilde-substitute a path, then progressively shorten it from the front
// (replacing leading segments with "…") until it fits in `max` cols.
//   ~/Documents/prompt-works/src/ui/Banner.js  →  …/src/ui/Banner.js
function shortenCwd(cwd, max) {
  const home = process.env.HOME || '';
  let p = home && cwd.startsWith(home) ? '~' + cwd.slice(home.length) : cwd;
  if (p.length <= max) return p;
  // Replace leading segments with … until it fits.
  const parts = p.split('/');
  while (parts.length > 1 && parts.join('/').length > max) {
    parts.shift();
  }
  const candidate = '…/' + parts.join('/');
  if (candidate.length <= max) return candidate;
  // Still too long even with everything trimmed? Hard truncate.
  return candidate.slice(0, Math.max(1, max - 1)) + '…';
}

export function StatusBar({ cwd, exec, model, persona }) {
  const cols = frameWidth();
  const branch = readGitBranch(cwd || process.cwd());

  // Build the right-hand segments first so we know how much room they need.
  // Each segment is `{ text, render }` — text is for measuring, render is the
  // coloured Ink fragment.
  const sep    = '  ·  ';
  const sepLen = [...sep].length;

  const execText = `exec: ${exec || 'ask'}`;
  const execColor = exec === 'yolo'  ? 'red'
                  : exec === 'allow' ? 'yellow'
                  : exec === 'off'   ? 'gray'
                  :                    'cyanBright';

  const displayModel = displayModelName(model);

  // Right-hand segments in order of expendability — last items drop first.
  const segs = [
    { len: execText.length,
      el:  html`<${Text} key="exec" color=${execColor}>${execText}<//>` },
    { len: displayModel.length,
      el:  html`<${Text} key="model" color="cyan">${displayModel}<//>` },
  ];
  if (persona && persona !== 'default') {
    segs.push({ len: 1 + persona.length,
      el: html`<${Text} key="pers" color="magenta">@${persona}<//>` });
  }

  // ── compute layout ──────────────────────────────────────────────────────
  // Budget: cols - 2 (for our paddingX of 1)
  const W = Math.max(1, cols - 2);
  // Branch segment is part of the "left side" — kept with cwd unless we run
  // out of room.
  const branchText = branch && branch.length + 20 < W ? `  [⌐ ${branch}]` : '';

  // Pick how many right-side segments to show, dropping from the end. Need
  // to leave room for cwd (at least ~12 chars) + branch + sep + segments.
  let kept = segs;
  let segsLen = (s) => s.length === 0 ? 0
    : sepLen * s.length + s.reduce((n, x) => n + x.len, 0);
  const minCwd = Math.min(10, Math.max(1, W - execText.length - sepLen));
  while (kept.length > 0 && segsLen(kept) + minCwd + branchText.length > W) {
    kept = kept.slice(0, kept.length - 1);
  }

  // Now compute remaining width for cwd.
  const cwdMax = Math.max(minCwd, W - branchText.length - segsLen(kept));
  const cwdText = shortenCwd(cwd || process.cwd(), cwdMax);

  return html`
    <${Box} paddingX=${1}>
      <${Text} bold color="cyanBright">${cwdText}<//>
      ${branchText && html`<${Text} key="br" color="cyan">${branchText}<//>`}
      ${kept.map((s, i) => html`
        <${Text} key=${'sep-' + i} dimColor>${sep}<//>
        ${s.el}
      `)}
    <//>
  `;
}
