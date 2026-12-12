// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Local real-model test: SDK -> Studio documents -> governed agent -> citations.
import {rmSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {localInference} from './local-inference.mjs';
import {createResearchStudio,createAgencyClient} from '../src/agency/index.js';
const {temp,manager,routes,start,stop}=localInference(resolve(process.argv[2]),{weights:'larger.gguf',maxTokens:300});
const token=randomBytes(32).toString('hex');
let studio;
try{
 await start(routes[0]);
 studio=await createResearchStudio({schemaVersion:1,runtime:{maxDurationMs:90000}},{manager,directory:join(temp,'studio'),token,knowledgeAccess:true,routing:{routes:[routes[0]]}});
 const {port}=await studio.server.listen();
 const client=createAgencyClient({baseUrl:'http://127.0.0.1:'+port,token});
 const {id}=await client.ingest('logistics','The Zephyr shipment is stored in locker 4731.');
 await client.ingest('unrelated','The Orion shipment is stored in locker 9002.');
 const hits=await client.search('Zephyr');
 assert.equal(hits[0].documentId,id);
 const result=await studio.groundZerro.runWithKnowledge('assistant',
   'Where is the Zephyr shipment stored? Answer with the locker number and the exact citation string from the source. Return JSON with type finish and answer.',
   {requireCitations:true,retrieval:{limit:2},maxSteps:1,maxDurationMs:60000});
 console.log(result.report.status,result.report.answer);
 assert.equal(result.report.status,'completed');
 assert.match(result.report.answer,/4731/);
 assert.doesNotMatch(result.report.answer,/9002/);
 assert.equal(result.citations[0].documentId,id);
 await client.removeDocument(id);
 assert.throws(()=>studio.groundZerro.knowledge.citations(result.report.answer,result.sources),/stale/);
 console.log('verified fact, source, deletion and stale citation denial');
}finally{
 await studio?.close();
 await stop('qwen');
 rmSync(temp,{recursive:true,force:true});
}
