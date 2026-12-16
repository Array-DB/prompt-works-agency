// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local, host-owned batches. Neither model output nor saved inventory paths
// independently confer permission to change a file.
import fs from 'node:fs';
import {join,basename,resolve,dirname,parse} from 'node:path';
import {homedir,userInfo} from 'node:os';
import {createHash,randomUUID} from 'node:crypto';
import {maintainOrderDirectory,inventoryCategory,hasProjectMarker} from './maintainOrder.js';

const stat=p=>fs.lstatSync(p,{throwIfNoEntry:false});
const fail=message=>{throw Error(message);};
const checkedName=s=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{N} _().-]{0,159}$/u.test(s)&&
  !/secret|credential|password|token|keyring|\b2fa\b/i.test(s);
const identity=s=>[s.dev,s.ino].join('/');
const digest=data=>createHash('sha256').update(data).digest('hex');
function localHost(home){
  return process.platform==='linux'&&home===homedir()&&home===userInfo().homedir&&
    /^ID=["']?manjaro["']?$/m.test(fs.readFileSync('/etc/os-release','utf8'));
}
function directory(path,dev){
  const s=stat(path);
  if(!s?.isDirectory()||s.dev!==dev||(process.getuid&&s.uid!==process.getuid()))fail('Unsafe directory');
  return identity(s);
}
function fingerprint(path,dev){
  const s=stat(path);
  if(!s?.isFile()||s.dev!==dev||s.nlink!==1||s.size>16*1024*1024||
    (process.getuid&&s.uid!==process.getuid()))fail('Not a standalone regular file');
  const fd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
  try{
    if(identity(fs.fstatSync(fd))!==identity(s))fail('Changed file');
    return [identity(s),s.size,s.mtimeMs,digest(fs.readFileSync(fd))].join(':');
  }finally{fs.closeSync(fd);}
}
function checkArea(path,dev){
  const result=directory(path,dev);
  if(hasProjectMarker(path))fail('Project boundary');
  return result;
}
function inspect(home,source,category,reverse=false){
  if(typeof source!=='string')fail('Invalid source');
  const name=basename(source);
  if(!checkedName(name)||(source!==name&&source!=='Downloads/'+name)||
    !['Documents','Pictures','Videos'].includes(category)||inventoryCategory(name)!==category)
    fail('Unsupported routing');
  const dev=fs.lstatSync(home).dev;
  const from=join(home,source),to=join(home,category,name);
  const parents=[checkArea(home,dev),checkArea(join(home,category),dev)];
  if(source!==name)parents.push(checkArea(join(home,'Downloads'),dev));
  if(!reverse){
    const stem=parse(name).name.toLowerCase();
    for(const dir of [dirname(from),dirname(to)]){
      if(fs.readdirSync(dir).some(peer=>peer!==name&&parse(peer).name.toLowerCase()===stem))
        fail('Possible paired source or sidecar');
    }
  }
  const [origin,target]=reverse?[to,from]:[from,to];
  if(stat(target))fail('Destination occupied');
  return {source,category,origin,target,parents,stamp:fingerprint(origin,dev)};
}
// Read only private, bounded state files through a verified descriptor.
function readState(path,limit){
  const fd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
  try{
    const info=fs.fstatSync(fd);
    if(!info.isFile()||info.nlink!==1||info.size>limit||(info.mode&0o077)||
      (process.getuid&&info.uid!==process.getuid()))fail('Unsafe state file');
    const buffer=Buffer.alloc(info.size+1);
    let offset=0,count;
    while(offset<buffer.length&&(count=fs.readSync(fd,buffer,offset,buffer.length-offset,null))>0)offset+=count;
    if(offset!==info.size||fs.fstatSync(fd).mtimeMs!==info.mtimeMs)fail('Changed state file');
    return buffer.subarray(0,offset);
  }finally{fs.closeSync(fd);}
}
function log(path,event){
  const fd=fs.openSync(path,fs.constants.O_WRONLY|fs.constants.O_APPEND|fs.constants.O_NOFOLLOW);
  try{fs.writeFileSync(fd,JSON.stringify(event)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
}
function move(home,entry,reverse){
  const current=inspect(home,entry.source,entry.category,reverse);
  if(current.stamp!==entry.stamp||current.parents.join()!==entry.parents.join())fail('Changed since review');
  const {origin,target}=current;
  // link fails on collision. A crash between link and unlink leaves two
  // names for the same file. Never auto-replay an unfinished operation.
  fs.linkSync(origin,target);
  try{
    const a=fs.lstatSync(origin),b=fs.lstatSync(target);
    if(identity(a)!==identity(b)||a.nlink!==2||!entry.stamp.startsWith(identity(a)+':'))fail('Identity changed');
    fs.unlinkSync(origin);
    if(fingerprint(target,b.dev)!==entry.stamp)fail('Verification failed');
  }catch{fail('Inspect both paths before retrying');}
}

export class CleanBatch {
  #home; #verify; #plans=new WeakMap();
  constructor({home=homedir(),verifyHost=localHost}={}){
    this.#home=resolve(home);
    this.#verify=verifyHost;
  }
  #root(){
    const home=this.#home;
    if(this.#verify(home)!==true)fail('Local Manjaro home required. No cleanup performed.');
    const dev=fs.lstatSync(home).dev;
    const root=maintainOrderDirectory(home);
    for(const dir of [home,join(home,'.promptworks-legacy'),root])directory(dir,dev);
    return root;
  }
  review(){
    const root=this.#root();
    const file=join(root,'latest.json');
    const info=stat(file);
    if(!info?.isFile()||info.nlink!==1||info.size>16*1024*1024)fail('Run a local inventory first');
    const raw=readState(file,16*1024*1024);
    const report=JSON.parse(raw);
    if(report.home!==this.#home||report.protocol!=='Maintain Order'||!Array.isArray(report.intake)||!Array.isArray(report.duplicates)||report.duplicates.some(g=>!Array.isArray(g?.paths)))fail('Invalid inventory');
    const duplicate=new Set(report.duplicates.flatMap(g=>g.paths));
    const entries=[],targets=new Set(),blocked={Home:0,Downloads:0};
    for(const candidate of report.intake.slice(0,200)){
      if(entries.length>=6)break;
      if(!candidate||typeof candidate!=='object'||typeof candidate.path!=='string')continue;
      const area=candidate.path.startsWith('Downloads/')?'Downloads':'Home';
      if(entries.filter(e=>e.area===area).length>=3)continue;
      if(duplicate.has(candidate.path)){blocked[area]++;continue;}
      try{
        const entry=inspect(this.#home,candidate.path,candidate.category);
        if(targets.has(entry.target)){blocked[area]++;continue;}
        targets.add(entry.target);
        entries.push(Object.freeze({...entry,area,parents:Object.freeze(entry.parents),id:entries.length+1}));
      }catch{ blocked[area]++; /* Unverified candidates are never offered. */ }
    }
    const areas=['Home','Documents','Music','Pictures','Videos','Downloads','Projects'].map(area=>{
      const count=report.areaCounts?.[area];
      const offered=entries.filter(e=>(e.source.startsWith('Downloads/')?'Downloads':'Home')===area).length;
      const reason=area==='Projects'?'manual Git and backup review':area==='Music'?'metadata and playlists require review':
        ['Home','Downloads'].includes(area)?offered+' eligible moves; '+blocked[area]+' inspected candidates blocked':'existing collections require purpose and reference review';
      return area+' • '+(Number.isSafeInteger(count)?count+' files':'rescan for counts')+' • '+reason;
    });
    const plan=Object.freeze({areas:Object.freeze(areas),id:randomUUID(),entries:Object.freeze(entries),generatedAt:report.generatedAt});
    this.#plans.set(plan,{digest:digest(raw),expires:performance.now()+600000});
    return plan;
  }
  apply(plan,{confirm=false,referencesChecked=false}={}){
    if(confirm!==true||referencesChecked!==true)fail('Approval and reference checks required');
    const pending=this.#plans.get(plan);
    if(!pending||!plan.entries.length)fail('Unknown, empty or consumed batch');
    this.#plans.delete(plan);
    const root=this.#root();
    const latest=join(root,'latest.json');
    const info=stat(latest);
    if(performance.now()>pending.expires||!info?.isFile()||info.size>16*1024*1024||digest(readState(latest,16*1024*1024))!==pending.digest)
      fail('Inventory changed or review expired');
    const receipt=join(root,plan.id+'.jsonl');
    fs.writeFileSync(receipt,JSON.stringify({id:plan.id,entries:plan.entries})+'\n',{flag:'wx',mode:0o600,flush:true});
    const outcomes=[];
    for(const entry of plan.entries){
      log(receipt,{id:entry.id,status:'pending'});
      const outcome={id:entry.id,origin:entry.origin,target:entry.target,status:'moved'};
      try{move(this.#home,entry,false);}
      catch(error){outcome.status='blocked';outcome.reason=error.message;}
      log(receipt,outcome);
      outcomes.push(outcome);
    }
    return {receipt,outcomes,moved:outcomes.filter(o=>o.status==='moved').length,bytesReclaimed:0};
  }
  rollback(id,{confirm=false}={}){
    if(confirm!==true||typeof id!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
      fail('Explicit rollback approval and batch ID required');
    const receipt=join(this.#root(),id+'.jsonl');
    const info=stat(receipt);
    if(!info?.isFile()||info.nlink!==1||info.size>65536)fail('Invalid receipt');
    const [batch,...events]=readState(receipt,65536).toString('utf8').trimEnd().split('\n').map(line=>JSON.parse(line));
    if(batch.id!==id||!Array.isArray(batch.entries)||batch.entries.length>6)fail('Invalid receipt');
    const restored=[];
    for(const entry of batch.entries.toReversed()){
      if(events.findLast(event=>event.id===entry.id)?.status!=='moved')continue;
      const verified=inspect(this.#home,entry.source,entry.category,true);
      if(verified.stamp!==entry.stamp||verified.parents.join()!==entry.parents.join())fail('Rollback conflict');
      log(receipt,{id:entry.id,status:'rollback-pending'});
      move(this.#home,entry,true);
      log(receipt,{id:entry.id,status:'restored'});
      restored.push(verified.target);
    }
    return restored;
  }
}
