// Read-only, bounded Markdown intake. Content is data, never executable authority.
import { open, lstat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
const hash = text => createHash('sha256').update(text).digest('hex');
export const JOURNAL = 'Prompt Works Journals.md';
const LIMIT = 1024 * 1024;
export function parseJournal(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > LIMIT) throw Error('Journal size limit');
  // Level-two headings delimit projects; unstructured prose is one project.
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  let title = '', body = '', fence = null;
  const entries = [];
  function flush() {
    if (!body.trim()) return;
    const key = title.trim().normalize('NFC').toLowerCase();
    entries.push({ id: hash(key || 'untitled').slice(0,32), title: title || 'Untitled project', original: body, digest: hash(body), authorized: false });
    if (entries.length > 256) throw Error('Too many entries');
  }
  for (const line of lines) {
    const marker = line.trimEnd().match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    }
    const heading = !fence && line.match(/^##[ \t]+([^\r\n]+)\r?\n?$/);
    if (heading) { flush(); title = heading[1]; body = line; }
    else body += line;
  }
  flush();
  const seen = new Map();
  return entries.map(entry => {
    const prior = seen.get(entry.id);
    seen.set(entry.id, entry.digest);
    return { ...entry, status: prior === undefined ? 'candidate' : prior === entry.digest ? 'duplicate' : 'conflict' };
  });
}
export async function readJournal(vault) {
  const root = resolve(vault);
  if (!(await lstat(root)).isDirectory()) throw Error('Vault must be a directory');
  const file = await open(join(root, JOURNAL), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = await file.stat();
    if (!before.isFile() || before.size > LIMIT) throw Error('Invalid journal file');
    const bytes = Buffer.alloc(LIMIT + 1);
    let offset = 0;
    while (offset < bytes.length) { const {bytesRead} = await file.read(bytes, offset, bytes.length-offset, offset); if (!bytesRead) break; offset += bytesRead; }
    const after = await file.stat();
    if (offset > LIMIT || offset !== before.size || before.mtimeMs !== after.mtimeMs || before.size !== after.size) throw Error('Journal changed during read');
    const original = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes.subarray(0,offset));
    return { digest: hash(original), original, entries: parseJournal(original), authorized: false };
  } finally { await file.close(); }
}
export function monitorJournal(vault, {onChange, onError, intervalMs = 2000} = {}) {
  if (typeof onChange !== 'function' || typeof onError !== 'function' || !Number.isInteger(intervalMs) || intervalMs < 250 || intervalMs > 60000) throw Error('Invalid monitor options');
  let closed = false, timer, previous;
  async function poll() {
    try {
      const snapshot = await readJournal(vault);
      if (!closed && snapshot.digest !== previous?.digest) {
        const old = new Map(previous?.entries.filter(e=>e.status==='candidate').map(e=>[e.id,e.digest]));
        const entries = snapshot.entries.map(e=>({...e,status:e.status !== 'candidate' ? e.status : !old.has(e.id) ? 'new' : old.get(e.id) === e.digest ? 'unchanged' : 'modified'}));
        await onChange({...snapshot,entries});
        previous = snapshot;
      }
    } catch (error) { if (!closed) await onError(error); }
    finally { if (!closed) timer = setTimeout(()=>void poll().catch(()=>close()), intervalMs); }
  }
  function close() { closed = true; clearTimeout(timer); }
  void poll().catch(()=>close());
  return {close};
}
