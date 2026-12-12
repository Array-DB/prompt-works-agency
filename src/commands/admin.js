// Admin command dispatcher.
// Called with dotted action names like 'workspaces.list', 'members.update', etc.
import pc from 'picocolors';

import { admin as adminApi } from '../api/admin.js';
import { table } from './_shared.js';

export async function runAdmin(action, { client, args = {}, opts = {} }) {
  const out = (v) => process.stdout.write(JSON.stringify(v, null, 2) + '\n');
  const pg  = { limit: opts.limit, after_id: opts.after, before_id: opts.before };

  switch (action) {
    // ─── organization ─────────────────────────────────────────────────────
    case 'me': return out(await adminApi.me(client));

    // ─── workspaces ──────────────────────────────────────────────────────
    case 'workspaces.list': {
      const res = await adminApi.workspaces.list(client, pg);
      if (opts.json) return out(res);
      const rows = (res.data || []).map(w => ({
        id: w.id, name: w.name,
        archived: w.archived_at ? 'yes' : '',
        created_at: (w.created_at || '').slice(0, 10),
        color: w.display_color || '',
      }));
      table(rows, ['id', 'name', 'archived', 'created_at', 'color']);
      if (res.has_more) process.stdout.write(pc.dim(`\n… more pages; use --after ${res.last_id}\n`));
      return;
    }
    case 'workspaces.create':   return out(await adminApi.workspaces.create(client, { name: args.name }));
    case 'workspaces.retrieve': return out(await adminApi.workspaces.retrieve(client, args.id));
    case 'workspaces.update':   return out(await adminApi.workspaces.update(client, args.id, { name: args.name }));
    case 'workspaces.archive':  return out(await adminApi.workspaces.archive(client, args.id));

    // ─── workspace members ──────────────────────────────────────────────
    case 'workspaceMembers.list': {
      const res = await adminApi.workspaceMembers.list(client, args.workspaceId, pg);
      if (opts.json) return out(res);
      const rows = (res.data || []).map(m => ({
        user_id: m.user_id, role: m.workspace_role, type: m.type,
      }));
      table(rows, ['user_id', 'role', 'type']);
      return;
    }
    case 'workspaceMembers.add':
      return out(await adminApi.workspaceMembers.add(client, args.workspaceId, {
        user_id: args.userId, workspace_role: args.role,
      }));
    case 'workspaceMembers.remove':
      return out(await adminApi.workspaceMembers.remove(client, args.workspaceId, args.userId));

    // ─── organization members ───────────────────────────────────────────
    case 'members.list': {
      const res = await adminApi.members.list(client, pg);
      if (opts.json) return out(res);
      const rows = (res.data || []).map(m => ({
        id: m.id, email: m.email, name: m.name || '',
        role: m.role, added: (m.added_at || '').slice(0, 10),
      }));
      table(rows, ['id', 'email', 'name', 'role', 'added']);
      return;
    }
    case 'members.retrieve': return out(await adminApi.members.retrieve(client, args.userId));
    case 'members.update':   return out(await adminApi.members.update(client, args.userId, { role: args.role }));
    case 'members.remove':   return out(await adminApi.members.remove(client, args.userId));

    // ─── invites ────────────────────────────────────────────────────────
    case 'invites.list':     return out(await adminApi.invites.list(client, pg));
    case 'invites.create':   return out(await adminApi.invites.create(client, { email: args.email, role: args.role }));
    case 'invites.retrieve': return out(await adminApi.invites.retrieve(client, args.id));
    case 'invites.delete':   return out(await adminApi.invites.delete(client, args.id));

    // ─── api keys ───────────────────────────────────────────────────────
    case 'apiKeys.list': {
      const res = await adminApi.apiKeys.list(client, {
        ...pg, status: opts.status, workspace_id: opts.workspaceId,
      });
      if (opts.json) return out(res);
      const rows = (res.data || []).map(k => ({
        id: k.id, name: k.name || '', status: k.status,
        workspace_id: k.workspace_id || '',
        created_at: (k.created_at || '').slice(0, 10),
        partial: k.partial_key_hint || '',
      }));
      table(rows, ['id', 'name', 'status', 'workspace_id', 'created_at', 'partial']);
      return;
    }
    case 'apiKeys.retrieve': return out(await adminApi.apiKeys.retrieve(client, args.id));
    case 'apiKeys.update': {
      const patch = {};
      if (args.status) patch.status = args.status;
      if (args.name)   patch.name   = args.name;
      return out(await adminApi.apiKeys.update(client, args.id, patch));
    }

    // ─── reports ────────────────────────────────────────────────────────
    case 'usage': return out(await adminApi.usage(client, {
      starting_at: opts.startingAt, ending_at: opts.endingAt, bucket_width: opts.bucket,
    }));
    case 'cost':  return out(await adminApi.cost(client, {
      starting_at: opts.startingAt, ending_at: opts.endingAt,
    }));

    default:
      throw new Error(`unknown admin action: ${action}`);
  }
}
