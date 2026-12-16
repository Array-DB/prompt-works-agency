// Commander wiring — one place where all top-level commands are declared.
// Each command is thin: it loads config, builds the client, and delegates to
// a handler in src/commands/*.js.

import { registerAgency } from './agency/commands.js';
import { Command } from 'commander';
import pc from 'picocolors';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadConfig }       from './config.js';
import { AnthropicClient }  from './client.js';
import { ProviderManager } from './providers/manager.js';
import { banner }           from './ui/bannerText.js';

import { runMessage }       from './commands/message.js';
import { runStream }        from './commands/stream.js';
import { runCount }         from './commands/count.js';
import { runModels }        from './commands/models.js';
import { runBatch }         from './commands/batch.js';
import { runFiles }         from './commands/files.js';
import { runAdmin }         from './commands/admin.js';
import { runConfig }        from './commands/config.js';
import { runLogin }         from './commands/login.js';
import { runLogout }        from './commands/logout.js';
import { runWhoami }        from './commands/whoami.js';
import { runSearchCommand, searchAgentHelp } from './commands/search.js';
import { runNetwork }       from './commands/network.js';
import { runJournal }       from './commands/journal.js';
import { runStatus }        from './commands/status.js';
import { runConnections } from './commands/connections.js';
import { runProviderModels } from './commands/provider-models.js';
import { registerMaintainOrder } from './commands/maintain-order.js';
import { runLocal } from './commands/local.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));

// Helper: build the client once per command (respecting global flags).
function ctx(opts) {
  const cfg = loadConfig();
  if (process.env.PROMPT_WORKS_LEGACY_WINDOW === '1') { cfg.providers.chatgpt.execution = true; cfg.fallbackEnabled = false; }
  if (opts.apiKey) { cfg.providers.openai.apiKey = opts.apiKey; }
  if (opts.adminKey) cfg.adminKey = opts.adminKey;
  if (opts.baseUrl) cfg.providers.openai.baseUrl = opts.baseUrl;
  const aliases = { claude: 'anthropic', codex: 'chatgpt' };
  const provider = aliases[opts.provider] || opts.provider;
  const manager = new ProviderManager(cfg);
  manager.selectStartup({ provider, model: opts.model });
  return { cfg, manager, client: manager, anthropicClient: manager.get('anthropic').client };
}

