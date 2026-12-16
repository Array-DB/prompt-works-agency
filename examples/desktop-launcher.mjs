// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: application menu entry point. No terminal and no shell evaluation.
import {execFile,spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {promisify} from 'node:util';
import {DESKTOP_SERVICE,desktopSocketPath,waitForDesktopURL} from '../ground-zerro/desktop-control.mjs';
const exec=promisify(execFile);

async function systemctl(action){
 await exec('/usr/bin/systemctl',['--user',action,DESKTOP_SERVICE],{timeout:15000,maxBuffer:16384});
}
async function notify(message){
 try{await exec('/usr/bin/notify-send',['PromptWorks Agency Studio',message],{timeout:5000});return;}catch{}
 // GNOME sessions without notify-send may have Zenity.
 try{await exec('/usr/bin/zenity',['--error','--title=PromptWorks Agency Studio','--text='+message],{timeout:15000});}catch{}
}
function openBrowser(url){
 return new Promise((resolve,reject)=>{
  const child=spawn('/usr/bin/xdg-open',[url],{stdio:'ignore',detached:true});
  let done=false;
  const finish=error=>{
   if(done)return;done=true;clearTimeout(timer);child.unref();
   if(error)reject(error);else resolve();
  };
  const timer=setTimeout(()=>finish(),1000);
  child.once('error',()=>finish(Error('Default browser could not be opened')));
  child.once('exit',code=>finish(code===0?null:Error('Default browser could not be opened')));
 });
}
async function main(){
 if(process.platform!=='linux'||process.getuid()===0)throw Error('Desktop user required');
 const action=process.argv[2]??'open';
 if(process.argv.length>3||!['open','journals','stop'].includes(action))throw Error('Invalid launcher action');
 if(action==='stop'){await systemctl('stop');return;}
 await systemctl('start'); // existing service is reused; no duplicate PID or port assumptions
 const url=await waitForDesktopURL(desktopSocketPath(),action==='journals'?'journalsPanel':'home');
 const version=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
 const response=await fetch(new URL('/',url),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
 const html=await response.text();
 if(!response.ok||!(html.includes('AGENCY STUDIO · v'+version+'</small>') || /^(?:[0-9]+)<\/small>/.test(html.split('AGENCY STUDIO · v'+version+' · Batch ')[1]??'')))throw Error('Studio release mismatch');
 await openBrowser(url);
}
try{await main();}
catch{
 // Do not log child output, launch codes, URL or bearer credentials.
 const message='Agency Studio could not complete the desktop action. Check the user service: journalctl --user -u '+DESKTOP_SERVICE+' -n 50';
 console.error(message);
 await notify(message);
 process.exitCode=1;
}
