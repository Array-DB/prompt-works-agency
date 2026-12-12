// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {createGroundZerro,parseAgentDefinition,parseWorkflowYAML,DelegationEngine} from '../src/agency/index.js';

const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"ok"}'})};
const team={id:'review',members:[{agent:'assistant',role:'owner'},{agent:'reviewer',role:'worker'}]};
const profile='id: analyst\nrole: analyst\ninstructions: |\n  Read material.\n  Cite sources.\ntools: []';
const confirm={confirm:true};
function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),'durable-agents-'));
  let host;
  t.after(async()=>{await host?.close();rmSync(directory,{recursive:true,force:true});});
  return {directory,async open(opts={}){
    await host?.close();
    host=await createGroundZerro({schemaVersion:1},{directory,manager,...opts});
    return host;
  }};
}

test('multiline YAML and JSON share a tool-free identity contract and persist through approval',async t=>{
  const f=fixture(t);
  const a=parseAgentDefinition(profile,{format:'yaml'});
  assert.deepEqual(parseAgentDefinition(JSON.stringify(a)),a);
  for(const bad of ['\nid: other','\npermission: true','\nrole: *a','\n__proto__: invalid'])
    assert.throws(()=>parseAgentDefinition(profile+bad,{format:'yaml'}));
  const host=await f.open();
  const proposal=host.agents.submit('assistant',a);
  host.agents.approve(proposal.id,confirm);
  const next=await f.open();
  assert.equal(next.foundation.agency.agents.get('analyst').role,'analyst');
  assert.equal((await next.foundation.gateway.run('analyst','read')).status,'completed');
  assert.throws(()=>next.agents.approve(proposal.id,confirm));
  assert.equal(next.agents.lineage('analyst').length,1);
});

test('YAML block sequences and conditional dependencies run under Foundation',async t=>{
  const host=await fixture(t).open();
  const yaml='- id: one\n  agent: assistant\n  objective: >\n    Read\n    this\n  maxSteps: 1\n- id: two\n  agent: reviewer\n  objective: Check\n  maxSteps: 1\n  dependsOn:\n    - one';
  const stages=parseWorkflowYAML(yaml);
  assert.equal((await host.foundation.services.workflows.run(stages)).report.status,'completed');
  for(const tail of ['\n  unexpected: true','\n  when: *unknown','\n  maxSteps: 2','\n---\n[]'])
    assert.throws(()=>parseWorkflowYAML(yaml+tail));
});

test('lost approval acknowledgement reconciles only with matching lifecycle receipt',async t=>{
  const f=fixture(t);
  const host=await f.open();
  const directory=host.agents;
  const p=directory.submit('assistant',parseAgentDefinition(profile,{format:'yaml'}));
  const db=new DatabaseSync(join(f.directory,'directory.db'));
  db.exec("CREATE TRIGGER lose_ack BEFORE UPDATE ON proposals WHEN NEW.state='approved' BEGIN SELECT RAISE(ABORT,'lost acknowledgement'); END");
  assert.throws(()=>directory.approve(p.id,confirm),/lost acknowledgement/);
  db.exec('DROP TRIGGER lose_ack');db.close();
  const next=await f.open();
  assert.throws(()=>next.agents.reconcile(p.id));
  assert.equal(next.agents.reconcile(p.id,confirm).state,'approved');
  const unrelated=next.agents.submit('assistant',{id:'analyst',instructions:'other'});
  assert.throws(()=>next.agents.approve(unrelated.id,confirm));
  assert.throws(()=>next.agents.reconcile(unrelated.id,confirm),/receipt/);
});

test('persistent team identity, scoped acknowledgement and default-deny grants after restart',async t=>{
  const f=fixture(t);
  const first=await f.open();
  first.foundation.services.teams.register(team);
  first.memoryEngine.shared.grant('review','assistant',{read:true,write:true});
  first.memoryEngine.forMember('review','assistant').remember({content:'record',source:'host'});
  const key=first.agents.send('assistant','reviewer','review material');
  const next=await f.open();
  assert.deepEqual(next.foundation.services.teams.get('review'),team);
  assert.throws(()=>next.foundation.services.teams.register({...team,members:team.members.slice(1)}));
  assert.throws(()=>next.memoryEngine.forMember('review','assistant').search(),/denied/);
  assert.equal(next.agents.acknowledge('assistant',key,confirm),false);
  assert.equal(next.agents.inbox('reviewer')[0].body,'review material');
  assert.throws(()=>next.agents.acknowledge('reviewer',key));
  assert.equal(next.agents.acknowledge('reviewer',key,confirm),true);
  assert.deepEqual((await f.open()).agents.inbox('reviewer'),[]);
});

test('revoke and regrant while embedding invalidates the old read',async t=>{
  const gate=Promise.withResolvers();
  const host=await fixture(t).open({embeddingProvider:{id:'local',dimensions:2,embed:()=>gate.promise}});
  host.foundation.services.teams.register(team);
  const m=host.memoryEngine;
  m.shared.grant('review','assistant',{read:true,write:true});
  m.forMember('review','assistant').remember({content:'record',source:'host'});
  const pending=m.search('assistant',{team:'review',query:'record',hybrid:true});
  m.shared.revoke('review','assistant');
  m.shared.grant('review','assistant',{read:true});
  gate.resolve([1,0]);
  await assert.rejects(pending,/grant changed/);
});

test('delegating parent suspended during inference cannot obtain late output',async t=>{
  const gate=Promise.withResolvers(),started=Promise.withResolvers();
  const host=await fixture(t).open({manager:{...manager,complete:()=>{started.resolve();return gate.promise;}}});
  const engine=new DelegationEngine(host.foundation.gateway,team);
  const spec={from:'assistant',to:'reviewer',objective:'review'};
  const pending=engine.execute(engine.assign(spec).id);
  await started.promise;
  host.foundation.services.lifecycle.transition('assistant','suspended');
  gate.resolve(await manager.complete());
  const result=await pending;
  assert.equal(result.status,'failed');
  assert.equal(result.task,undefined);
  assert.throws(()=>engine.assign(spec),/denied/);
});

test('second process cannot take ownership while a host is alive',async t=>{
  const f=fixture(t);
  const host=await f.open();
  const script="import {createGroundZerro} from './src/agency/index.js';const h=await createGroundZerro({schemaVersion:1},{directory:process.argv[1]});await h.close()";
  const probe=()=>spawnSync(process.execPath,['--input-type=module','-e',script,f.directory],{encoding:'utf8',timeout:8000});
  const busy=probe();
  assert.match(busy.stderr,/already in use/);
  await host.close();
  assert.equal(probe().status,0);
});