export async function run(argv) {
  const program = new Command();

  program
    .name('promptworks-legacy')
    .description('prompt-works — multi-provider AI CLI for OpenAI, Anthropic, Gemini, Ollama, and OpenRouter.')
    .version(pkg.version, '-v, --version')
    .option('--api-key <key>',   'override OPENAI_API_KEY for this invocation')
    .option('--provider <name>', 'active provider: openai | chatgpt | claude | gemini | ollama | openrouter')
    .option('--admin-key <key>', 'override ANTHROPIC_ADMIN_KEY for this invocation')
    .option('--base-url <url>',  'override the API base URL')
    .option('--model <name>',    'override the default model')
    .option('--json',            'emit machine-readable JSON where applicable')
    .showHelpAfterError()
    .configureOutput({
      outputError: (str, write) => write(pc.red(str)),
    });

  // ── login / logout / whoami  (browser OAuth) ───────────────────────────────
  const credentials=program.command('credentials').description('manage local Claude OAuth encryption');
  credentials.command('encrypt').option('--confirm','encrypt the local OAuth store')
    .action(async opts=>{const {protectOAuth}=await import('./auth/store.js');console.log(protectOAuth(opts));});
  credentials.command('rotate').requiredOption('--new-key-file <file>','absolute path to the replacement key')
    .option('--confirm','rotate the local OAuth encryption key')
    .action(async opts=>{const {protectOAuth}=await import('./auth/store.js');console.log(protectOAuth(opts));});

  program
    .command('login')
    .description('browser login: Claude subscription or ChatGPT via the official Codex CLI')
    .option('-p, --provider <provider>', 'browser-login provider: claude | chatgpt')
    .option('-m, --mode <mode>', 'Claude auth mode (anthropic only)', 'max')
    .option('--execution', 'use isolated promptworksdk Codex profile')
    .option('--device', 'use ChatGPT/Codex device-code login instead of browser callback')
    .action(async (opts) => {
      await runLogin({ opts: { ...opts, provider: opts.provider ?? program.opts().provider ?? 'chatgpt', execution: opts.execution ?? !(opts.provider ?? program.opts().provider) } });
    });

  program
    .command('logout')
    .description('log out of Claude or ChatGPT/Codex')
    .option('-p, --provider <provider>', 'provider: anthropic | chatgpt')
    .option('--execution', 'use isolated promptworksdk Codex profile')
    .action(async (opts) => { await runLogout({ provider: opts.provider ?? program.opts().provider ?? (opts.execution ? 'chatgpt' : 'anthropic'), execution: opts.execution }); });

  program
    .command('whoami')
    .description('show which authentication method is active and the OAuth token status')
    .action(async () => { await runWhoami(); });

  // ── chat ───────────────────────────────────────────────────────────────────
  program
    .command('chat')
    .description('interactive REPL — bash tool-use with edit diff approval')
    .option('-s, --system <prompt>', 'system prompt')
    .option('-t, --max-tokens <n>',  'max tokens per reply', (v) => parseInt(v, 10), 4096)
    .option('--temperature <n>',     'sampling temperature', parseFloat)
    .option('--exec <mode>',         'command execution: off | ask | allow | yolo', 'ask')
    .option('--resume <id>',         'resume a previous session (see: prompt-works sessions)')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      // Load the interactive UI only when chat is requested.
      const { runChat } = await import('./commands/chat.js');
      await runChat({ cfg, client: manager, opts });
    });

  // ── message (one-shot, non-streaming) ──────────────────────────────────────
  program
    .command('message [prompt...]')
    .description('send a one-shot message (non-streaming)')
    .option('-s, --system <prompt>', 'system prompt')
    .option('-f, --file <path>',     'read prompt body from a file (use - for stdin)')
    .option('-t, --max-tokens <n>',  'max tokens', (v) => parseInt(v, 10), 1024)
    .option('--temperature <n>',     'sampling temperature', parseFloat)
    .action(async (words, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runMessage({ cfg, client: manager, opts: { ...opts, json: cmd.optsWithGlobals().json }, words });
    });

  // ── stream (one-shot, streaming) ───────────────────────────────────────────
  program
    .command('stream [prompt...]')
    .description('send a one-shot streaming message (SSE → stdout)')
    .option('-s, --system <prompt>', 'system prompt')
    .option('-f, --file <path>',     'read prompt body from a file (use - for stdin)')
    .option('-t, --max-tokens <n>',  'max tokens', (v) => parseInt(v, 10), 4096)
    .option('--temperature <n>',     'sampling temperature', parseFloat)
    .option('--raw',                 'print raw SSE events instead of rendering text')
    .action(async (words, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runStream({ cfg, client: manager, opts, words });
    });

  program.command('connections').description('show every provider and connection status').action(async (opts,cmd)=>{const {manager}=ctx(cmd.optsWithGlobals());await runConnections({manager,json:cmd.optsWithGlobals().json});});
  program.command('providers').description('list providers and discovered models').action(async (opts,cmd)=>{const {manager}=ctx(cmd.optsWithGlobals());await runProviderModels({manager,json:cmd.optsWithGlobals().json});});
  const local=program.command('local').description('install and manage local Ollama models');
  local.command('install [model]').description('install local Qwen via Ollama; Docker mode persists across reboots').option('--mode <mode>', 'docker | native | auto', 'docker').action(async(model='qwen3:4b-instruct-2507-q4_K_M',opts,cmd)=>runLocal('install',{model,mode:opts.mode,json:cmd.optsWithGlobals().json}));
  local.command('status').description('show local Ollama status').action(async(opts,cmd)=>{const {cfg}=ctx(cmd.optsWithGlobals());await runLocal('status',{model:cfg.providers.ollama.model,json:cmd.optsWithGlobals().json});});

  // ── search agents ─────────────────────────────────────────────────────────
  program
    .command('search <query...>')
    .description('run vanilla JSON/HTML search agents and digest results into data points')
    .option('-a, --agent <name...>', `agent(s): ${searchAgentHelp()}`, ['duckduckgo'])
    .option('-l, --limit <n>', 'results per agent', (v) => parseInt(v, 10), 8)
    .option('--domain <term>', 'domain/topic hint for domain-related scoring')
    .option('--digest', 'show paired sets, matches, and predicted best domains')
    .action(async (query, opts, cmd) => {
      await runSearchCommand({ args: { query }, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });

  // ── count tokens ───────────────────────────────────────────────────────────
  program
    .command('count [prompt...]')
    .description('count tokens for a prompt without sending it (POST /v1/messages/count_tokens)')
    .option('-s, --system <prompt>', 'system prompt')
    .option('-f, --file <path>',     'read prompt body from a file (use - for stdin)')
    .action(async (words, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runCount({ cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json }, words });
    });

  // ── models ─────────────────────────────────────────────────────────────────
  const models = program.command('models').description('list and inspect available models (GET /v1/models)');
  models.command('list').description('list all available models')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .option('--after <id>', 'pagination cursor (after_id)')
    .option('--before <id>', 'pagination cursor (before_id)')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runModels('list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  models.command('get <id>').description('retrieve a single model by id')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runModels('retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // ── message batches ────────────────────────────────────────────────────────
  const batch = program.command('batch').description('message batches — async bulk processing at 50% cost');
  batch.command('create <file>').description('create a batch from a JSONL file of requests')
    .action(async (file, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('create', { cfg, client: anthropicClient, args: { file }, opts: { json: cmd.optsWithGlobals().json } });
    });
  batch.command('list').description('list all batches')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .option('--after <id>', 'pagination cursor')
    .option('--before <id>', 'pagination cursor')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  batch.command('get <id>').description('retrieve a batch by id')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  batch.command('results <id>').description('download results of a completed batch (JSONL)')
    .option('-o, --output <path>', 'write to file instead of stdout')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('results', { cfg, client: anthropicClient, args: { id }, opts });
    });
  batch.command('cancel <id>').description('cancel an in-progress batch')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('cancel', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  batch.command('delete <id>').description('delete a batch')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runBatch('delete', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // ── files ──────────────────────────────────────────────────────────────────
  const files = program.command('files').description('Files API — upload, list, fetch, delete');
  files.command('upload <path>').description('upload a local file')
    .option('--mime <type>', 'override detected MIME type')
    .action(async (path_, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runFiles('upload', { cfg, client: anthropicClient, args: { path: path_ }, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  files.command('list').description('list files')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .option('--after <id>', 'pagination cursor')
    .option('--before <id>', 'pagination cursor')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runFiles('list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  files.command('get <id>').description('retrieve file metadata')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runFiles('retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  files.command('content <id>').description('download a file\'s raw content')
    .option('-o, --output <path>', 'write to file instead of stdout')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runFiles('content', { cfg, client: anthropicClient, args: { id }, opts });
    });
  files.command('delete <id>').description('delete a file')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runFiles('delete', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // ── admin ──────────────────────────────────────────────────────────────────
  const admin = program.command('admin').description('Admin API — organization, workspaces, members, invites, api keys (needs ANTHROPIC_ADMIN_KEY)');

  admin.command('me').description('current organization (GET /v1/organizations/me)')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('me', { cfg, client: anthropicClient, opts: { json: cmd.optsWithGlobals().json } });
    });

  // workspaces
  const ws = admin.command('workspaces').description('manage workspaces');
  ws.command('list').description('list workspaces')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .option('--after <id>', 'pagination cursor')
    .option('--before <id>', 'pagination cursor')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaces.list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  ws.command('create <name>').description('create a workspace')
    .action(async (name, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaces.create', { cfg, client: anthropicClient, args: { name }, opts: { json: cmd.optsWithGlobals().json } });
    });
  ws.command('get <id>').description('retrieve a workspace')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaces.retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  ws.command('rename <id> <name>').description('rename a workspace')
    .action(async (id, name, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaces.update', { cfg, client: anthropicClient, args: { id, name }, opts: { json: cmd.optsWithGlobals().json } });
    });
  ws.command('archive <id>').description('archive a workspace')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaces.archive', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // workspace members
  const wsm = admin.command('workspace-members').description('manage members of a workspace');
  wsm.command('list <workspaceId>').description('list members of a workspace')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .action(async (workspaceId, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaceMembers.list', { cfg, client: anthropicClient, args: { workspaceId }, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  wsm.command('add <workspaceId> <userId>').description('add a user to a workspace')
    .option('--role <role>', 'role: workspace_user | workspace_developer | workspace_admin | workspace_billing', 'workspace_user')
    .action(async (workspaceId, userId, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaceMembers.add', { cfg, client: anthropicClient, args: { workspaceId, userId, role: opts.role }, opts: { json: cmd.optsWithGlobals().json } });
    });
  wsm.command('remove <workspaceId> <userId>').description('remove a user from a workspace')
    .action(async (workspaceId, userId, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('workspaceMembers.remove', { cfg, client: anthropicClient, args: { workspaceId, userId }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // org members
  const om = admin.command('members').description('manage organization members');
  om.command('list').description('list organization members')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('members.list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  om.command('get <userId>').description('retrieve a member')
    .action(async (userId, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('members.retrieve', { cfg, client: anthropicClient, args: { userId }, opts: { json: cmd.optsWithGlobals().json } });
    });
  om.command('set-role <userId> <role>').description('update a member\'s role (user | developer | billing | admin)')
    .action(async (userId, role, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('members.update', { cfg, client: anthropicClient, args: { userId, role }, opts: { json: cmd.optsWithGlobals().json } });
    });
  om.command('remove <userId>').description('remove a member from the organization')
    .action(async (userId, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('members.remove', { cfg, client: anthropicClient, args: { userId }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // invites
  const inv = admin.command('invites').description('manage organization invites');
  inv.command('list').description('list pending invites')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('invites.list', { cfg, client: anthropicClient, opts: { json: cmd.optsWithGlobals().json } });
    });
  inv.command('create <email>').description('send an invite')
    .option('--role <role>', 'role: user | developer | billing | admin', 'user')
    .action(async (email, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('invites.create', { cfg, client: anthropicClient, args: { email, role: opts.role }, opts: { json: cmd.optsWithGlobals().json } });
    });
  inv.command('get <id>').description('retrieve an invite')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('invites.retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  inv.command('delete <id>').description('rescind an invite')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('invites.delete', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // api keys
  const keys = admin.command('api-keys').description('audit and update standard API keys');
  keys.command('list').description('list api keys')
    .option('--limit <n>', 'page size', (v) => parseInt(v, 10))
    .option('--status <status>', 'filter: active | inactive | archived')
    .option('--workspace-id <id>', 'filter by workspace')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('apiKeys.list', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  keys.command('get <id>').description('retrieve an api key')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('apiKeys.retrieve', { cfg, client: anthropicClient, args: { id }, opts: { json: cmd.optsWithGlobals().json } });
    });
  keys.command('update <id>').description('update an api key (status and/or name)')
    .option('--status <status>', 'active | inactive')
    .option('--name <name>', 'new name')
    .action(async (id, opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('apiKeys.update', { cfg, client: anthropicClient, args: { id, status: opts.status, name: opts.name }, opts: { json: cmd.optsWithGlobals().json } });
    });

  // reports
  admin.command('usage').description('message usage report')
    .option('--starting-at <iso>', 'start of window (RFC 3339)')
    .option('--ending-at <iso>',   'end of window (RFC 3339)')
    .option('--bucket <size>',     '1m | 1h | 1d', '1d')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('usage', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });
  admin.command('cost').description('cost report')
    .option('--starting-at <iso>', 'start of window (RFC 3339)')
    .option('--ending-at <iso>',   'end of window (RFC 3339)')
    .action(async (opts, cmd) => {
      const { cfg, client: manager, anthropicClient } = ctx(cmd.optsWithGlobals());
      await runAdmin('cost', { cfg, client: anthropicClient, opts: { ...opts, json: cmd.optsWithGlobals().json } });
    });

  // ── config ────────────────────────────────────────────────────────────────
  const config = program.command('config').description('inspect and edit ~/.promptworks-legacy/config.json');
  config.command('show').description('print the resolved configuration')
    .action(async () => { await runConfig('show'); });
  config.command('set <key> <value>').description('persist a value to ~/.promptworks-legacy/config.json')
    .action(async (key, value) => { await runConfig('set', { key, value }); });
  config.command('path').description('print the config file path')
    .action(async () => { await runConfig('path'); });

  // ── network state memory (v1.5.0) ─────────────────────────────────────────
  // Stores ssh/curl/etc targets seen in previous bash commands so the
  // model can reference them across sessions without the operator
  // re-stating them.
  const net = program.command('network').description('inspect & edit network state memory at ~/.promptworks-legacy/network.json');
  net.command('list [filter]').description('list known hosts (recent by default)')
    .option('--all', 'include stale entries past the 30-day freshness window')
    .action(async (filter, opts, cmd) => {
      await runNetwork('list', { filter }, { ...opts, json: cmd.optsWithGlobals().json });
    });
  net.command('add <host>').description('add or promote a host to manual (protects from eviction)')
    .option('--port <n>', 'port', (v) => parseInt(v, 10))
    .option('--user <u>', 'user')
    .option('--key <path>', 'identity-file path')
    .option('--via <kind>', 'override the via field (ssh/https/...)')
    .option('--tag <t>', 'comma-separated tags')
    .option('--note <s>', 'free-text note')
    .action(async (host, opts) => { await runNetwork('add', { host }, opts); });
  net.command('tag <target> <tags...>').description('add tags to a host entry')
    .action(async (target, tags) => { await runNetwork('tag', { target, tags }, {}); });
  net.command('forget <target>').description('remove host(s) by id, hostname, or "all"')
    .option('-y, --yes', 'skip confirmation when target is "all"')
    .action(async (target, opts) => { await runNetwork('forget', { target }, opts); });
  net.command('ingest').description('scan ~/.promptworks-legacy/history + sessions/ to seed the store retroactively')
    .option('--limit <n>', 'max records to ingest', (v) => parseInt(v, 10))
    .action(async (opts) => { await runNetwork('ingest', {}, opts); });
  net.command('path').description('print the network store file path')
    .action(async () => { await runNetwork('path', {}, {}); });

  // ── journal (v1.5.0) ──────────────────────────────────────────────────────
  // Auto-stamped activity log at ~/.promptworks-legacy/journal.md. Stamps go in
  // on /clear, /compact, /exit, and auto-compact. Manual entries via the
  // `ops-log` alias the operator adds to their shell rc.
  const j = program.command('journal').description('inspect the auto-stamped journal at ~/.promptworks-legacy/journal.md');
  j.command('list').description('show last entries')
    .action(async (opts, cmd) => { await runJournal('list', {}, { json: cmd.optsWithGlobals().json }); });
  j.command('scan').description('stamp any unsaved sessions (catches sessions that ended without a graceful exit)')
    .action(async () => { await runJournal('scan', {}, {}); });
  j.command('retain').description('preview retention or apply a reviewed journal token')
    .requiredOption('--keep <count>').option('--confirm <token>')
    .action(async opts=>{
      const {retainJournal}=await import('./engine/journalRetention.js');
      if(!/^\d+$/.test(opts.keep))throw Error('Invalid retention count');
      console.log(JSON.stringify(retainJournal(Number(opts.keep),opts.confirm)));
    });
  j.command('path').description('print the journal file path')
    .action(async () => { await runJournal('path', {}, {}); });

  registerMaintainOrder(program);

  // ── status (v1.5.0) ───────────────────────────────────────────────────────
  program.command('status').description('one-glance dashboard: journal, sessions, network state')
    .action(async (opts, cmd) => { await runStatus({ json: cmd.optsWithGlobals().json }); });

  // ── default: show banner when called with no args ─────────────────────────
  if (argv.length <= 2) {
    const cfg = loadConfig();
    const { loadOAuth } = await import('./auth/store.js');
    const oauth = loadOAuth();
    console.log(banner({
      version: pkg.version, model: cfg.model, user: cfg.user,
      auth: { oauth, hasApiKey: !!cfg.apiKey },
    }));
    console.log();
    program.outputHelp();
    return;
  }

  registerAgency(program);
  await program.parseAsync(argv);
}
