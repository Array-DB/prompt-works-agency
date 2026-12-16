// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local cooperating writers. Keep an authenticated checkpoint outside this
// directory to detect deletion of an otherwise valid tail across restarts.
import {createHmac} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {dirname,resolve} from 'node:path';
import fs from 'node:fs';

const genesis='0'.repeat(64);
const ceiling=16*1024*1024;
const flags=fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK;
function withLock(file,fn){
  fs.mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const lock=file+'.writer.db';
  const lockFd=fs.openSync(lock,fs.constants.O_CREAT|fs.constants.O_RDWR|flags,0o600);
  try {const stat=fs.fstatSync(lockFd);if(!stat.isFile()||stat.nlink!==1)throw Error('Unsafe audit lock');}
  finally {fs.closeSync(lockFd);}
  const db=new DatabaseSync(lock);
  try{
    db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
    const fd=fs.openSync(file,fs.constants.O_CREAT|fs.constants.O_APPEND|fs.constants.O_RDWR|flags,0o600);
    try{
      const stat=fs.fstatSync(fd);
      if(!stat.isFile()||stat.nlink!==1)throw Error('Unsafe audit file');
      return fn(fd,stat.size);
    }finally{fs.closeSync(fd);}
  }finally{db.close();}
}

export class AuditLog {
  #key; #head;
  constructor(path,{key,checkpoint}={}){
    this.path=resolve(path);
    if(key!==undefined){
      if(!Buffer.isBuffer(key)||key.length!==32)throw Error('Audit key must be 32 bytes');
      this.#key=Buffer.from(key);
    }
    if(checkpoint!==undefined){
      if(!this.#key||!Number.isSafeInteger(checkpoint?.count)||checkpoint.count<0||
        typeof checkpoint.mac!=='string'||!/^[a-f0-9]{64}$/.test(checkpoint.mac))
        throw Error('Invalid audit checkpoint');
      this.#head=Object.freeze({count:checkpoint.count,mac:checkpoint.mac});
    }
  }
  #sign(value){
    return createHmac('sha256',this.#key).update('promptworks-audit-v1\0').update(JSON.stringify(value)).digest('hex');
  }
  #scan(fd,size){
    if(!this.#key)throw Error('Audit verification requires a key');
    if(size>ceiling)throw Error('Signed audit segment too large');
    const raw=fs.readFileSync(fd,'utf8');
    const lines=raw.split('\n');
    if(lines.pop()!=='')throw Error('Incomplete audit record');
    let count=0,mac=genesis;
    if(this.#head?.count===0&&this.#head.mac!==genesis)throw Error('Audit checkpoint mismatch');
    for(const line of lines){
      let row;
      try{row=JSON.parse(line);}catch{throw Error('Invalid audit record');}
      if(!row||row.previous!==mac||row.sequence!==++count||JSON.stringify(row)!==line)
        throw Error('Audit chain mismatch');
      const {mac:stored,...value}=row;
      mac=this.#sign(value);
      if(mac!==stored)throw Error('Audit integrity failure');
      if(this.#head?.count===count&&this.#head.mac!==mac)throw Error('Audit checkpoint mismatch');
    }
    if(this.#head&&count<this.#head.count)throw Error('Audit log truncated');
    return Object.freeze({count,mac});
  }
  verify(){
    if(!this.#key)throw Error('Audit verification requires a key');
    return withLock(this.path,(fd,size)=>this.#head=this.#scan(fd,size));
  }
  async record(type,task){
    const value={at:new Date().toISOString(),type,taskId:task.id,agent:task.agent,status:task.status,steps:task.steps.length};
    return withLock(this.path,(fd,size)=>{
      if(this.#key){
        const {count,mac}=this.#scan(fd,size);
        value.sequence=count+1;
        value.previous=mac;
        value.mac=this.#sign(value);
      }else if(size){
        // Do not mix unsigned events into an existing signed segment.
        const first=Buffer.alloc(Math.min(size,4096));
        fs.readSync(fd,first,0,first.length,0);
        const line=first.toString().split('\n')[0];
        let row;
        try{row=JSON.parse(line);}catch{throw Error('Invalid audit segment');}
        if(row?.mac!==undefined||row?.sequence!==undefined)throw Error('Signed audit log requires a key');
      }
      const line=JSON.stringify(value)+'\n';
      if(this.#key&&size+Buffer.byteLength(line)>ceiling)throw Error('Rotate signed audit segment');
      fs.writeFileSync(fd,line);
      fs.fsyncSync(fd);
      if(this.#key)this.#head=Object.freeze({count:value.sequence,mac:value.mac});
    });
  }
}
