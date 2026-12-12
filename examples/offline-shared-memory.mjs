import { createAgency, AgentTeams, SharedMemoryStore } from '../src/agency/index.js';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'agency-shared-demo-'));
const teams=new AgentTeams(createAgency());
teams.register({id:'ground-zerro',members:[{agent:'developer',role:'writer'},{agent:'reviewer',role:'reader'}]});
const store=new SharedMemoryStore(teams,{file:join(dir,'memory.db')});
try {
  store.grant('ground-zerro','developer',{write:true});
  store.grant('ground-zerro','reviewer',{read:true});
  store.forMember('ground-zerro','developer').remember({content:'Architecture review completed.',source:'Offline demonstration'});
  const reader=store.forMember('ground-zerro','reviewer');
  console.log(reader.search());
  store.revoke('ground-zerro','reviewer');
  try {reader.search(); throw new Error('Revocation failed');} catch(error) {if(error.message!=='Shared memory permission denied') throw error; console.log('Revocation enforced');}
} finally {store.close();rmSync(dir,{recursive:true,force:true});}
