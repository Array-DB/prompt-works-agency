// One transcript entry with lightweight markdown colouring.
import React from 'react';
import { Box, Text } from 'ink';
import htm from 'htm';

const html = htm.bind(React.createElement);

// Inline styling: **bold**, `code`
function spans(s) {
  const out = [];
  let rest = s, key = 0;
  const re = /(\*\*([^*\n]+)\*\*|`([^`\n]+)`)/;
  let m;
  while ((m = rest.match(re))) {
    const before = rest.slice(0, m.index);
    if (before) out.push(html`<${Text} key=${key++}>${before}<//>`);
    if (m[2] != null) out.push(html`<${Text} key=${key++} bold>${m[2]}<//>`);
    else if (m[3] != null) out.push(html`<${Text} key=${key++} color="cyan">${m[3]}<//>`);
    rest = rest.slice(m.index + m[0].length);
  }
  if (rest) out.push(html`<${Text} key=${key++}>${rest}<//>`);
  return out;
}

function inlineLine(line) {
  const h = line.match(/^(\s*)(#{1,6})\s+(.*)$/);
  if (h) return html`<${Text}>${h[1]}<${Text} color="blueBright" bold>${h[2]} ${h[3]}<//><//>`;

  let m = line.match(/^(\s*)([-*+])\s+(.*)$/);
  if (m) return html`<${Text}>${m[1]}<${Text} color="blueBright">•<//> ${spans(m[3])}<//>`;

  m = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
  if (m) return html`<${Text}>${m[1]}<${Text} color="blueBright">${m[2]}.<//> ${spans(m[3])}<//>`;

  return html`<${Text}>${spans(line)}<//>`;
}

function renderProse(text) {
  if (!text) return [];
  const out = [];
  const lines = text.split('\n');
  let fence = null;
  lines.forEach((line, i) => {
    const m = line.match(/^(\s*)```(\w*)/);
    if (m) {
      if (fence == null) {
        fence = m[2] || 'code';
        out.push(html`<${Box} key=${i}><${Text} color="blueBright">╭─ <//><${Text} color="cyan">${fence}<//><${Text} color="blueBright"> ${'─'.repeat(40)}<//><//>`);
      } else {
        fence = null;
        out.push(html`<${Box} key=${i}><${Text} color="blueBright">╰${'─'.repeat(48)}<//><//>`);
      }
      return;
    }
    if (fence != null) {
      out.push(html`<${Box} key=${i}><${Text} color="blueBright">│ <//><${Text} color="cyan">${line}<//><//>`);
      return;
    }
    out.push(html`<${Box} key=${i}>${inlineLine(line)}<//>`);
  });
  return out;
}

export function Message({ entry }) {
  const { kind, text, meta = {} } = entry;

  if (kind === 'user') {
    return html`
      <${Box} paddingX=${1}>
        <${Text} color="blueBright">❯ You · <//>
        <${Text}>${text}<//>
      <//>
    `;
  }

  if (kind === 'assistant') {
    if (meta.dim) {
      return html`
        <${Box} paddingX=${1}>
          <${Text} color="cyan">◆ LEGACY · <//>
          <${Text} dimColor>${text}<//>
        <//>
      `;
    }
    return html`
      <${Box} flexDirection="column" paddingX=${1}>
        <${Box}><${Text} color="cyan">◆ Agent G0 · The Asset<//><//>
        <${Box} flexDirection="column" paddingLeft=${2}>${renderProse(text)}<//>
      <//>
    `;
  }

  if (kind === 'tool') {
    // Tool entries are normally grouped into a ToolTrail by App.js; this is a
    // visual fallback for the rare case one slips through ungrouped.
    if (entry.action === 'call') {
      return html`
        <${Box} paddingX=${1}>
          <${Text} color="cyanBright" bold>${entry.name === 'bash' ? '▷' : '▤'}<//>
          <${Text}>  <//>
          <${Text} bold>${entry.name || 'bash'}<//>
          <${Text} dimColor>  ·  <//>
          <${Text} color="cyan">${(entry.cmd || '').split('\n')[0].slice(0, 60)}<//>
        <//>
      `;
    }
    if (entry.action === 'result') {
      const first = (entry.preview || '').split('\n')[0];
      const status = entry.ok ? '✓' : '✗';
      const color  = entry.ok ? 'green' : 'red';
      return html`
        <${Box} paddingX=${1}>
          <${Text} color=${color}>${status}<//>
          ${first && html`<${Text} dimColor>  ${first.slice(0, 60)}<//>`}
        <//>
      `;
    }
  }

  if (kind === 'error') {
    return html`<${Box} paddingX=${1}><${Text} color="red">✖ ${text}<//><//>`;
  }

  return null;
}
