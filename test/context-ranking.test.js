// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {contextEmbeddings,createGroundZerro} from '../src/agency/index.js';

// Domain glossary as independent training material. Queries and records below
// are complete held-out strings, not external model quality evidence.
const corpus=[
 'Compiler diagnostics explain build errors in program source',
 'A syntax failure is detected by the compiler during compilation',
 'Version control records commits and a repository stores revisions',
 'Branches diverge until a merge combines Git histories',
 'SQL databases use transactions to keep tables consistent',
 'Queries on indexed columns accelerate database lookups',
 'TLS certificates enable encrypted HTTPS connections',
 'Certificate renewal before expiry maintains transport security',
 'Containers package applications into portable images',
 'A cluster scheduler places pods on available nodes',
 'A cache retains frequently requested values for faster reads',
 'Eviction removes old cache entries when capacity runs low',
 'Authentication proves identity using a password or passkey',
 'Authorization policies grant permissions to roles',
 'A queue buffers messages for asynchronous consumers',
 'A producer publishes events to a broker for delivery'
];
const cases=[
 ['compiler diagnostics','build errors'],['version control','repository revisions'],
 ['combine histories','merge branches'],['SQL consistency','transactions tables'],
 ['indexed queries','database lookups'],['encrypted connections','TLS HTTPS'],
 ['renewal expiry','transport security'],['portable containers','package images'],
 ['cluster scheduler','pods nodes'],['eviction capacity','old entries'],
 ['prove identity','passkey authentication'],['grant roles','authorization policies'],
 ['asynchronous consumers','queue messages'],['producer delivery','broker events']
];
test('offline semantic ranking across both persistent stores before and after restart',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'ranking-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const embedding=contextEmbeddings(corpus);
 assert.notEqual(embedding.id,contextEmbeddings([...corpus].reverse()).id);
 assert.throws(()=>contextEmbeddings([]));
 assert.throws(()=>embedding.embed('q',{signal:AbortSignal.abort()}),{name:'AbortError'});
 for(const first of [true,false]){
   const g=await createGroundZerro({schemaVersion:1},{directory,embeddingProvider:embedding,manager:{selectStartup:()=> 'mock',parseTarget:()=>({})}});
   try{
     if(first)for(const [,content] of cases){
       g.memoryEngine.forAgent('assistant').remember({kind:'episodic',content});
       g.knowledge.ingest({source:'manual',content});
     }
     let memory=0,docs=0;
     for(const [query,target] of cases){
       const [hit]=await g.memoryEngine.search('assistant',{query,hybrid:true,limit:1});
       const [doc]=await g.knowledge.retrieve(query,{embedding,limit:1});
       memory+=Number(hit?.content===target);
       docs+=Number(doc?.content===target);
     }
     t.diagnostic(JSON.stringify({first,memory,docs,total:cases.length}));
     assert.equal(memory,cases.length);
     assert.equal(docs,cases.length);
   }finally{await g.close();}
 }
});
