// Models command handlers.
import pc from 'picocolors';
import { models as modelsApi } from '../api/models.js';
import { table } from './_shared.js';

export async function runModels(action, { client, args = {}, opts = {} }) {
  switch (action) {
    case 'list': {
      const res = await modelsApi.list(client, {
        limit:     opts.limit,
        after_id:  opts.after,
        before_id: opts.before,
      });
      if (opts.json) return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
      const rows = (res.data || []).map(m => ({
        id:           m.id,
        display_name: m.display_name || '',
        created_at:   (m.created_at || '').slice(0, 10),
        type:         m.type || 'model',
      }));
      table(rows, ['id', 'display_name', 'created_at', 'type']);
      if (res.has_more) process.stdout.write(pc.dim(`\n… more pages; use --after ${res.last_id}\n`));
      return;
    }
    case 'retrieve': {
      const res = await modelsApi.retrieve(client, args.id);
      return process.stdout.write(JSON.stringify(res, null, 2) + '\n');
    }
  }
}
