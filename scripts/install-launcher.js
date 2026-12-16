import { accessSync, constants, copyFileSync, mkdirSync, realpathSync, writeFileSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, isAbsolute, join } from 'node:path';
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

// Match the reference window using terminal cells so font scaling still works.
const geometry = '42x45';

function findTerminal(name) {
  for (const directory of (process.env.PATH || '').split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    const path = join(directory, name);
    try {
      accessSync(path, constants.X_OK);
      if (statSync(path).isFile()) return path;
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR', 'EACCES'].includes(error.code)) throw error;
    }
  }
  return null;
}

function desktopLaunch(launcher) {
  const gnomeTerminal = findTerminal('gnome-terminal');
  if (gnomeTerminal) {
    return {
      exec: `${desktopExec(gnomeTerminal)} --window --geometry=${geometry} -- ${desktopExec(launcher)}`,
      terminal: false,
    };
  }
  const xterm = findTerminal('xterm');
  if (xterm) {
    return {
      exec: `${desktopExec(xterm)} -geometry ${geometry} -e ${desktopExec(launcher)}`,
      terminal: false,
    };
  }
  return { exec: desktopExec(launcher), terminal: true };
}

function installLauncher() {
  if (process.platform !== 'linux') return;

  const dataHome = isAbsolute(process.env.XDG_DATA_HOME || '')
    ? process.env.XDG_DATA_HOME : join(homedir(), '.local', 'share');
  const launcher = join(dataHome, 'promptworks-legacy', 'launcher', 'open-chat');
  const icon = join(dirname(launcher), 'prompt-works.png');
  const entry = join(dataHome, 'applications', 'promptworks-legacy.desktop');
  if (/[\u0000-\u001f\u007f]/.test(launcher)) {
    throw new Error('The launcher directory path contains a control character.');
  }

  const node = realpathSync(process.execPath);
  const cli = realpathSync(join(packageRoot, 'bin', 'prompt-works.js'));
  mkdirSync(dirname(launcher), { recursive: true });
  mkdirSync(dirname(entry), { recursive: true });
  copyFileSync(join(packageRoot, 'assets', 'launcher-icon.png'), icon);

  writeLauncherFile(launcher, `#!/bin/sh
cd -- "$HOME" || exit 1
if [ "$#" -eq 0 ]; then
  export PROMPT_WORKS_DESKTOP_CHAT=1
  set -- --in-terminal
fi
exec ${shellArgument(node)} ${shellArgument(cli)} "$@"
`, 0o755);

  const launch = desktopLaunch(launcher);
  writeLauncherFile(entry, `[Desktop Entry]
Type=Application
Name=PromptWorks LEGACY
Comment=Open PromptWorks CLI chat
Exec=${launch.exec}
Icon=${desktopString(icon)}
Terminal=${launch.terminal}
Categories=Development;
Keywords=PromptWorks;CLI;Terminal;
`, 0o644);
  console.log(`PromptWorks launcher installed at ${entry}`);
}

installLauncher();
