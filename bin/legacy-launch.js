import { spawn } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
export const geometry = '42x45';
export function terminalArgs(name, command) {
  if(name==='gnome-terminal') return ['--window',`--geometry=${geometry}`,'--title=PromptWorks LEGACY','--',...command];
  if(name==='konsole') return ['--separate','--geometry','420x950','-e',...command];
  return ['-geometry',geometry,'-T','PromptWorks LEGACY','-e',...command];
}
export async function launchLegacy() {
  if(process.platform!=='linux'||!(process.env.DISPLAY||process.env.WAYLAND_DISPLAY)||process.env.PROMPT_WORKS_LEGACY_WINDOW==='1') return false;
  const command=[process.execPath,fileURLToPath(new URL('./prompt-works.js',import.meta.url)),'--in-terminal'];
  for(const name of ['gnome-terminal','konsole','xterm']) {
    const executable=(process.env.PATH||'').split(delimiter).filter(p=>p.startsWith('/')).map(p=>join(p,name)).find(p=>{try{accessSync(p,constants.X_OK);return true;}catch{return false;}});
    if(!executable) continue;
    try { await new Promise((resolve,reject)=>{const child=spawn(executable,terminalArgs(name,command),{detached:true,stdio:'ignore',env:{...process.env,PROMPT_WORKS_LEGACY_WINDOW:'1'}});child.once('error',reject);child.once('spawn',()=>{child.unref();resolve();});});return true;}catch{}
  }
  return false;
}
