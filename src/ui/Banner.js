// Banner — v1.4.3 (responsive, mascot-free).
//
// Three layouts based on terminal width:
//
//   ≥ 60 cols  → "wide"     full ANSI Shadow PROMPT wordmark (53 cols)
//   30-59 cols → "compact"  small block-letter PROMPT (≤ 27 cols)
//   < 30 cols  → "tiny"     just "PROMPT WORKS  v1.4.3" text
//
// No mascot — the pixel art renders unreliably across terminals/fonts. We
// keep the frame, the wordmark, the tagline, status bullets, and cwd row.

import React, { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import htm from 'htm';
import fs from 'node:fs';
import path from 'node:path';
import { displayModelName } from './modelDisplay.js';

const html = htm.bind(React.createElement);

// ── Blink animation ───────────────────────────────────────────────────────
// Boot-up "system online" effect: the wordmark fades in/out 3 times over
// ~1.5s when the banner first appears. After the cycle finishes it settles
// on the normal full-brightness state.
//
// We use a key prop on the Banner so React re-mounts (and replays the
// animation) on /clear or Ctrl+L; on initial mount it plays automatically.
//
//   step 0 → bright   (full cyanBright)
//   step 1 → mid      (cyan, no bright)
//   step 2 → dim      (cyan, dimColor)
//   step 3 → mid
//   step 4 → bright
//   step 5 → mid
//   step 6 → dim
//   step 7 → mid
//   step 8 → bright   (final settled state)
const BLINK_FRAMES = 9;
const BLINK_MS     = 165;   // 9 * 165ms ≈ 1.5s total

function useBlink() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= BLINK_FRAMES - 1) return;
    const t = setTimeout(() => setStep(step + 1), BLINK_MS);
    return () => clearTimeout(t);
  }, [step]);

  // Pick {color, dim} based on current step. This is intentionally used only
  // for the top strokes of the PROMPT letters; the lower strokes stay darker
  // for the layered header look requested in v1.4.3 aesthetics pass.
  if (step % 4 === 0) return { color: 'cyanBright', dim: false };  // bright
  if (step % 4 === 2) return { color: 'cyan',       dim: true  };  // dim
  return                     { color: 'cyan',       dim: false };  // mid
}

function wordmarkPaintForRow(rowIndex, rowCount, blinkPaint) {
  const topRows = Math.max(1, Math.ceil(rowCount / 2));
  return rowIndex < topRows
    ? blinkPaint
    : { color: 'cyan', dim: true };
}

// ── PROMPT wordmark — 6 rows of ANSI Shadow ────────────────────────────────
const WORDMARK_LARGE = [
  '██████╗ ██████╗  ██████╗ ███╗   ███╗██████╗ ████████╗',
  '██╔══██╗██╔══██╗██╔═══██╗████╗ ████║██╔══██╗╚══██╔══╝',
  '██████╔╝██████╔╝██║   ██║██╔████╔██║██████╔╝   ██║   ',
  '██╔═══╝ ██╔══██╗██║   ██║██║╚██╔╝██║██╔═══╝    ██║   ',
  '██║     ██║  ██║╚██████╔╝██║ ╚═╝ ██║██║        ██║   ',
  '╚═╝     ╚═╝  ╚═╝ ╚═════╝ ╚═╝     ╚═╝╚═╝        ╚═╝   ',
];
const LARGE_WIDTH = Math.max(...WORDMARK_LARGE.map((r) => r.length));    // 53

// Compact wordmark — a chunky 3-row block-letter PROMPT in 27 cols.
// Single-cell-wide characters; no fancy glyphs that vary across fonts.
const WORDMARK_COMPACT = [
  '██▀▀█ ██▀▀█  █▀█  █▄ ▄█ ██▀▀█ ██████',
  '██▄▄█ ██▄▄█ █   █ █ █ █ ██▄▄█   ██  ',
  '██    ██  █  █▄█  █   █ ██      ██  ',
];
const COMPACT_WIDTH = Math.max(...WORDMARK_COMPACT.map((r) => r.length));

