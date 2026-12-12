// prompt-works banner — rendered on `prompt-works` with no args, and on chat start.
import pc from 'picocolors';

// "prompt-works" in ANSI Shadow (hand-trimmed).
const LOGO = [
  '                                         _                       _        ',
  '  _ __  _ __ ___  _ __ ___  _ __   ___  ( )_        _  _   _ ___( )_  ___ ',
  " | '_ \\| '__/ _ \\| '_ ` _ \\| '_ \\ / __| | __|      | || | | / _ \\ __|/ __|",
  ' | |_) | | | (_) | | | | | | |_) | (__  | |_ ─ ─ ─ | || |_| | (_) | |_ \\__ \\',
  ' | .__/|_|  \\___/|_| |_| |_| .__/ \\___|  \\__|       \\__,_,_|\\___/ \\__|___/',
  ' |_|                       |_|                                            ',
];

export function banner({ version = '2.4.5', model, user, cwd, auth } = {}) {
  const W = 78;
  const top    = '╭' + '─'.repeat(W - 2) + '╮';
  const bottom = '╰' + '─'.repeat(W - 2) + '╯';
  const pad = (s) => {
    const vis = s.replace(/\x1b\[[0-9;]*m/g, '');
    return s + ' '.repeat(Math.max(0, W - 2 - vis.length));
  };
  const line = (s = '') => '│' + pad(' ' + s) + '│';

  // Auth is a small string like "OAuth (max)" / "API key" / "(none)"
  const authLine = auth?.oauth
    ? pc.green('OAuth (') + pc.cyan(auth.oauth.issued_mode || 'max') + pc.green(')')
    : (auth?.hasApiKey ? pc.green('API key') : pc.red('(none — run `prompt-works login`)'));

  const lines = [
    top,
    line(),
    ...LOGO.map((l) => line(pc.blueBright(l))),
    line(),
    line(pc.bold('prompt-works') + pc.dim(' · Claude CLI template · v' + version)),
    line(pc.dim('browser OAuth · Messages · Batches · Files · Models · Admin')),
    line(),
    line(pc.dim('auth:  ') + authLine),
    line(pc.dim('model: ') + (model ? pc.cyan(model) : pc.dim('(unset)'))),
    line(pc.dim('user:  ') + pc.cyan(user || '(anonymous)')),
    line(pc.dim('cwd:   ') + pc.cyan(cwd || process.cwd())),
    line(),
    line(pc.dim('run ') + pc.yellow('prompt-works login') + pc.dim(' to sign in, or ') + pc.yellow('prompt-works --help')),
    line(),
    bottom,
  ];
  return lines.join('\n');
}
