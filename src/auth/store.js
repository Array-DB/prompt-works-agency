// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local OAuth storage. Existing plaintext profiles require explicit migration.
// API keys in config and credentials managed by the Codex CLI are separate.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createCipheriv,createDecipheriv,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';

const DIR=path.join(os.homedir(),'.promptworks-legacy');
const FILE=path.join(DIR,'credentials.json');
const FORMAT='promptworks-oauth-v1';
const MAX=1024*1024;
const keyPath=()=>process.env.PROMPT_WORKS_OAUTH_KEY_FILE;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function checkDirectory(create=false){
  if(create)fs.mkdirSync(DIR,{recursive:true,mode:0o700});
  const st=fs.lstatSync(DIR,{throwIfNoEntry:false});
  if(!st)return false;
  if(!st.isDirectory()||(process.getuid&&(st.uid!==process.getuid()||(st.mode&0o022))))
    throw Error('Unsafe credential directory ownership or permissions');
  return true;
}

function readFile(file,key=false){
  const flags=fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK;
  const fd=fs.openSync(file,flags);
  try{
    const st=fs.fstatSync(fd);
    if(!st.isFile()||st.nlink!==1||st.size>(key?32:MAX)||
      (process.getuid&&(st.uid!==process.getuid()||(key&&(st.mode&0o077)))))
      throw Error('Unsafe credential file or key permissions');
    return fs.readFileSync(fd);
  }finally{fs.closeSync(fd);}
}

function loadKey(file){
  if(!file||!path.isAbsolute(file)||path.resolve(file)===FILE)
    throw Error('Set PROMPT_WORKS_OAUTH_KEY_FILE to an absolute, separate private key file');
  const bytes=readFile(file,true);
  if(bytes.length!==32)throw Error('OAuth key must contain exactly 32 random bytes');
  return bytes;
}

function seal(data,key){
  const nonce=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,nonce);
  cipher.setAAD(Buffer.from(FORMAT));
  const body=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);
  return {format:FORMAT,nonce:nonce.toString('base64'),body:body.toString('base64'),tag:cipher.getAuthTag().toString('base64')};
}

function parse(raw){
  try{
    const value=JSON.parse(raw);
    if(object(value))return value;
  }catch{ /* Never expose fragments of a malformed credential file. */ }
  throw Error('Invalid OAuth credential file');
}

function unseal(envelope,key){
  try{
    const bytes=(field,size)=>{
      const value=Buffer.from(envelope[field],'base64');
      if(value.toString('base64')!==envelope[field]||(size&&value.length!==size))throw Error();
      return value;
    };
    if(Object.keys(envelope).length!==4||envelope.format!==FORMAT)throw Error();
    const cipher=createDecipheriv('aes-256-gcm',key,bytes('nonce',12));
    cipher.setAAD(Buffer.from(FORMAT));
    cipher.setAuthTag(bytes('tag',16));
    return parse(Buffer.concat([cipher.update(bytes('body')),cipher.final()]));
  }catch{throw Error('OAuth credential authentication failed');}
}

function read({migration=false}={}){
  if(!checkDirectory()||!fs.lstatSync(FILE,{throwIfNoEntry:false}))return {};
  const data=parse(readFile(FILE));
  if(Object.hasOwn(data,'format'))return unseal(data,loadKey(keyPath()));
  if(Object.hasOwn(data,'body')||Object.hasOwn(data,'nonce')||Object.hasOwn(data,'tag'))
    throw Error('Invalid OAuth envelope');
  if(keyPath()!==undefined&&!migration)throw Error('Run agency credentials encrypt --confirm to migrate existing credentials');
  return data;
}

function write(data,key){
  const raw=JSON.stringify(key?seal(data,key):data);
  if(Buffer.byteLength(raw)>MAX)throw Error('Credential file too large');
  const tmp=path.join(DIR,'.credentials-'+randomUUID());
  const fd=fs.openSync(tmp,'wx',0o600);
  try{
    try{fs.writeFileSync(fd,raw);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    fs.renameSync(tmp,FILE);
    if(process.platform!=='win32'){
      const dir=fs.openSync(DIR,'r');
      try{fs.fsyncSync(dir);}finally{fs.closeSync(dir);}
    }
  }finally{fs.rmSync(tmp,{force:true});}
}

function locked(fn){
  checkDirectory(true);
  const file=path.join(DIR,'oauth-writer.db');
  const fd=fs.openSync(file,fs.constants.O_CREAT|fs.constants.O_RDWR|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK,0o600);
  try {
    const st=fs.fstatSync(fd);
    if(!st.isFile()||st.nlink!==1||(process.getuid&&(st.uid!==process.getuid()||(st.mode&0o077))))
      throw Error('Unsafe OAuth writer lock');
  } finally {fs.closeSync(fd);}
  const db=new DatabaseSync(file);
  try{db.exec('PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');return fn();}
  finally{db.close();}
}

export function protectOAuth({confirm=false,newKeyFile}={}){
  if(confirm!==true)throw Error('Explicit confirmation required');
  return locked(()=>{
    const key=loadKey(keyPath());
    if(newKeyFile!==undefined){
      if(!fs.lstatSync(FILE,{throwIfNoEntry:false})||parse(readFile(FILE)).format!==FORMAT)
        throw Error('Encrypt credentials before rotating the key');
      const data=read();
      const next=loadKey(newKeyFile);
      if(timingSafeEqual(key,next))throw Error('Rotation requires a different key');
      write(data,next);
      return 'OAuth key rotated. Update PROMPT_WORKS_OAUTH_KEY_FILE before the next request.';
    }
    write(read({migration:true}),key);
    return 'OAuth credential encryption enabled.';
  });
}

export function loadOAuth(){return read().oauth??null;}
export function saveOAuth(oauth,{expected}={}){
  if(!object(oauth)||typeof oauth.access_token!=='string'||!oauth.access_token.trim())throw Error('Invalid OAuth token response');
  return locked(()=>{
    const data=read();
    if(expected!==undefined&&(!data.oauth||data.oauth.refresh_token!==expected.refresh_token||
      data.oauth.access_token!==expected.access_token))throw Error('OAuth session changed during refresh');
    data.oauth=oauth;
    write(data,keyPath()===undefined?null:loadKey(keyPath()));
    return oauth;
  });
}
export function clearOAuth(){
  locked(()=>{
    const data=read();
    delete data.oauth;
    write(data,keyPath()===undefined?null:loadKey(keyPath()));
  });
}
export function credentialsPath(){return FILE;}