const WORKS = '·  W  ·  O  ·  R  ·  K  ·  S  ·';

const TAGLINE =
  'Prompt-works can write, test and debug code right from your terminal. ' +
  'Describe a task to get started, or enter ? for help. ' +
  'AI can make mistakes — review before applying.';

// ── helpers ────────────────────────────────────────────────────────────────
import { frameWidth, bannerLayout } from './layout.js';
export { frameWidth } from './layout.js';

// Walk up directories from `cwd` looking for a `.git` folder; return the
// current branch name, the short SHA for a detached HEAD, or null.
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

// Wrap arbitrary text into lines no wider than `width`, breaking on spaces.
function wrap(text, width) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) { cur = w; continue; }
    if (cur.length + 1 + w.length > width) { lines.push(cur); cur = w; }
    else cur += ' ' + w;
  }
  if (cur) lines.push(cur);
  return lines;
}

// ── component ──────────────────────────────────────────────────────────────
export function Banner({ version, model, cwd, auth, providerStatus, exec, contexts = 0, user }) {
  const W = frameWidth();
  const layout = bannerLayout(W, COMPACT_WIDTH);
  const home    = process.env.HOME || '';
  const niceCwd = (cwd || process.cwd()).replace(home, '~');
  const branch  = readGitBranch(cwd || process.cwd());

  // Boot animation — fades the wordmark in/out 3 times when first mounted.
  // The parent (App.js) gives the Banner a key tied to session start so it
  // re-mounts (and replays this) on /clear and Ctrl+L.
  const wordmarkPaint = useBlink();

  // ── status bullets ──────────────────────────────────────────────────────
  // Five rows, each one fact, colons aligned:
  //   ●  Connected :  Anthropic API
  //   ●  Logged in :  max
  //   ●  Exec mode :  ask
  //   ●  Model     :  claude-opus-4-7
  //   ●  Context   :  PromptWorks.md       (omitted entirely when contexts=0)
  //
  // The v1.4.3 baseline crammed exec + model + context-file count into a
  // single row separated by middots — three different concerns made to
  // look like a list. Splitting them out lets the eye check each fact
  // independently. On a narrow terminal (W < 60) labels are shortened
  // from "Exec mode" → "Exec" so the colon column stays aligned with
  // the other rows; everything else is identical.
  const providerId = providerStatus?.id || String(model || '').split(':')[0] || 'anthropic';
  const isLocal = providerId === 'ollama';
  const providerConnected = isLocal ? !!providerStatus?.connected
    : (providerStatus ? !!providerStatus.connected : !!(auth?.oauth || auth?.hasApiKey));
  const authValue = isLocal
    ? 'not required'
    : providerId === 'anthropic' && auth?.oauth
      ? (user || auth.oauth.account?.email || auth.oauth.issued_mode || 'subscriber')
      : providerStatus?.connected
        ? (providerId === 'chatgpt' ? 'ChatGPT OAuth' : 'configured')
        : auth?.hasApiKey ? 'API key' : 'not signed in';
  const authValueColor = isLocal ? 'green' : providerConnected ? 'cyan' : 'red';
  const connectionLabel = isLocal
    ? (providerConnected ? 'Ollama local' : 'Ollama offline')
    : providerStatus?.name
      ? `${providerStatus.name}${providerConnected ? '' : ' · offline'}`
      : auth?.oauth ? 'Claude OAuth' : auth?.hasApiKey ? 'Anthropic API' : 'Not connected';

  const execValue = exec === 'yolo'  ? 'yolo ⚠'
                  : exec === 'allow' ? 'allow'
                  : exec === 'off'   ? 'off'
                  :                    'ask';
  const execValueColor = exec === 'yolo'  ? 'red'
                       : exec === 'allow' ? 'yellow'
                       : exec === 'off'   ? 'gray'
                       :                    'cyanBright';

  const narrow  = W < 60;
  const LABEL_W = W < 40 ? 5 : 10;
  const padLabel = (s) => s.padEnd(LABEL_W);
  // "Exec mode" is 9 chars and pushes everything right; "Exec" fits in
  // both layouts and keeps the colon column aligned with the others.
  const execLabel = narrow ? 'Exec' : 'Exec mode';

  const modelText    = displayModelName(model || 'claude-opus-4-7');
  const contextsText = contexts > 0 ? 'PromptWorks.md' : null;

  // A dim horizontal rule used to bracket the status block.
  const innerRule = '─'.repeat(Math.max(0, Math.min(W - 4, 60)));
  const dimRule = html`
    <${Box} paddingLeft=${1}>
      <${Text} dimColor>${innerRule}<//>
    <//>
  `;

  const statusBlock = html`
    <${Box} key="status" flexDirection="column" paddingTop=${1}>
      ${dimRule}
      <${Box} key="conn" paddingLeft=${1}>
        <${Text} key="dot" color=${providerConnected ? 'cyanBright' : 'red'}>●  <//>
        <${Text} key="lbl">${padLabel(W < 40 ? 'Link' : 'Connected')}<//>
        <${Text} key="sep" dimColor>:  <//>
        <${Text} key="api" wrap="wrap" color="cyan" bold>${W < 40 && providerId === 'chatgpt' ? (providerConnected ? 'ChatGPT (Codex)' : 'ChatGPT offline') : connectionLabel}<//>
      <//>
      <${Box} key="auth" paddingLeft=${1}>
        <${Text} key="dot" color=${isLocal ? 'green' : providerConnected ? 'cyanBright' : 'red'}>●  <//>
        <${Text} key="lbl">${padLabel(isLocal || W < 40 ? 'Auth' : 'Logged in')}<//>
        <${Text} key="sep" dimColor>:  <//>
        <${Text} key="who" wrap="wrap" color=${authValueColor} bold>${authValue}<//>
      <//>
      <${Box} key="exec" paddingLeft=${1}>
        <${Text} key="dot" color=${execValueColor}>●  <//>
        <${Text} key="lbl">${padLabel(execLabel)}<//>
        <${Text} key="sep" dimColor>:  <//>
        <${Text} key="val" color=${execValueColor}>${execValue}<//>
      <//>
      <${Box} key="model" paddingLeft=${1}>
        <${Text} key="dot" color="cyanBright">●  <//>
        <${Text} key="lbl">${padLabel('Model')}<//>
        <${Text} key="sep" dimColor>:  <//>
        <${Text} key="val" color="cyan">${modelText}<//>
      <//>
      ${contextsText
        ? html`
            <${Box} key="ctx" paddingLeft=${1}>
              <${Text} key="dot" dimColor>●  <//>
              <${Text} key="lbl">${padLabel(W < 40 ? 'Ctx' : 'Context')}<//>
              <${Text} key="sep" dimColor>:  <//>
              <${Text} key="val" dimColor>${contextsText}<//>
            <//>
          `
        : null}
      ${dimRule}
    <//>
  `;

  const cwdBlock = html`
    <${Box} key="cwd" paddingLeft=${1} paddingTop=${1} flexDirection=${W < 40 ? 'column' : 'row'}>
      <${Text} key="path" color="cyan" bold>▤  ${niceCwd}<//>
      ${branch
        ? html`<${Text} key="branch" color="magenta">  [⌐ ${branch}]<//>`
        : null}
    <//>
  `;

  const taglineLines = wrap(TAGLINE, Math.max(1, W - 2));
  const taglineBlock = html`
    <${Box} key="tagline" flexDirection="column" paddingLeft=${1} paddingTop=${1}>
      ${taglineLines.map((ln, i) => html`
        <${Box} key=${'tl-' + i}><${Text}>${ln}<//><//>
      `)}
    <//>
  `;

  // ── Frame top/bottom ────────────────────────────────────────────────────
  const horizontalRow = (key, left, right) => html`
    <${Box} key=${key}>
      <${Text} key="l" color="cyanBright">${left}<//>
      <${Text} key="m" dimColor>${'─'.repeat(Math.max(0, W - 2))}<//>
      <${Text} key="r" color="cyanBright">${right}<//>
    <//>
  `;

  // ── TINY LAYOUT ─────────────────────────────────────────────────────────
  if (layout === 'tiny') {
    return html`
      <${Box} flexDirection="column" width=${W}>
        ${horizontalRow('top', '┌', '┐')}
        <${Box} key="title" paddingLeft=${1}>
          <${Text} bold color=${wordmarkPaint.color} dimColor=${wordmarkPaint.dim}>PROMPT<//><${Text} bold color="cyan" dimColor> WORKS<//>
          <${Text} dimColor>  v${version}<//>
        <//>
        ${horizontalRow('bottom', '└', '┘')}
        ${taglineBlock}
        ${statusBlock}
        ${cwdBlock}
      <//>
    `;
  }

  // ── COMPACT LAYOUT — small block-letter PROMPT, centred ─────────────────
  if (layout === 'compact') {
    const innerW   = W - 2;
    const padLen   = Math.max(0, Math.floor((innerW - COMPACT_WIDTH) / 2));
    const cliText  = `CLI v${version}`;

    // Pick a WORKS variant that fits the inner frame width. The full version
    // ('·  W  ·  O  ·  R  ·  K  ·  S  ·' = 31 cols) plus '   CLI v1.4.3' is
    // 45 cols, which doesn't fit on terminals around 45-50 cols. Fall through
    // to progressively shorter versions until one fits.
    const worksFull   = WORKS;                               // ·  W  ·  O  ·  R  ·  K  ·  S  ·
    const worksMid    = '· W · O · R · K · S ·';              // 21 cols
    const worksShort  = 'WORKS';                              // 5  cols
    const candidates  = [worksFull, worksMid, worksShort];
    let worksText = worksShort;
    for (const c of candidates) {
      if ([...c].length + 3 + cliText.length <= innerW) { worksText = c; break; }
    }
    const worksLen = [...worksText].length + 3 + cliText.length;
    const wPadLen  = Math.max(0, Math.floor((innerW - worksLen) / 2));

    return html`
      <${Box} flexDirection="column" width=${W}>
        ${horizontalRow('top', '┌', '┐')}
        <${Box} key="welcome" paddingLeft=${1}>
          <${Text} dimColor>Welcome to<//>
        <//>
        ${WORDMARK_COMPACT.map((row, i) => {
          const paint = wordmarkPaintForRow(i, WORDMARK_COMPACT.length, wordmarkPaint);
          return html`
            <${Box} key=${'wmc-' + i}>
              <${Text}>${' '.repeat(padLen)}<//>
              <${Text} color=${paint.color} dimColor=${paint.dim}>${row}<//>
            <//>
          `;
        })}
        <${Box} key="works">
          <${Text}>${' '.repeat(wPadLen)}<//>
          <${Text} color="cyan" dimColor>${worksText}<//>
          <${Text}>   <//>
          <${Text} dimColor>${cliText}<//>
        <//>
        ${horizontalRow('bottom', '└', '┘')}
        ${taglineBlock}
        ${statusBlock}
        ${cwdBlock}
      <//>
    `;
  }

  // ── WIDE LAYOUT — full PROMPT wordmark ──────────────────────────────────
  return html`
    <${Box} flexDirection="column" width=${W}>
      ${horizontalRow('top', '┌', '┐')}
      <${Box} key="welcome" paddingLeft=${3}>
        <${Text} dimColor>Welcome to<//>
      <//>
      ${WORDMARK_LARGE.map((row, i) => {
        const paint = wordmarkPaintForRow(i, WORDMARK_LARGE.length, wordmarkPaint);
        return html`
          <${Box} key=${'wm-' + i} paddingLeft=${3}>
            <${Text} color=${paint.color} dimColor=${paint.dim}>${row}<//>
          <//>
        `;
      })}
      <${Box} key="works" paddingLeft=${3}>
        <${Text} color="cyan" dimColor>${WORKS}<//>
        <${Text}>   <//>
        <${Text} dimColor>CLI v${version}<//>
      <//>
      ${horizontalRow('bottom', '└', '┘')}
      ${taglineBlock}
      ${statusBlock}
      ${cwdBlock}
    <//>
  `;
}
