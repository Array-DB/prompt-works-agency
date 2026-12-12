import { createAgency, AgentMemoryStore } from '../src/agency/index.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'ground-zerro-'));
const file = join(dir, 'memory.db');
let store;
try {
  store = new AgentMemoryStore(createAgency(), {file});
  store.forAgent('developer').remember({kind:'episodic',content:'Architecture review completed.'});
  store.close(); store = undefined;
  store = new AgentMemoryStore(createAgency(), {file});
  console.log(JSON.stringify({restored:store.forAgent('developer').search({query:'architecture'}), otherAgent:store.forAgent('reviewer').search()},null,2));
} finally { store?.close(); rmSync(dir,{recursive:true,force:true}); }
