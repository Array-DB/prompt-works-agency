import React from 'react';
import { Box, Text } from 'ink';
import htm from 'htm';
import { frameWidth } from './Banner.js';

const html = htm.bind(React.createElement);

function Row({ command, description, accent = 'cyan' }) {
  return html`
    <${Box} flexDirection=${frameWidth() < 70 ? 'column' : 'row'}>
      <${Text} color=${accent}>${frameWidth() < 70 ? command : String(command).padEnd(31)}<//>
      <${Text} dimColor>${description}<//>
    <//>
  `;
}

function Section({ title, children }) {
  return html`
    <${Box} flexDirection="column" marginBottom=${1}>
      <${Box}>
        <${Text} color="cyanBright" bold>◆ ${title}<//>
      <//>
      <${Box} flexDirection="column" paddingLeft=${2}>${children}<//>
    <//>
  `;
}

export function HelpPanel({ version, activeProvider, activeModel, fallbackEnabled, fallbackOrder }) {
  const width = frameWidth();
  const inner = Math.max(1, width - 6);
  const rule = '─'.repeat(inner);
  return html`
    <${Box} flexDirection="column" width=${width} paddingX=${1} marginTop=${1}>
      <${Box} borderStyle="round" borderColor="cyanBright" paddingX=${1} flexDirection="column">
        <${Box} flexDirection=${width < 48 ? 'column' : 'row'} justifyContent="space-between">
          <${Text} color="cyanBright" bold>LEGACY · COMMAND CENTER<//>
          <${Text} dimColor>v${version}<//>
        <//>
        <${Text} dimColor>${rule}<//>
        <${Box} flexDirection=${width < 48 ? 'column' : 'row'}>
          <${Text} dimColor>ACTIVE  <//>
          <${Text} color="greenBright" bold>${activeProvider}<//>
          <${Text} dimColor>  ·  <//>
          <${Text} color="cyan">${activeModel}<//>
        <//>
        <${Box} flexDirection=${width < 48 ? 'column' : 'row'}>
          <${Text} dimColor>FAILOVER  <//>
          <${Text} color=${fallbackEnabled ? 'green' : 'yellow'}>${fallbackEnabled ? 'enabled' : 'disabled'}<//>
          <${Text} dimColor>${fallbackEnabled && fallbackOrder ? `  ·  ${fallbackOrder}` : ''}<//>
        <//>
      <//>

      <${Box} flexDirection="column" marginTop=${1}>
        <${Section} title="QUICK START">
          <${Row} command="/settings" description="show Legacy profile and settings" />
          <${Row} command="/journal" description="read configured Obsidian journal" />
          <${Row} command="/team" description="show execution integration status" />
          <${Row} command="/connect codex" description="official Codex browser login" />
          <${Row} command="/connect ollama" description="install/start Ollama, verify Qwen, select it" />
          <${Row} command="/model ollama:<model>" description="switch local model" />
          <${Row} command="/connections" description="live provider health" />
          <${Row} command="/models" description="discover configured models" />
        <//>

        <${Section} title="CHAT & SESSION">
          <${Row} command="/clear" description="new conversation" />
          <${Row} command="/collapse" description="hide visible transcript (Ctrl+R)" />
          <${Row} command="/agent-clean" description="review eligible local inventory moves" />
          <${Row} command="/agent-clean apply" description="confirm exact reviewed moves" />
          <${Row} command="/maintain Order" description="scan and plan a cleanup batch" />
          <${Row} command="/maintain Order apply" description="approve the proposed batch" />
          <${Row} command="/compact" description="summarise older context" />
          <${Row} command="/history" description="last 20 prompts" />
          <${Row} command="/sessions" description="saved sessions" />
          <${Row} command="/resume <id>" description="resume a session" />
          <${Row} command="/status" description="session statistics" />
          <${Row} command="/exit" description="quit" />
        <//>

        <${Section} title="PROVIDERS">
          <${Row} command="/connect claude" description="Claude browser login (Anthropic OAuth)" />
          <${Row} command="/connect chatgpt" description="open browser login with ChatGPT via official Codex OAuth" />
          <${Row} command="/connect openai" description="OpenAI API key" />
          <${Row} command="/connect gemini" description="Google Gemini" />
          <${Row} command="/connect ollama" description="local Qwen/Ollama setup + health check" accent="green" />
          <${Row} command="/connect openrouter" description="OpenRouter" />
        <//>

        <${Section} title="TOOLS & SAFETY">
          <${Row} command="/exec off" description="disable tool execution" />
          <${Row} command="/exec ask" description="ask before shell commands" />
          <${Row} command="/exec allow" description="auto-run allowlisted commands" />
          <${Row} command="/exec yolo" description="unrestricted execution — use carefully" accent="yellow" />
          <${Row} command="/undo [N]" description="undo recent file edits" />
        <//>

        <${Section} title="MEMORY">
          <${Row} command="/memory" description="show persistent SQLite memory" />
          <${Row} command="/remember <fact>" description="save global memory" />
          <${Row} command="/forget <id|all>" description="remove global memory" />
          <${Row} command="/facts add <text>" description="save project memory" />
          <${Row} command="/persona <name>" description="change assistant voice" />
        <//>

        <${Box} borderStyle="round" borderColor="gray" paddingX=${1}>
          <${Text} dimColor>Tip: type <//><${Text} color="cyanBright">?<//><${Text} dimColor> anytime. Local setup is one command: <//><${Text} color="green">/connect ollama<//>
        <//>
      <//>
    <//>
  `;
}
