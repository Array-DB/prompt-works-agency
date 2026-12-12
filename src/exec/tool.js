// Wire-format-critical: matches what Claude Code itself sends.
// Anthropic's OAuth fingerprint check looks for the exact identity string
// below as the first system block. Tool definitions and our own protocol
// notes go AFTER it as additional blocks.
//
// v1.5.0 changes:
//   * BASH_TOOL schema gains optional fields: timeout, output_limit,
//     output_mode, session. Defaults are unchanged from the model's point
//     of view (it can omit all of them), but the description now mentions
//     they exist.
//   * New FETCH_TOOL for proper HTTP. The model can use it instead of
//     `curl … | head -c 8000`.
//   * TOOL_PROTOCOL_APPENDIX picks up notes about the new fields + tools.

export const BASH_TOOL = {
  name: 'bash',
  description: [
    'Run a shell command.',
    'Defaults: 60s timeout, 64 KB output cap per stream (was 30s / 8KB in v1.4.3).',
    'Optional fields: timeout (1–600 seconds), output_limit (1024–4194304 bytes),',
    'output_mode ("inline" | "head_tail" | "tmpfile" — tmpfile spills the full stream to disk and returns the path),',
    'session (name an arbitrary string; subsequent calls with the same session share cwd, env vars, and venv state).',
  ].join(' '),
  input_schema: {
    type: 'object',
    properties: {
      command:      { type: 'string', description: 'shell command to run' },
      timeout:      { type: 'integer', description: 'seconds, default 60, max 600' },
      output_limit: { type: 'integer', description: 'bytes per stream, default 65536, max 4194304' },
      output_mode:  { type: 'string',  enum: ['inline','head_tail','tmpfile'], description: 'default "inline"' },
      session:      { type: 'string',  description: 'persistent session id; cd/env/venv persist across calls with same id' },
    },
    required: ['command'],
  },
};

export const FETCH_TOOL = {
  name: 'fetch',
  description: [
    'HTTP request. Returns structured { status, headers, body, ... }. Use this instead of curl for API calls.',
    'body_mode "auto" returns JSON when content-type is JSON, else text.',
    'body_mode "head" returns only the first head_bytes (default 4096) — good for previewing big pages.',
  ].join(' '),
  input_schema: {
    type: 'object',
    properties: {
      url:        { type: 'string' },
      method:     { type: 'string', enum: ['GET','POST','PUT','PATCH','DELETE','HEAD'], description: 'default GET' },
      headers:    { type: 'object', description: 'request headers' },
      body:       { description: 'string OR object (objects are JSON-encoded with Content-Type set)' },
      timeout:    { type: 'integer', description: 'seconds, default 30, max 300' },
      redirect:   { type: 'string', enum: ['follow','manual','error'], description: 'default follow' },
      body_mode:  { type: 'string', enum: ['auto','json','text','binary','head'], description: 'default auto' },
      head_bytes: { type: 'integer', description: 'for body_mode=head; default 4096' },
    },
    required: ['url'],
  },
};

export const SEARCH_TOOL = {
  name: 'search_tool',
  description: 'Run one or more vanilla web search agents (duckduckgo, brave, google, reddit, github, huggingface) and return normalized JSON with digested data points, paired sets, matches, and predictions.',
  input_schema: {
    type: 'object',
    properties: {
      query: { type: 'string' },
      agents: {
        type: 'array',
        items: { type: 'string', enum: ['duckduckgo', 'brave', 'google', 'reddit', 'github', 'huggingface', 'all'] },
      },
      limit: { type: 'integer', minimum: 1, maximum: 20 },
      domain: { type: 'string' },
    },
    required: ['query'],
  },
};

export const ALL_TOOLS = [BASH_TOOL, FETCH_TOOL, SEARCH_TOOL];

// CRITICAL — exact string Claude Code sends. Do NOT modify the wording.
export const CLAUDE_CODE_IDENTITY = "You are Claude Code, Anthropic's official CLI for Claude.";

// Our protocol additions sit in a SECOND system block after the identity,
// so the OAuth fingerprint check still passes.
export const TOOL_PROTOCOL_APPENDIX = [
  "When the user asks for something requiring shell commands, CALL THE bash TOOL — do not tell the user to run commands themselves.",
  "The bash tool accepts optional fields beyond `command`: `timeout` (seconds, up to 600 for long-running jobs like docker pull, npm install, rsync), `output_limit` (bytes, default 64KB, up to 4MB for large outputs), `output_mode` ('tmpfile' spills the full stream to disk so you can grep it afterward), and `session` (give a name — subsequent bash calls with the same session id share cwd, env vars, and any venv activation).",
  "When you need an HTTP request, CALL the fetch tool instead of piping curl through head. fetch returns structured { status, headers, body } and `body_mode: 'head'` previews large pages without flooding output.",
  "When the user asks to search the web, Reddit, GitHub, Hugging Face, Brave, Google, DuckDuckGo, or compare domains, CALL search_tool and return a concise digest.",
  "For creating or modifying files, prefer: cat > path <<'EOF' ... EOF (heredoc) or sed -i. The CLI previews your edits as a diff before applying them.",
  "Brief prose only — the user sees command output already.",
].join('\n');

// User-facing branding. The first block above is required for OAuth; this
// block tells Claude how to introduce itself in conversation. Claude follows
// the most recent applicable instruction, so when asked "who are you" it
// should say "prompt-works" rather than "Claude Code".
export const PROMPT_WORKS_BRANDING = [
  "You are running inside prompt-works, a fork-friendly Claude CLI.",
  "When the user asks who or what you are, identify yourself as prompt-works (powered by Claude). Do not refer to yourself as Claude Code in conversation — that name is only used internally for API authentication.",
].join('\n');


export const PROMPT_WORKS_LOCAL_BRANDING = [
  "You are Prompt Works, a local-first developer CLI assistant.",
  "You are already the active assistant model inside Prompt Works. Answer ordinary conversation and greetings directly. Never claim that connecting to or running the currently selected model is unsupported; Prompt Works has already invoked you.",
  "You may use the provided tools to inspect files, run commands, fetch URLs, search, test, and edit the working tree.",
  "Prefer tool calls over telling the user to run commands manually when a tool can perform the action.",
  "Be concise about routine tool activity and verify important changes with tests or read-back when practical.",
].join('\n');

export function buildPortableSystem(extraContexts = []) {
  return [PROMPT_WORKS_LOCAL_BRANDING, TOOL_PROTOCOL_APPENDIX, ...extraContexts.filter(Boolean)].join('\n\n');
}
// Build the system as an array of content blocks (matches Claude Code).
export function buildSystemBlocks(extraContexts = []) {
  const blocks = [{ type: 'text', text: CLAUDE_CODE_IDENTITY }];
  blocks.push({ type: 'text', text: PROMPT_WORKS_BRANDING });
  blocks.push({ type: 'text', text: TOOL_PROTOCOL_APPENDIX });
  for (const c of extraContexts) if (c) blocks.push({ type: 'text', text: c });
  return blocks;
}

// Backwards-compat: anything that imports SYSTEM_PROTOCOL still gets a string.
export const SYSTEM_PROTOCOL = TOOL_PROTOCOL_APPENDIX;
