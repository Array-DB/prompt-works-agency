import {createAgency,AgentMemoryStore,MemoryGovernance} from '../src/agency/index.js';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agency-maintenance-'));
const file=join(dir,'memory.db');
const store=new AgentMemoryStore(createAgency(),{file});
const governance=new MemoryGovernance({file});
try {
  const memory=store.forAgent('developer');
  memory.remember({kind:'episodic',content:'Architecture reviewed.'});
  memory.remember({kind:'episodic',content:'Architecture reviewed.'});
  const plan=governance.preview({scope:'private',owner:'developer',deduplicate:true});
  console.log('Preview:',plan,'Before:',memory.search().length);
  console.log('Applied:',governance.apply(plan,{confirm:true}),'After:',memory.search().length);
} finally {governance.close();store.close();rmSync(dir,{recursive:true,force:true});}
