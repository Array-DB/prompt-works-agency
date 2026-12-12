// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Standalone CPU benchmark. Dependencies are resolved only from the host setup.
import {createRequire} from 'node:module';
import {mkdtempSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
import {miniLMEmbeddings,createGroundZerro} from '../src/agency/index.js';
const require=createRequire(resolve(process.argv[2],'package.json'));
const runtime=require('onnxruntime-node');
const {Tokenizer}=require('@huggingface/tokenizers');
const directory=mkdtempSync(join(tmpdir(),'real-embeddings-'));
const cases=[
 ['Where do I reset my password?','Use the recovery link on the sign-in screen to change forgotten credentials.'],
 ['Why is my laptop overheating?','Excessive notebook temperatures may indicate a blocked cooling fan.'],
 ['How do I undo a commit?','Git revert creates a change reversing an earlier revision.'],
 ['Can I get a refund?','Returned items are reimbursed to the original payment method.'],
 ['How do I encrypt web traffic?','Install a TLS certificate on the HTTPS server.'],
 ['How should I protect data against disk loss?','Back up files onto a separate drive and test restoration regularly.'],
 ['How do I plant tomatoes?','Sow tomato seeds in warm soil with plenty of sunlight.'],
 ['How do I book a flight?','Airline tickets can be reserved through the airport travel desk.'],
 ['What can speed up SQL queries?','An index can accelerate database lookups.'],
 ['How do I fix a flat tire?','Replace the punctured wheel using a jack and a spare.'],
 ['How do I make bread rise?','Yeast fermentation produces gas in dough.'],
 ['What is the best way to learn piano?','Practice scales on the keyboard with a metronome daily.']
];
let host,embedding;
try{
 embedding=await miniLMEmbeddings({runtime,Tokenizer,modelFile:require.resolve('@xcidos/genesis-memory-model/onnx/model.onnx'),
   tokenizerFile:require.resolve('@xcidos/genesis-memory-model/tokenizer.json')});
 console.log(embedding.id);
 await assert.rejects(embedding.embed('cancel',{signal:AbortSignal.abort()}),{name:'AbortError'});
 const vector=await embedding.embed('a long passage '.repeat(130));
 assert.ok(vector.length===384&&Math.abs(Math.hypot(...vector)-1)<1e-6);
 for(const initial of [true,false]){
   host=await createGroundZerro({schemaVersion:1},{directory,embeddingProvider:embedding});
   if(initial)for(const [i,[,content]] of cases.entries()){
     host.memoryEngine.forAgent('assistant').remember({kind:'episodic',content});
     host.knowledge.ingest({source:'manual-'+i,content});
   }
   let docs=0,memory=0,top3=0;
   for(const [query,target] of cases){
     const hits=await host.knowledge.retrieve(query,{embedding,limit:3});
     const ranked=await host.memoryEngine.search('assistant',{query,hybrid:true,limit:3});
     docs+=Number(hits[0]?.content===target);
     top3+=Number(hits.some(h=>h.content===target));
     memory+=Number(ranked[0]?.content===target);
     if(hits[0]?.content!==target)console.log('miss',query,hits[0]?.source);
   }
   console.log(JSON.stringify({initial,queries:cases.length,docs,memory,top3}));
   assert.ok(docs>=10&&memory>=10&&top3===cases.length);
   await host.close();
 }
}finally{
 await host?.close();await embedding?.close();rmSync(directory,{recursive:true,force:true});
}
await assert.rejects(embedding.embed('closed'),/closed/);
