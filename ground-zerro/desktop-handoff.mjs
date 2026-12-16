// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: one-use, short-lived desktop handoff. No browser storage or cookies.
// Issue only from the private local desktop control socket.
import {randomBytes} from 'node:crypto';

export function createDesktopHandoff({ttlMs=60000,maxPending=16,clock=Date.now}={}){
 if(!Number.isInteger(ttlMs)||ttlMs<1000||ttlMs>120000||
    !Number.isInteger(maxPending)||maxPending<1||maxPending>64||typeof clock!=='function')throw Error('Invalid desktop handoff limits');
 const pending=new Map();
 function prune(){
  const now=clock();
  for(const [code,expires] of pending)if(expires<=now)pending.delete(code);
 }
 return Object.freeze({
  issue(){
   prune();
   if(pending.size>=maxPending)throw Error('Too many pending desktop launches');
   const code=randomBytes(32).toString('hex');
   pending.set(code,clock()+ttlMs);
   return code;
  },
  redeem(code){
   if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code))return false;
   prune();
   return pending.delete(code);
  },
  clear(){pending.clear();}
 });
}

// Called only for opt-in Studio desktop sessions. Exact local origin, POST,
// and the short-lived credential are all required. No unauthenticated GET,
// redirect, cookie, body, CORS or task/document authority is added here.
export function desktopSessionResponse(req,{port,token,handoff}){
 const origin='http://127.0.0.1:'+port,host='127.0.0.1:'+port;
 if(req.method!=='POST')return {status:405,body:{error:'POST required'}};
 if(req.headers.host!==host||req.headers.origin!==origin||
    (req.headers['sec-fetch-site']!==undefined&&req.headers['sec-fetch-site']!=='same-origin')||
    req.socket.remoteAddress!=='127.0.0.1')return {status:403,body:{error:'Local origin required'}};
 if(req.headers['transfer-encoding']!==undefined||
    (req.headers['content-length']!==undefined&&req.headers['content-length']!=='0'))return {status:400,body:{error:'Body not accepted'}};
 const match=/^Desktop ([a-f0-9]{64})$/.exec(req.headers.authorization??'');
 if(!match||!handoff.redeem(match[1]))return {status:401,body:{error:'Desktop launch expired or invalid'}};
 return {status:200,body:{token}};
}
