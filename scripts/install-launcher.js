import { readFileSync, mkdirSync, realpathSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const packageRoot = fileURLToPath(new URL('../', import.meta.url));

function writeLauncherFile(path, contents, mode) {
  const temp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temp, contents, { flag: 'wx', mode });
  try {
    renameSync(temp, path);
  } catch (error) {
    unlinkSync(temp);
    throw error;
  }
}

function shellArgument(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function desktopString(value) {
  return value.replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n').replaceAll('\r', '\\r').replaceAll('\t', '\\t')
    .replace(/^ +| +$/g, (spaces) => '\\s'.repeat(spaces.length));
}

function desktopExec(path) {
  const argument = path.replaceAll('%', '%%').replace(/["`$\\]/g, '\\$&');
  return desktopString(`"${argument}"`);
}

function installLauncher() {
  if (process.platform !== 'linux') return;

  const dataHome = isAbsolute(process.env.XDG_DATA_HOME || '')
    ? process.env.XDG_DATA_HOME : join(homedir(), '.local', 'share');
  const launcher = join(dataHome, 'prompt-works', 'launcher', 'open-chat');
  const icon = join(dirname(launcher), 'prompt-works.png');
  const entry = join(dataHome, 'applications', 'prompt-works.desktop');
  if (/[\u0000-\u001f\u007f]/.test(launcher)) {
    throw new Error('The launcher directory path contains a control character.');
  }

  const node = realpathSync(process.execPath);
  const cli = realpathSync(join(packageRoot, 'bin', 'prompt-works.js'));
  mkdirSync(dirname(launcher), { recursive: true });
  mkdirSync(dirname(entry), { recursive: true });
  writeLauncherFile(icon, readFileSync(join(packageRoot, 'assets', 'launcher-icon.png')), 0o644);

  writeLauncherFile(launcher, `#!/bin/sh
cd -- "$HOME" || exit 1
if [ "$#" -eq 0 ]; then
  set -- chat
fi
exec ${shellArgument(node)} ${shellArgument(cli)} "$@"
`, 0o755);

  writeLauncherFile(entry, `[Desktop Entry]
Type=Application
Name=PromptWorks
Comment=Open PromptWorks CLI chat
Exec=${desktopExec(launcher)}
Icon=${desktopString(icon)}
Terminal=true
Categories=Development;
Keywords=PromptWorks;CLI;Terminal;
`, 0o644);
  console.log(`PromptWorks launcher installed at ${entry}`);
}

installLauncher();
