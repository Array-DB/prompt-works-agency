// ToolTrail — vertical timeline of tool calls drawn as little 3-row icon
// boxes connected by a single │ line.
//
//   ┌─┐
//   │>│  bash  ·  npm test                         ✓
//   └─┘  FAIL src/foo.test.js
//    │
//   ┌─┐
//   │✎│  edit  ·  create ~/Documents/hello.md      ⠋
//   └─┘
//
// Glyphs and colours per tool:
//   >  bash         (cyan)
//   ≡  view/read    (cyan)
//   ✎  edit/sed     (magenta)
//   ·  unknown      (gray)
//
// Status to the right of the label:
//   ✓ green   — success
//   ✖ red    — failure / denied (with exit code if available)
//   ⠋ cyan   — in flight, animated braille spinner
//
// The cmd text is truncated rather than wrapped so the icon column always
// stays exactly 3 rows tall; otherwise a wrapping label pushes the next
// step's icon down one row and breaks the timeline.

import React, { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import htm from 'htm';

const html = htm.bind(React.createElement);

// ── tool icon table ────────────────────────────────────────────────────────
const TOOL_ICON = {
  bash:       { glyph: '>', color: 'cyan',     label: 'bash' },
  view:       { glyph: '≡', color: 'cyan',     label: 'view' },
  read:       { glyph: '≡', color: 'cyan',     label: 'read' },
  edit:       { glyph: '✎', color: 'magenta',  label: 'edit' },
  'sed-edit': { glyph: '✎', color: 'magenta',  label: 'sed'  },
};
const DEFAULT_ICON = { glyph: '·', color: 'gray' };

function iconFor(name) {
  return TOOL_ICON[name] || { ...DEFAULT_ICON, label: name || 'tool' };
}

// ── pair calls with their following result ─────────────────────────────────
function pairEntries(entries) {
  const steps = [];
  let open = null;
  for (const e of entries) {
    if (e.action === 'call') {
      if (open) steps.push(open);
      open = { call: e, result: null };
    } else if (e.action === 'result') {
      if (open) { open.result = e; steps.push(open); open = null; }
      else      steps.push({ call: null, result: e });
    }
  }
  if (open) steps.push(open);
  return steps;
}

// One-line truncate. Stops at the first newline; clamps with ellipsis if too
// long for the available width.
function oneLine(s, max) {
  if (!s) return '';
  const first = String(s).split('\n')[0].replace(/[\p{Cc}\p{Cf}]/gu,' ');
  if (max == null) return first;
  return first.length > max ? first.slice(0, Math.max(1, max - 1)) + '…' : first;
}

// Available width for the label/preview column. The icon box is 3 cols wide
// plus 2 cols of padding-left, plus the trail's outer padding-left of 1 =
// 6 cols of fixed left chrome. Leave a small right margin to avoid letting
// long cmds run into the terminal edge.
function labelBudget() {
  const cols = Math.min(100, (process.stdout.columns || 80) - 2);
  return Math.max(10, cols - 6 - 2);
}

// ── animated braille spinner used for in-flight steps ──────────────────────
const SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
function Spinner({ color = 'cyanBright' }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % SPIN.length), 80);
    return () => clearInterval(id);
  }, []);
  return html`<${Text} color=${color}>${SPIN[i]}<//>`;
}

// ── one tool icon node + its label/preview to the right ────────────────────
function Step({ step }) {
  const name = step.call?.name || step.result?.name || 'tool';
  const cmd  = step.call?.cmd  || '';
  const ic   = iconFor(name);

  // The trailing space before status is fixed so the spinner/checkmark
  // doesn't end up flush against the cmd text.
  let status = null;
  if (!step.result) {
    status = html`<${Box}><${Text}>   <//><${Spinner} /></${Box}>`;
  } else if (step.result.ok) {
    status = html`<${Text} color="green">   ✓<//>`;
  } else {
    const exit = step.result.exit != null ? ' ' + step.result.exit : '';
    status = html`<${Text} color="red">   ✖${exit}<//>`;
  }

  // Reserve 5 cols of right margin for the status (e.g. "   ⠋", "   ✓",
  // "   ✖ 1") so it doesn't get truncated when the cmd is long.
  const cmdMax = Math.max(8, labelBudget() - [...iconFor(name).label].length - 5 - 5);
  const cmdShort = oneLine(cmd, cmdMax);
  const previewText = step.result?.preview ? oneLine(step.result.preview, labelBudget()) : '';

  return html`
    <${Box} flexDirection="row">
      ${/* Icon column — 3 rows, fixed width 3, never wraps */ ''}
      <${Box} flexDirection="column" flexShrink=${0}>
        <${Text} color=${ic.color}>┌─┐<//>
        <${Text} color=${ic.color}>│<${Text} bold>${ic.glyph}<//>│<//>
        <${Text} color=${ic.color}>└─┘<//>
      <//>
      ${/* Label column — 3 rows; middle row aligns with the icon's middle */ ''}
      <${Box} flexDirection="column" paddingLeft=${2} flexGrow=${1}>
        <${Text}> <//>
        <${Box}>
          <${Text} bold>${iconFor(name).label || name}<//>
          <${Text} dimColor>  ·  <//>
          <${Text} color="cyan" wrap="truncate">${cmdShort}<//>
          ${status}
        <//>
        ${previewText
          ? html`<${Text} dimColor wrap="truncate">${previewText}<//>`
          : html`<${Text}> <//>`}
      <//>
    <//>
  `;
}

// Connector between consecutive steps, aligned with the centre of the icon box.
function Connector({ color }) {
  return html`
    <${Box} paddingLeft=${1}>
      <${Text} color=${color} dimColor>│<//>
    <//>
  `;
}

export function ToolTrail({ entries }) {
  // Keep the underlying transcript intact, but bound mounted Ink components.
  const history=pairEntries(entries);
  const steps=history.slice(-12);
  const hidden=history.length-steps.length;
  if (steps.length === 0) return null;

  return html`
    <${Box} flexDirection="column" paddingLeft=${1} marginTop=${1}>
      ${hidden>0&&html`<${Text} dimColor>${hidden} earlier tool steps<//>`}
      ${steps.map((step, i) => html`
        <${Box} key=${i} flexDirection="column">
          ${i > 0 && html`<${Connector} color=${iconFor(step.call?.name || step.result?.name).color} />`}
          <${Step} step=${step} />
        <//>
      `)}
    <//>
  `;
}
