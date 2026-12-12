// Message Batches command handlers.
import fs from 'node:fs';
import pc from 'picocolors';

import { batches as batchesApi } from '../api/batches.js';
import { table } from './_shared.js';

export async function runBatch(action, { client, args = {}, opts = {} }) {
  switch (action) {
    case 'create': {
      // Accept either a JSONL file (one request per line) OR a JSON file with
      // {requests: [...]}. Normalise to the API shape.
      const raw = fs.readFileSync(args.file, 'utf8').trim();
      let requests;
      if (raw.startsWith('{') && raw.includes('"requests"')) {
        requests = JSON.parse(raw).requests;
      } else {
        requests = raw.split(/\n+/).filter(Boolean).map((l) => JSON.parse(l));
      }
      const res = await batchesApi.create(client, { requests });
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }

    case 'list': {
      const res = await batchesApi.list(client, {
        limit:     opts.limit,
        after_id:  opts.after,
        before_id: opts.before,
      });
      if (opts.json) return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
      const rows = (res.data || []).map(b => ({
        id:             b.id,
        processing:     b.processing_status,
        requests:       b.request_counts ? Object.values(b.request_counts).reduce((a, v) => a + v, 0) : '?',
        created_at:     (b.created_at || '').slice(0, 19).replace('T', ' '),
        expires_at:     (b.expires_at || '').slice(0, 19).replace('T', ' '),
      }));
      table(rows, ['id', 'processing', 'requests', 'created_at', 'expires_at']);
      if (res.has_more) process.stdout.write(pc.dim(`\n… more pages; use --after ${res.last_id}\n`));
      return;
    }

    case 'retrieve': {
      const res = await batchesApi.retrieve(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }

    case 'results': {
      const res = await batchesApi.results(client, args.id);
      // Results are JSONL text.
      const text = typeof res === 'string' ? res : JSON.stringify(res);
      if (opts.output) {
        fs.writeFileSync(opts.output, text);
        process.stderr.write(pc.dim(`wrote ${text.length} bytes → ${opts.output}\n`));
      } else {
        process.stdout.write(text.endsWith('\n') ? text : text + '\n');
      }
      return;
    }

    case 'cancel': {
      const res = await batchesApi.cancel(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }

    case 'delete': {
      const res = await batchesApi.delete(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }
  }
}
