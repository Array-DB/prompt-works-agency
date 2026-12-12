import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,CapabilityRegistry,KnowledgeBase,augmentKnowledge,ProtocolRegistry,SkillRegistry} from '../src/agency/index.js';
const dir=mkdtempSync(join(tmpdir(),'agency-demo-'));
const kb=new KnowledgeBase(join(dir,'knowledge.db'));
try {
  kb.ingest({source:'architecture.md',content:'Agency uses explicit permission ceilings.'});
  const agency=new Agency();
  const protocols=new ProtocolRegistry();
  protocols.register({id:'research',instructions:'Review evidence and cite sources.'});
  const skills=new SkillRegistry(agency,new CapabilityRegistry(agency),protocols);
  skills.register({id:'research',protocol:'research@1'});
  console.log(JSON.stringify({knowledge:await augmentKnowledge(kb,'permission'),skill:skills.resolve('assistant','research@1')},null,2));
} finally {kb.close();rmSync(dir,{recursive:true,force:true});}
