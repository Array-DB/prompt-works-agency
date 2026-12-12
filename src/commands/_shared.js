// Small utilities shared across command handlers.
import fs from 'node:fs';
import pc from 'picocolors';

/** Read the user prompt from args, a file, or stdin. Returns '' if none. */
export async function readPromptInput({ words, file }) {
  const argText = Array.isArray(words) ? words.join(' ').trim() : '';
  if (argText) return argText;

  if (file) {
    if (file === '-') return await readStdin();
    return fs.readFileSync(file, 'utf8');
  }

  // If nothing was piped and stdin is a TTY, no prompt was given.
  if (process.stdin.isTTY) return '';
  return await readStdin();
}

function readStdin() {
  return new Promise((resolve, reject) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (d) => (buf += d));
    process.stdin.on('end', () => resolve(buf.trim()));
    process.stdin.on('error', reject);
  });
}

/** Render a very small plain-text table (no deps). */
export function table(rows, headers) {
  if (!rows.length) { console.log(pc.dim('(no rows)')); return; }
  const cols = headers || Object.keys(rows[0]);
  const widths = cols.map(c => Math.max(c.length, ...rows.map(r => String(r[c] ?? '').length)));
  const sep = '  ';
  const line = (cells, color = (s) => s) =>
    cells.map((c, i) => color(String(c ?? '').padEnd(widths[i]))).join(sep);
  console.log(line(cols, pc.bold));
  console.log(cols.map((_, i) => pc.dim('─'.repeat(widths[i]))).join(sep));
  for (const r of rows) console.log(line(cols.map(c => r[c])));
}

/** Crude MIME sniffer by extension (used by `files upload`). */
export function guessMime(path) {
  const ext = path.toLowerCase().split('.').pop();
  return ({
    txt:'text/plain', md:'text/markdown', json:'application/json', csv:'text/csv',
    pdf:'application/pdf', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg',
    gif:'image/gif', webp:'image/webp', svg:'image/svg+xml', html:'text/html',
    xml:'application/xml', yml:'text/yaml', yaml:'text/yaml',
    mp3:'audio/mpeg', wav:'audio/wav', mp4:'video/mp4',
    docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  })[ext] || 'application/octet-stream';
}
