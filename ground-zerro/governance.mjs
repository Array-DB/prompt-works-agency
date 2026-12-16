// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted host boundary: callers must not expose raw engines to untrusted clients.
import {createHash, timingSafeEqual, randomUUID} from 'node:crypto';
import {mkdir, appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import {integrate} from './integration.mjs';
const digest = value => createHash('sha256').update(value).digest();
const roles = Object.freeze({operator:['integration:run'], reviewer:['capability:review']});
export function createGovernance({directory, principals} = {}) {
  if(typeof directory !== 'string' || !directory.trim() || !Array.isArray(principals) || !principals.length || principals.length > 128) throw new Error('Invalid governance configuration');
  const registry = new Map(), hashes = new Set();
  for(const p of principals) {
    if(typeof p.id !== 'string' || !/^[\w-]{1,64}$/.test(p.id) || registry.has(p.id) || !Object.hasOwn(roles,p.role) || typeof p.tokenHash !== 'string' || !/^[a-f0-9]{64}$/.test(p.tokenHash) || hashes.has(p.tokenHash)) throw new Error('Invalid principal');
    if(p.expiresAt !== undefined && (!Number.isSafeInteger(p.expiresAt) || p.expiresAt <= 0)) throw new Error('Invalid credential expiration');
    if(p.revoked !== undefined && typeof p.revoked !== 'boolean') throw new Error('Invalid revocation state');
    hashes.add(p.tokenHash); registry.set(p.id,{role:p.role,hash:Buffer.from(p.tokenHash,'hex'),expiresAt:p.expiresAt??Infinity,revoked:p.revoked??false});
  }
  async function audit(id, action, decision, requestId) {
    await mkdir(directory,{recursive:true,mode:0o700});
    await appendFile(join(directory,'governance.jsonl'),JSON.stringify({schema:1,at:new Date().toISOString(),requestId,id,action,decision})+'\n',{mode:0o600});
  }
  async function authorize(credentials,action) {
    const id=typeof credentials?.id==='string' && /^[\w-]{1,64}$/.test(credentials.id)?credentials.id:null;
    const p=registry.get(id), token=credentials?.token;
    const allowed=!!(p && !p.revoked && Date.now()<p.expiresAt && typeof token==='string' && token.length>=32 && token.length<=512 && timingSafeEqual(p.hash,digest(token)) && roles[p.role].includes(action));
    const requestId=randomUUID();
    await audit(id,action,allowed?'allowed':'denied',requestId);
    if(!allowed || p.revoked || Date.now()>=p.expiresAt) throw new Error('Authorization denied');
    return {id,requestId};
  }
  return Object.freeze({
    // Trusted host only: never expose this method directly to clients.
    async revoke(id) {
      const p=registry.get(id);
      if(!p) throw new Error('Unknown principal');
      p.revoked=true;
      await audit(id,'credential:revoke','revoked',randomUUID());
    },
    async run(credentials, options) {
      const actor=await authorize(credentials,'integration:run');
      try {const result=await integrate({...options,directory:join(directory,'execution')}); await audit(actor.id,'integration:run',result.status,actor.requestId); return result;}
      catch(e){await audit(actor.id,'integration:run','failed',actor.requestId);throw e;}
    },
    async review(credentials,session,id,reason) {
      const actor=await authorize(credentials,'capability:review');
      try {const result=await session.review(id,{reviewer:actor.id,reason});await audit(actor.id,'capability:review','completed',actor.requestId);return result;}
      catch(e){await audit(actor.id,'capability:review','failed',actor.requestId);throw e;}
    }
  });
}
