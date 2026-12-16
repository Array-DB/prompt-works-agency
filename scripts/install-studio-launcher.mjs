// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: explicit one-time user installation. Never enables autostart.
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {access} from 'node:fs/promises';
import {constants} from 'node:fs';
import {DESKTOP_SERVICE} from '../ground-zerro/desktop-control.mjs';
import {installStudioLauncher} from '../ground-zerro/desktop-install.mjs';

try{
 if(process.platform!=='linux'||process.getuid()===0)throw Error('Run without sudo from your Manjaro or Ubuntu desktop account.');
 const args=process.argv.slice(2);
 if(args.length>1||(args.length===1&&!['--prepare-only','--restart'].includes(args[0])))throw Error('Usage: npm run install:studio-launcher [-- --prepare-only|--restart]');
 const prepareOnly=args.includes('--prepare-only');
 let restart=false;
 if(!prepareOnly){
  for(const tool of ['/usr/bin/systemctl','/usr/bin/xdg-open'])await access(tool,constants.X_OK);
  const check=spawnSync('/usr/bin/systemctl',['--user','show-environment'],{stdio:'ignore',timeout:5000});
  if(check.status!==0)throw Error('GNOME user systemd session unavailable. Sign in to your desktop and run installation there.');
  const active=spawnSync('/usr/bin/systemctl',['--user','show',DESKTOP_SERVICE,'--property=ActiveState','--value'],{encoding:'utf8',timeout:5000});
  if(['active','activating','deactivating','reloading'].includes((active.stdout??'').trim())){
   if(!args.includes('--restart'))throw Error('Pause the queue and wait for active missions, then run npm run install:studio-launcher -- --restart.');
   const stopped=spawnSync('/usr/bin/systemctl',['--user','stop',DESKTOP_SERVICE],{stdio:'inherit',timeout:60000});
   if(stopped.status!==0)throw Error('Could not stop old Studio service safely.');
   restart=true;
  }
 }
 const root=fileURLToPath(new URL('../',import.meta.url));
 const result=await installStudioLauncher({root});
 if(!prepareOnly){
  const reload=spawnSync('/usr/bin/systemctl',['--user','daemon-reload'],{stdio:'ignore',timeout:10000});
  if(reload.status!==0)throw Error('Launcher files written; systemd user daemon-reload failed. Run systemctl --user daemon-reload in your desktop session.');
  if(restart||args.includes('--restart')){const started=spawnSync('/usr/bin/systemctl',['--user','start',DESKTOP_SERVICE],{stdio:'inherit',timeout:30000});if(started.status!==0)throw Error('Updated launcher installed, but Studio restart failed.');}
 }
 console.log('Agency Studio menu entry: '+result.paths.entry);
 console.log('Verified project directory: '+root);
 console.log('State directory: '+result.config.stateDirectory);
 console.log(prepareOnly?'Files prepared; user service not reloaded.':'Installed. Open the GNOME application menu and search for PromptWorks Agency Studio.');
 console.log('No autostart or root installation. Stop Agency Studio from its application menu action.');
}catch(error){console.error('Studio launcher installation failed:',error.message);process.exitCode=1;}
