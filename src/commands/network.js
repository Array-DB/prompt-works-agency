// `prompt-works network …` — inspect and edit network state memory.
//
// Subcommands:
//   list [filter] [--all] [--json]   show known hosts
//   add  <host> [--port N] [--user U] [--key K] [--tag T] [--note ...]
//   tag  <host|id> <tag1> [tag2 ...]
//   forget <host|id|all> [-y]
//   ingest [--limit N]               scan ~/.promptworks-legacy/history + sessions
//   path                             print the store file path

import readline from 'node:readline';
import {
  NETWORK_FILE, addHost, removeHost, tagHost, listHosts, ingest,
} from '../engine/network.js';

function fmt(h, { full = false } = {}) {
  const head = (h.user ? `${h.user}@` : '') + h.host
            + (h.port && h.port !== 22 ? `:${h.port}` : '');
  const status = h.lastResult === 'ok'   ? '●'
               : h.lastResult === 'fail' ? '✖'
               : '○';
  const src  = h.source === 'manual' ? '★' : ' ';
  const tags = h.tags?.length ? ` [${h.tags.join(',')}]` : '';
  const seen = (h.lastSeen || '').slice(0, 16).replace('T', ' ');
  const key  = full && h.key ? `  key=${h.key}` : '';
  return `  ${status} ${src} ${head.padEnd(28)}  ${(h.via||'').padEnd(10)}  ${seen}  ${h.id}${tags}${key}`;
}

function confirm(prompt) {
  if (!process.stdin.isTTY) return Promise.resolve(false);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((res) => {
    rl.question(prompt + ' [y/N] ', (a) => { rl.close(); res(/^y(es)?$/i.test(a.trim())); });
  });
}

export async function runNetwork(subcmd, args = {}, opts = {}) {
  switch (subcmd) {
    case 'list': {
      const hosts = listHosts({ filter: args.filter || '', all: !!opts.all });
      if (opts.json) { console.log(JSON.stringify(hosts, null, 2)); return; }
      if (hosts.length === 0) {
        console.log(opts.all
          ? '  empty store. run `prompt-works network ingest` to seed from history.'
          : '  no recent hosts. try --all.');
        return;
      }
      console.log(`network — ${hosts.length} host${hosts.length === 1 ? '' : 's'}${args.filter ? ` matching "${args.filter}"` : ''}\n`);
      for (const h of hosts) console.log(fmt(h, { full: true }));
      console.log('\n  legend:  ● ok   ✖ fail   ○ unknown   ★ manual');
      return;
    }
    case 'add': {
      const tags = typeof opts.tag === 'string' ? opts.tag.split(',') : (opts.tag || []);
      const entry = addHost({
        host: args.host,
        port: opts.port ? parseInt(opts.port, 10) : null,
        user: opts.user || null,
        key:  opts.key  || null,
        via:  opts.via  || null,
        tags, notes: opts.note || '',
      });
      if (!entry) {
        console.error(`rejected: "${args.host}" doesn't look like a capturable host`);
        process.exit(1);
      }
      console.log(`✓ saved [${entry.id}]  ${entry.host}${entry.port ? ':' + entry.port : ''}${entry.tags.length ? '  [' + entry.tags.join(',') + ']' : ''}`);
      return;
    }
    case 'tag': {
      const flatTags = (args.tags || []).flatMap((t) => t.split(','));
      if (!args.target || flatTags.length === 0) {
        console.error('usage: prompt-works network tag <host|id> <tag1> [tag2 ...]');
        process.exit(2);
      }
      const n = tagHost(args.target, flatTags);
      if (n === 0) { console.error(`no host matched "${args.target}"`); process.exit(1); }
      console.log(`✓ tagged ${n} entr${n === 1 ? 'y' : 'ies'} with: ${flatTags.join(', ')}`);
      return;
    }
    case 'forget': {
      if (!args.target) { console.error('usage: prompt-works network forget <host|id|all>'); process.exit(2); }
      if (args.target === 'all' && !opts.y && !opts.yes) {
        if (!(await confirm('forget every host in the network store?'))) { console.log('cancelled.'); return; }
      }
      const n = removeHost(args.target);
      console.log(n === 0 ? `nothing matched "${args.target}".` : `✓ forgot ${n} entr${n === 1 ? 'y' : 'ies'}.`);
      return;
    }
    case 'ingest': {
      const limit = opts.limit ? parseInt(opts.limit, 10) : Infinity;
      const r = ingest({ limit });
      console.log(`✓ ingested ${r.ingested} records from ~/.promptworks-legacy/history + sessions/.`);
      console.log(`store: ${NETWORK_FILE}`);
      return;
    }
    case 'path': console.log(NETWORK_FILE); return;
    default:
      console.error(`unknown subcommand: ${subcmd}`);
      process.exit(2);
  }
}
