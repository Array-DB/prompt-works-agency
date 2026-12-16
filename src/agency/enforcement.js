// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import { UsageBudget, ProjectReader } from './security-observability.js';
import { normalizeUsage } from './provider-tools.js';
// Trusted host estimates per inference; unknown usage locks further inference.
export class InferenceBudget {
  #budget; #estimate; #locked=false; #pending=new Set();
  constructor({budget,estimate}) {
    if (!(budget instanceof UsageBudget)||typeof estimate!=='function') throw new TypeError('Invalid inference budget');
    this.#budget=budget; this.#estimate=estimate;
  }
  reserve(request) {
    if(this.#locked)throw new Error('Inference budget locked');
    const quote=this.#estimate(Object.freeze({...request}));
    if(!quote||!Number.isSafeInteger(quote.tokens)||quote.tokens<1)throw new Error('Invalid inference estimate');
    const reservation=Object.freeze({tokens:quote.tokens,microUSD:quote.microUSD});
    this.#budget.reserve(reservation); this.#pending.add(reservation); return reservation;
  }
  settle(reservation,usage) {
    if(!this.#pending.delete(reservation)){this.#locked=true;throw new Error("Unknown inference reservation");}
    const {input,output}=normalizeUsage(usage??{});
    if(input===null||output===null||input>reservation.tokens||output>reservation.tokens-input){this.#locked=true;throw new Error('Unverified or exceeded inference reservation');}
  }
  invalidate(reservation){this.#pending.delete(reservation);this.#locked=true;}
  snapshot(){return {...this.#budget.snapshot(),locked:this.#locked};}
}
// Deliberately fail closed: no implicit local shell fallback. The host supplies
// an independently validated isolation backend; this interface cannot certify it.
export class IsolationGateway {
  #backend;
  constructor({backend}={}){if(backend!==undefined&&typeof backend?.execute!=='function')throw new TypeError('Invalid isolation backend');this.#backend=backend;}
  async execute(request){if(!this.#backend)throw new Error('Isolation backend unavailable');if(!request||typeof request!=='object'||Array.isArray(request))throw new TypeError('Invalid isolation request');request.signal?.throwIfAborted();return this.#backend.execute(request);}
  diagnostics(){return {backendConfigured:!!this.#backend,isolationVerified:false};}
}
export function workspaceReadTool(root,options){
  const reader=new ProjectReader(root,options);
  return Object.freeze({id:'workspace-read',validate:input=>!!input&&typeof input.path==='string'&&Object.keys(input).length===1,execute:input=>reader.read(input.path)});
}
