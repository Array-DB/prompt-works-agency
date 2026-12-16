// File operations for v1.2: write content, run sed dry-run, manage undo.
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const UNDO_DIR = path.join(os.homedir(), '.promptworks-legacy', 'undo');

function syncDirectory(dir) {
  if(process.platform==='win32')return;
  const fd=fs.openSync(dir,'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

function readCurrent(file) {
  const stat=fs.lstatSync(file,{throwIfNoEntry:false});
  if(!stat)return null;
  if(!stat.isFile())throw Error('Expected regular file');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
  try {
    const opened=fs.fstatSync(fd);
    if(!opened.isFile()||opened.dev!==stat.dev||opened.ino!==stat.ino)throw Error('Edit target changed');
    return fs.readFileSync(fd,'utf8');
  } finally {fs.closeSync(fd);}
}

// Stage in the destination directory. Only a complete, flushed file is published.
function replace(file,text,mode) {
  const dir=path.dirname(file);
  const tmp=path.join(dir,'.pw-'+randomUUID());
  const fd=fs.openSync(tmp,'wx',0o600);
  try {
    try {
      fs.writeFileSync(fd,text,'utf8');
      if(mode!==undefined)fs.fchmodSync(fd,mode&0o777);
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    fs.renameSync(tmp,file);
    syncDirectory(dir);
  } finally { fs.rmSync(tmp,{force:true}); }
}

// A per-user SQLite writer lock serializes cooperating CLI processes. A crash
// releases it automatically. Record intent before publishing either direction.
const pending=path.join(UNDO_DIR,'pending.json');
function settle() {
  const raw=readCurrent(pending);
  if(raw===null)return;
  const {name,snap,undo}=JSON.parse(raw);
  if(typeof name!=='string'||path.basename(name)!==name||!name.endsWith('.undo'))
    throw Error('Invalid undo intent');
  const current=readCurrent(snap.path);
  const file=path.join(UNDO_DIR,name);
  if(current===(undo?snap.before:snap.after)){
    if(undo)fs.rmSync(file,{force:true});
    else replace(file,JSON.stringify(snap));
    syncDirectory(UNDO_DIR);
  }else if(current!==(undo?snap.after:snap.before)){
    throw Error('Undo conflict: interrupted edit changed externally');
  }
  fs.unlinkSync(pending);
  syncDirectory(UNDO_DIR);
}

function locked(fn) {
  fs.mkdirSync(UNDO_DIR,{recursive:true,mode:0o700});
  if(!fs.lstatSync(UNDO_DIR).isDirectory())throw Error('Unsafe undo directory');
  const lock=path.join(UNDO_DIR,'writer.db');
  fs.closeSync(fs.openSync(lock,fs.constants.O_CREAT|fs.constants.O_RDWR|fs.constants.O_NOFOLLOW,0o600));
  const db=new DatabaseSync(lock);
  try {
    db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
    settle();
    const latest=fs.readdirSync(UNDO_DIR).filter(f=>f.endsWith('.undo')).sort().at(-1);
    return fn(latest);
  } finally {db.close();}
}

export function writeAtomic(absPath,newContent,{capture=true,expected}={}) {
  if(typeof newContent!=='string')throw new TypeError('Expected text content');
  absPath=path.resolve(absPath);
  const commit=latest=>{
    const before=readCurrent(absPath);
    if(expected!==undefined&&expected!==before)throw Error('Edit conflict: file changed');
    const mode=fs.lstatSync(absPath,{throwIfNoEntry:false})?.mode;
    fs.mkdirSync(path.dirname(absPath),{recursive:true});
    if(capture){
      const sequence=BigInt(/^v2-(\d+)\.undo$/.exec(latest??'')?.[1]??0)+1n;
      const name='v2-'+String(sequence).padStart(24,'0')+'.undo';
      const snap={path:absPath,before,after:newContent};
      replace(pending,JSON.stringify({name,snap,undo:false}));
    }
    replace(absPath,newContent,mode);
    if(capture)settle();
    return {wroteBytes:Buffer.byteLength(newContent,'utf8')};
  };
  return capture?locked(commit):commit();
}

// Dry-run a sed expression: copy the file to /tmp, sed it there, return new content.
// Returns null if sed fails so caller can fall through to running the real command.
export function sedDryRun(expr, originalContent) {
  // Use sed without -i, fed by stdin; whatever it writes to stdout is the result.
  // The expr should NOT contain -i flags by the time we get here.
  const cleanExpr = expr.replace(/^-[a-zE]*i[a-zE]*\b\S*\s+/, '');
  const r = spawnSync('sed', ['--sandbox', '-e', cleanExpr], {
    input: originalContent, encoding: 'utf8', timeout: 5000,
  });
  if (r.error || r.status !== 0) return null;
  return r.stdout;
}

export function popUndo() {
  if(!fs.existsSync(UNDO_DIR))return null;
  return locked(name=>{
    if(!name)return null;
    const snap=JSON.parse(readCurrent(path.join(UNDO_DIR,name)));
    if(typeof snap.after!=='string'||readCurrent(snap.path)!==snap.after)
      throw Error('Undo conflict: file changed');
    replace(pending,JSON.stringify({name,snap,undo:true}));
    if(snap.before===null){
      fs.unlinkSync(snap.path);
      syncDirectory(path.dirname(snap.path));
    }else writeAtomic(snap.path,snap.before,{capture:false,expected:snap.after});
    settle();
    return snap;
  });
}
