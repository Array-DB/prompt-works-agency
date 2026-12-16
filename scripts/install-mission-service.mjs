import {mkdir,writeFile,rename,rm,mkdtemp} from 'node:fs/promises';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {daemonRequest} from '../ground-zerro/mission-daemon-client.mjs';
const unit='promptworks-legacy-mission.service';
const ctl=(...args)=>execFileSync('systemctl',['--user',...args],{stdio:'inherit'});
const query=(...args)=>execFileSync('systemctl',['--user',...args],{encoding:'utf8'}).trim();
const dir=join(homedir(),'.config','systemd','user');
const root=join(homedir(),'.local','share','promptworks','current');
const q=s=>'"'+s.replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('%','%%').replaceAll('$','$$')+'"';
if(process.platform!=='linux'||process.getuid()===0)throw Error('Run as your regular Linux desktop user');
if(/[\r\n\\]/.test(root))throw Error('Unsupported home directory characters');
const body=`[Unit]\nDescription=PromptWorks LEGACY mission worker\nStartLimitIntervalSec=60\nStartLimitBurst=3\n[Service]\nType=simple\nWorkingDirectory=${root.replaceAll('%','%%')}\nExecStart=${q(process.execPath)} ${q(join(root,'examples','mission-daemon.mjs'))}\nEnvironment=${q('PATH='+process.env.PATH)}\nEnvironment=PROMPTWORKS_SYSTEMD_OWNER=1\nKillMode=control-group\nRestart=on-failure\nRestartSec=5\nTimeoutStopSec=600\n[Install]\nWantedBy=default.target\n`;
const staging=await mkdtemp(join(tmpdir(),'promptworks-unit-'));
try{await writeFile(join(staging,unit),body);execFileSync('systemd-analyze',['--user','verify',join(staging,unit)],{stdio:'inherit'});}finally{await rm(staging,{recursive:true,force:true});}
let ping;try{ping=await daemonRequest({action:'ping'});}catch(e){if(!['ENOENT','ECONNREFUSED'].includes(e.code))throw e;}
if(ping){const pid=Number(query('show',unit,'--property=MainPID','--value'));if(pid!==ping.pid)throw Error('Detached mission daemon is running. Pause queue, wait for missions, run npm run mission:stop, then retry.');}
await mkdir(dir,{recursive:true});
const path=join(dir,unit),tmp=path+'.'+process.pid;
await writeFile(tmp,body,{mode:0o600,flag:'wx'});await rename(tmp,path);
ctl('daemon-reload');ctl('enable',unit);ctl('restart',unit);
for(let i=0;i<60;i++){try{const p=await daemonRequest({action:'ping'});if(p.pid===Number(query('show',unit,'--property=MainPID','--value'))){ctl('is-active',unit);ctl('is-enabled',unit);console.log('Mission service verified: PID '+p.pid);process.exit(0);}}catch{}await new Promise(r=>setTimeout(r,500));}
throw Error('Mission service did not become ready. Check journalctl --user -u '+unit+' -n 50 --no-pager');
