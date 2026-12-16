// `prompt-works journal …` — inspect & manage the auto-stamped journal.
//
//   list             show the last N entries
//   scan             walk every session JSON and stamp those not yet recorded
//                    (catches sessions that ended without a graceful exit)
//   path             print the journal file path

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { journalSnapshot, scanAll } from '../engine/journalWatch.js';

const JOURNAL_FILE = path.join(os.homedir(), '.promptworks-legacy', 'journal.md');

export async function runJournal(subcmd, args = {}, opts = {}) {
  switch (subcmd) {
    case 'list': {
      const snap = journalSnapshot();
      if (!snap.exists) {
        console.log('  journal not initialised.');
        console.log(`  path: ${JOURNAL_FILE}`);
        return;
      }
      if (opts.json) { console.log(JSON.stringify(snap, null, 2)); return; }
      console.log(`journal — ${snap.entry_count} entries · ${snap.line_count} lines`);
      console.log(`path: ${snap.path}`);
      console.log('');
      for (const h of snap.last_entries) console.log('  ' + h);
      return;
    }
    case 'scan': {
      const r = scanAll();
      console.log(`scanned ${r.scanned} session${r.scanned === 1 ? '' : 's'}, stamped ${r.stamped} new entr${r.stamped === 1 ? 'y' : 'ies'}.`);
      return;
    }
    case 'path': console.log(JOURNAL_FILE); return;
    default:
      console.error(`unknown subcommand: ${subcmd}`);
      process.exit(2);
  }
}
