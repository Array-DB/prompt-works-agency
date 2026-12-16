// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: user-scoped desktop entry, service and private launcher settings.
import {mkdir,lstat,readFile,writeFile,rename,unlink,chmod,realpath} from 'node:fs/promises';
import {isAbsolute,join,dirname,resolve} from 'node:path';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {DESKTOP_SERVICE,RUNTIME_NAME} from './desktop-control.mjs';
const APP_ID='io.promptworks.AgencyStudio';
const MANAGED='PromptWorks Agency Studio desktop launcher';
const marker='# '+MANAGED;
const validPath=value=>typeof value==='string'&&isAbsolute(value)&&!/[\u0000-\u001f\u007f]/.test(value);
function requirePath(value){if(!validPath(value))throw Error('Expected absolute launcher path without control characters');return resolve(value);}
const xdg=(env,key,fallback)=>isAbsolute(env[key]||'')?requirePath(env[key]):fallback;
const shQuote=value=>"'"+value.replaceAll("'","'\\''")+"'";
function desktopString(value){
 return value.replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll('\r','\\r').replaceAll('\t','\\t')
  .replace(/^ +| +$/g,spaces=>'\\s'.repeat(spaces.length));
}
const desktopExec=path=>desktopString('"'+path.replaceAll('%','%%').replace(/["`$\\]/g,'\\$&')+'"');
const systemdArgument=path=>'"'+path.replaceAll('\\','\\\\').replaceAll('"','\\"').replaceAll('%','%%').replaceAll('$',()=> '$$')+'"';

export function desktopInstallPaths(env=process.env,home=homedir()){
 const data=xdg(env,'XDG_DATA_HOME',join(home,'.local','share'));
 const config=xdg(env,'XDG_CONFIG_HOME',join(home,'.config'));
 const state=xdg(env,'XDG_STATE_HOME',join(home,'.local','state'));
 const launcherDir=join(data,'promptworks-studio','launcher');
 const configDir=join(config,'promptworks-studio');
 return {launcherDir,configDir,config:join(configDir,'desktop.json'),state:join(state,'promptworks-studio'),
  open:join(launcherDir,'open-studio'),serviceWrapper:join(launcherDir,'run-studio-service'),icon:join(launcherDir,'agency-studio.png'),
  entry:join(data,'applications',APP_ID+'.desktop'),unit:join(config,'systemd','user',DESKTOP_SERVICE)};
}

async function existing(path){try{return await lstat(path);}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function directory(path,privateDir=false){
 await mkdir(path,{recursive:true,mode:privateDir?0o700:0o755});
 const s=await lstat(path);
 if(!s.isDirectory()||s.isSymbolicLink()||s.uid!==process.getuid()||(privateDir&&(s.mode&0o077)!==0))throw Error('Unsafe launcher directory: '+path);
}
async function readOwned(path){
 const s=await existing(path);
 if(!s)return null;
 if(!s.isFile()||s.isSymbolicLink()||s.uid!==process.getuid()||s.size>2*1024*1024)throw Error('Unsafe launcher file: '+path);
 return readFile(path);
}
async function atomic(path,bytes,mode){
 const tmp=path+'.'+randomUUID()+'.tmp';
 await writeFile(tmp,bytes,{flag:'wx',mode});
 try{await rename(tmp,path);await chmod(path,mode);}
 finally{await unlink(tmp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
}
export function validateDesktopConfig(config){
 if(config?.managedBy!==MANAGED||config.version!==1||!validPath(config.stateDirectory)||
    (config.registry!==null&&!validPath(config.registry))||(config.continuity!==null&&!validPath(config.continuity))||
    (!config.registry&&config.continuity))throw Error('Invalid Studio launcher configuration');
 return config;
}

export function desktopInstallContent({paths,node,root,config,releaseVersion}){
 const launchScript=join(root,'examples','desktop-launcher.mjs');
 const serviceScript=join(root,'examples','desktop-studio-service.mjs');
 const open='#!/bin/sh\n'+marker+'\nexec '+shQuote(node)+' '+shQuote(launchScript)+' "$@"\n';
 const serviceWrapper='#!/bin/sh\n'+marker+'\nexec '+shQuote(node)+' '+shQuote(serviceScript)+' '+shQuote(paths.config)+'\n';
 const exec=desktopExec(paths.open);
 const entry=`${marker}
[Desktop Entry]
Type=Application
Name=PromptWorks Agency Studio
Comment=Open Ground Zerro Agency Studio v${releaseVersion??'unknown'}
Exec=${exec} open
Icon=${desktopString(paths.icon)}
TryExec=${desktopString(paths.open)}
Terminal=false
StartupNotify=false
Categories=Development;
Keywords=PromptWorks;Ground Zerro;Agency Studio;Journals;
Actions=Journals;Stop;

[Desktop Action Journals]
Name=Open Journals
Exec=${exec} journals

[Desktop Action Stop]
Name=Stop Agency Studio
Exec=${exec} stop
`;
 const unit=`${marker}
[Unit]
Description=PromptWorks Ground Zerro Agency Studio (offline)

[Service]
Type=simple
ExecStart=/bin/sh ${systemdArgument(paths.serviceWrapper)}
RuntimeDirectory=${RUNTIME_NAME}
RuntimeDirectoryMode=0700
UMask=0077
NoNewPrivileges=true
Restart=no
TimeoutStopSec=30
StandardOutput=journal
StandardError=journal
`;
 return {open,serviceWrapper,entry,unit,config:JSON.stringify(config,null,2)+'\n'};
}

// No root, autostart, installation of OS packages, or changes to the old CLI
// desktop launcher. Reinstallation preserves private configuration by default.
export async function installStudioLauncher({root,node=process.execPath,env=process.env,home=homedir()}){
 root=requirePath(await realpath(root));node=requirePath(await realpath(node));
 const paths=desktopInstallPaths(env,home);
 for(const p of Object.values(paths))requirePath(p);
 const [icon,previous]=await Promise.all([readFile(join(root,'assets','agency-studio-launcher.png')),readOwned(paths.config)]);
 const old=previous?validateDesktopConfig(JSON.parse(previous.toString('utf8'))):null;
 const explicitRegistry=env.G0_PROJECT_REGISTRY!==undefined;
 const explicitContinuity=env.G0_CONTINUITY_REGISTRY!==undefined;
 const config=validateDesktopConfig({managedBy:MANAGED,version:1,
  stateDirectory:env.G0_STUDIO_STATE_DIR?requirePath(env.G0_STUDIO_STATE_DIR):old?.stateDirectory??paths.state,
  registry:explicitRegistry?(env.G0_PROJECT_REGISTRY?requirePath(env.G0_PROJECT_REGISTRY):null):old?.registry??null,
  continuity:explicitContinuity?(env.G0_CONTINUITY_REGISTRY?requirePath(env.G0_CONTINUITY_REGISTRY):null):explicitRegistry?null:old?.continuity??null});
 const releaseVersion=JSON.parse(await readFile(join(root,'package.json'),'utf8')).version;
 const content=desktopInstallContent({paths,node,root,config,releaseVersion});
 // Refuse to replace an unrelated existing menu item, service or script.
 for(const key of ['open','serviceWrapper','entry','unit']){
  const oldBytes=await readOwned(paths[key]);
  if(oldBytes&&!oldBytes.toString('utf8').includes(marker))throw Error('Unmanaged existing launcher file: '+paths[key]);
 }
 const oldIcon=await readOwned(paths.icon);
 if(oldIcon&&!old&&!oldIcon.equals(icon))throw Error('Unmanaged existing launcher icon');
 for(const p of [paths.launcherDir,paths.configDir,dirname(paths.entry),dirname(paths.unit)])await directory(p,p===paths.configDir);
 await directory(config.stateDirectory,true);
 for(const key of ['open','serviceWrapper','entry','unit','config'])await atomic(paths[key],content[key],key==='config'?0o600:['open','serviceWrapper'].includes(key)?0o755:0o644);
 await atomic(paths.icon,icon,0o644);
 for(const key of ['open','serviceWrapper','entry','unit','config']){
  if(!(await readFile(paths[key])).equals(Buffer.from(content[key])))throw Error('Launcher verification failed: '+paths[key]);
 }
 return {paths,config};
}
