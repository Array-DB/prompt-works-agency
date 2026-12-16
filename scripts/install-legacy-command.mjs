import {mkdirSync,lstatSync,readFileSync,renameSync,writeFileSync,realpathSync,copyFileSync,readlinkSync,symlinkSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,dirname,resolve,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const home=homedir();
const base=join(home,'.local','share','promptworks');
const current=join(base,'current');
const quote=s=>"'"+s.replaceAll("'","'\\''")+"'";
const marker='# PromptWorks LEGACY managed launcher';
function stat(p){try{return lstatSync(p)}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function atomic(p,body){const tmp=p+'.'+randomUUID();writeFileSync(tmp,body,{mode:0o755,flag:'wx'});renameSync(tmp,p);}
if(process.platform==='linux'){
 mkdirSync(base,{recursive:true});
 if(stat(current)&&!stat(current).isSymbolicLink())throw Error('Refusing to replace non-symlink '+current);
 const tmp=current+'.'+randomUUID();symlinkSync(root,tmp);renameSync(tmp,current);
 const body=`#!/bin/sh\n${marker}\nexec ${quote(realpathSync(process.execPath))} ${quote(join(current,'bin','prompt-works.js'))} "$@"\n`;
 let prefix='';try{prefix=execFileSync('npm',['config','get','prefix'],{encoding:'utf8'}).trim()}catch{}
 const dirs=new Set([join(home,'.local','bin'),join(home,'.local','npm','bin')]);
 if(isAbsolute(prefix)&&prefix.startsWith(home+'/'))dirs.add(join(prefix,'bin'));
 for(const d of (process.env.PATH||'').split(':'))if(isAbsolute(d)&&d.startsWith(home+'/')&&stat(join(d,'promptworks-legacy')))dirs.add(d);
 for(const d of dirs){mkdirSync(d,{recursive:true});const p=join(d,'promptworks-legacy');const s=stat(p);if(s){if(!s.isFile()&&!s.isSymbolicLink())throw Error('Refusing to replace '+p);let managed=false;try{managed=!s.isSymbolicLink()&&readFileSync(p,'utf8').includes(marker)}catch{}if(!managed)throw Error('Refusing to overwrite unrelated executable '+p);}atomic(p,body);console.log('LEGACY command: '+p);}
 console.log('Active framework: '+root+' (keep this directory)');
}
