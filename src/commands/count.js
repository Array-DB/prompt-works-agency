// Token counting: POST /v1/messages/count_tokens
import pc from 'picocolors';

import { messages as messagesApi } from '../api/messages.js';
import { readPromptInput } from './_shared.js';

export async function runCount({ cfg, client, opts, words }) {
  const prompt = await readPromptInput({ words, file: opts.file });
  if (!prompt) throw new Error('no prompt provided.');

  const body = {
    model: cfg.model,
    messages: [{ role: 'user', content: prompt }],
  };
  if (opts.system) body.system = opts.system;

  const res = await messagesApi.countTokens(client, body);
  if (opts.json) {
    process.stdout.write(JSON.stringify(res, null, 2) + '\n');
  } else {
    process.stdout.write(pc.bold(`${res.input_tokens}`) + pc.dim(` input tokens (model: ${cfg.model})\n`));
  }
}
