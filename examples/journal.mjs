// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Isolated demonstration. No credentials or external provider calls.
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {createGroundZerro} from '../src/agency/index.js';
const directory=await mkdtemp(join(tmpdir(),'agency-demo-'));
const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({
  text:JSON.stringify({type:'finish',answer:'offline response'})
})};
let host;
try {
  host=await createGroundZerro({schemaVersion:1},{directory,manager,memoryKey:randomBytes(32)});
  const {journal}=host.foundation.services;
  const auth={actor:'demo-operator',confirm:true};
  const key=journal.schedule(`- id: review
  agent: assistant
  maxSteps: 1
  objective: Review sample`,auth);
  await journal.dispatch(auth);
  console.log(journal.inspect(key));
} finally {
  await host?.close();
  await rm(directory,{force:true,recursive:true});
}
