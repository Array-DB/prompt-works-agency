// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {rmSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {localInference} from './local-inference.mjs';
const root=resolve(process.argv[2]);
import {createFoundation} from '../src/agency/index.js';
import {evaluatePlanning} from './verify-planning.mjs';
const weights=process.argv[3]??'qwen.gguf';
const {temp,manager,routes,start,stop}=localInference(root,{weights,maxTokens:900});
let host;
try{
 await start(routes[0]);
 console.log('qwen',createHash('sha256').update(readFileSync(join(root,weights))).digest('hex'));
 host=createFoundation({schemaVersion:1,runtime:{maxDurationMs:90000}},{manager,routing:{routes:[routes[0]]}});
 const result=await evaluatePlanning(host.gateway.run.bind(host.gateway));
 console.log(JSON.stringify(result));
}finally{await host?.close();await stop('qwen');rmSync(temp,{recursive:true,force:true});}
