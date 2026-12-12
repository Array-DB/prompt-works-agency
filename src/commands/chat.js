import React from 'react';
import { render } from 'ink';
import htm from 'htm';

import { App } from '../ui/App.js';
import { loadOAuth } from '../auth/store.js';

const html = htm.bind(React.createElement);

export async function runChat({ cfg, client, opts }) {
  const auth = { oauth: loadOAuth(), hasApiKey: !!cfg.apiKey };
  const element = html`
    <${App}
      cfg=${cfg}
      client=${client}
      auth=${auth}
      exec=${opts.exec || process.env.PROMPT_WORKS_EXEC || 'ask'}
      initialSystem=${opts.system || ''}
      resumeSession=${opts.resume || null}
    />
  `;
  const instance = render(element, { exitOnCtrlC: true });
  await instance.waitUntilExit();
}
