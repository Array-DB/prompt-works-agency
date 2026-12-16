// User-scoped deployment. Retains previous releases and never migrates user data.
import {mkdir,cp,rename,readFile,writeFile,lstat,symlink,unlink,rm,realpath} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {desktopInstallPaths} from '../ground-zerro/desktop-install.mjs';
import {inspectDeployment} from './deployment-recovery.mjs';
const source=fileURLToPath(new URL('../',import.meta.url));
const base=join(dirname(desktopInstallPaths().launcherDir),'deployment');
const current=join(base,'current'), previous=join(base,'previous');
const service='promptworks-agency-studio.service';
function run(cmd,args,cwd=source){const r=spawnSync(cmd,args,{cwd,stdio:'inherit'});if(r.status!==0)throw Error(`${cmd} failed (${r.status})`);}
async function target(path){try{const s=await lstat(path);if(!s.isSymbolicLink())throw Error('Expected managed symlink: '+path);const p=await realpath(path);if(dirname(p)!==await realpath(join(base,'releases')))throw Error('Unexpected release target');return p;}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function point(path,to){if(!to){await unlink(path).catch(e=>{if(e.code!=='ENOENT')throw e;});return;}const tmp=path+'.'+randomUUID();await symlink(to,tmp);try{await rename(tmp,path);}finally{await unlink(tmp).catch(()=>{});}}
async function register(root){run(process.execPath,[join(root,'scripts/install-studio-launcher.mjs')],root);}
async function main(){
 if(process.platform!=='linux'||process.getuid()===0)throw Error('Run as your regular Linux desktop user, without sudo.');
 const action=process.argv[2]??'install';if(!['install','rollback','status'].includes(action))throw Error('Expected install, rollback or status');
 await mkdir(base,{recursive:true,mode:0o700});const st=await lstat(base);if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('Unsafe deployment directory');
 const releases=join(base,'releases');await mkdir(releases,{mode:0o700,recursive:true});const rs=await lstat(releases);if(!rs.isDirectory()||rs.uid!==process.getuid()||(rs.mode&0o077))throw Error('Unsafe releases directory');
 if(action==='status'){const report=await inspectDeployment(base);console.log(JSON.stringify(report,null,2));if(report.issues.length)process.exitCode=1;return;}
 const lock=join(base,'lock');await mkdir(lock,{mode:0o700});
 try{
 const old=await target(current),prior=await target(previous);
 let next=prior;
 if(action==='install'){
  const meta=JSON.parse(await readFile(join(source,'release.json'),'utf8'));
  if(!Number.isInteger(meta.batch))throw Error('Invalid release metadata');
  next=join(releases,`batch${meta.batch}-${randomUUID()}`);
  // Copy only packaged source; dependencies are installed afresh before stopping Studio.
  await cp(source,next,{recursive:true,filter:p=>!['node_modules','.git','.env','.npmrc','g0-performance.json','acceptance-gaps.json'].includes(p.split('/').at(-1)) && !p.split('/').at(-1).startsWith('.env.')});
  run('npm',['ci','--omit=dev','--no-audit','--no-fund'],next);
  run(process.execPath,['--check','examples/desktop-studio-service.mjs'],next);
 }
 if(!next)throw Error('No previous managed release available');
 run('/usr/bin/systemctl',['--user','stop',service]);
 try{await register(next);await point(current,next);await point(previous,old);}
 catch(e){if(old){await register(old);await point(current,old);await point(previous,prior);}throw e;}
 console.log('Registered release: '+next);console.log('Open Agency Studio from GNOME. Verify the header before accepting the upgrade.');
 }finally{await rm(lock,{recursive:true});}
}
main().catch(e=>{console.error('Deployment failed: '+e.message);process.exitCode=1;});
