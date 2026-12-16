import { CleanBatch } from '../protocols/clean-batch.js';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { getMaintainOrderPrompt, saveMaintainOrder } from '../protocols/maintainOrder.js';

const unitName = 'prompt-works-maintain-order';

function systemctl(...args) {
  const result = spawnSync('systemctl', ['--user', ...args], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`systemctl --user ${args[0]} failed. Run this from your Manjaro login session.`);
}

function systemdArgument(path) {
  if (/[\x00-\x1f\x7f]/.test(path)) throw new Error('Unsupported control character in executable path.');
  const escaped = path.replace(/[\\"]/g, '\\$&').replace(/%/g, '%%').replace(/\$/g, '$$$$');
  return `"${escaped}"`;
}

export function installSchedule() {
  const configHome = process.env.XDG_CONFIG_HOME;
  const directory = join(configHome && isAbsolute(configHome) ? configHome : join(homedir(), '.config'), 'systemd', 'user');
  const executable = systemdArgument(process.execPath);
  const cli = systemdArgument(resolve(process.argv[1]));
  const service = `[Unit]
Description=PromptWorks Maintain Order inventory

[Service]
Type=oneshot
UMask=0077
ExecStart=${executable} ${cli} maintain-order run
`;
  const timer = `[Unit]
Description=Run PromptWorks Maintain Order daily

[Timer]
OnCalendar=*-*-* 09:00:00
Persistent=true
Unit=${unitName}.service

[Install]
WantedBy=timers.target
`;
  mkdirSync(directory, { recursive: true });
  for (const path of [join(directory, '..'), directory]) {
    const stat = lstatSync(path);
    if (!stat.isDirectory() || (process.getuid && stat.uid !== process.getuid()) || (stat.mode & 0o022))
      throw new Error(`Unsafe unit directory: ${path}`);
  }
  const units=[['service',service],['timer',timer]];
  // Validate both files before installing either. Never follow a unit symlink.
  for(const [extension,content] of units){
    const path=join(directory,`${unitName}.${extension}`);
    const stat=lstatSync(path,{throwIfNoEntry:false});
    if(stat&&(!stat.isFile()||stat.nlink!==1||readFileSync(path,'utf8')!==content))
      throw Error(`Existing unit differs: ${path}`);
  }
  for (const [extension, content] of units) {
    const path = join(directory, `${unitName}.${extension}`);
    try {
      writeFileSync(path, content, { flag: 'wx', mode: 0o644 });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const stat = lstatSync(path);
      if (!stat.isFile() || stat.nlink !== 1 || readFileSync(path, 'utf8') !== content) throw new Error(`Existing unit differs: ${path}`);
    }
  }

  systemctl('daemon-reload');
  systemctl('enable', '--now', `${unitName}.timer`);
  console.log('Maintain Order scheduled daily at 09:00 local time.');
}

export function registerMaintainOrder(program) {
  const protocol = program.command('maintain-order').description('Maintain Order home inventory and planning checklist');
  protocol.command('run').description('scan locally and save a private inventory report')
    .action((_options, command) => {
      const { path, report } = saveMaintainOrder();
      if (command.optsWithGlobals().json) console.log(JSON.stringify({ path, report }, null, 2));
      else console.log(`Maintain Order saved ${path}\n${report.projects.length} project candidates, ${report.duplicates.length} duplicate groups, ${report.errors.length} scan errors.`);
    });
  protocol.command('rollback <batchId>').description('restore unchanged files from a completed local batch')
    .option('--confirm','approve rollback of the exact recorded moves')
    .action((id,opts)=>console.log(JSON.stringify(new CleanBatch().rollback(id,opts))));
  protocol.command('prompt').description('print the reusable Maintain Order checklist')
    .action(() => process.stdout.write(getMaintainOrderPrompt()));
  protocol.command('schedule').description('enable the daily inventory at 09:00 local time using systemd')
    .action(installSchedule);
  protocol.command('unschedule').description('disable the daily inventory timer')
    .action(() => systemctl('disable', '--now', `${unitName}.timer`));
  protocol.command('schedule-status').description('show the daily inventory timer status')
    .action(() => systemctl('list-timers', '--all', `${unitName}.timer`));
}
