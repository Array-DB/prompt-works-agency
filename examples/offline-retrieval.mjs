import {createAgency,AgentMemoryStore,MemoryRetriever} from '../src/agency/index.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agency-retrieval-'));
const file=join(dir,'memory.db');
const store=new AgentMemoryStore(createAgency(),{file});
// Deterministic simulated embeddings, not a trained semantic model.
const provider={id:'offline-demo-v1',dimensions:2,embed:async text=>/car|automobile/i.test(text)?[1,0]:[0,1]};
const retriever=new MemoryRetriever({file,provider});
try {
 const memory=store.forAgent('developer');
 memory.remember({kind:'episodic',content:'automobile maintenance'});
 memory.remember({kind:'episodic',content:'banana recipe'});
 console.table((await retriever.search(memory,{query:'car'})).map(({content,similarity,score})=>({content,similarity,score})));
} finally {retriever.close();store.close();rmSync(dir,{recursive:true,force:true});}
