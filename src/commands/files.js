// Files API command handlers.
import fs from 'node:fs';
import path from 'node:path';
import pc from 'picocolors';

import { files as filesApi } from '../api/files.js';
import { table, guessMime } from './_shared.js';

export async function runFiles(action, { client, args = {}, opts = {} }) {
  switch (action) {
    case 'upload': {
      const abs = path.resolve(args.path);
      const buf = fs.readFileSync(abs);
      const res = await filesApi.upload(client, {
        file:     buf,
        filename: path.basename(abs),
        mime:     opts.mime || guessMime(abs),
      });
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }

    case 'list': {
      const res = await filesApi.list(client, {
        limit:     opts.limit,
        after_id:  opts.after,
        before_id: opts.before,
      });
      if (opts.json) return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
      const rows = (res.data || []).map(f => ({
        id:         f.id,
        filename:   f.filename,
        mime_type:  f.mime_type || '',
        size:       f.size_bytes ?? f.size ?? '',
        created_at: (f.created_at || '').slice(0, 19).replace('T', ' '),
      }));
      table(rows, ['id', 'filename', 'mime_type', 'size', 'created_at']);
      if (res.has_more) process.stdout.write(pc.dim(`\n… more pages; use --after ${res.last_id}\n`));
      return;
    }

    case 'retrieve': {
      const res = await filesApi.retrieve(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }

    case 'content': {
      const res = await filesApi.content(client, args.id);
      const text = typeof res === 'string' ? res : JSON.stringify(res);
      if (opts.output) {
        fs.writeFileSync(opts.output, text);
        process.stderr.write(pc.dim(`wrote ${text.length} bytes → ${opts.output}\n`));
      } else {
        process.stdout.write(text);
      }
      return;
    }

    case 'delete': {
      const res = await filesApi.delete(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }
  }
}
