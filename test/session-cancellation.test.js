import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,symlinkSync,writeFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {createResearchStudio,createAgencyClient} from '../src/agency/index.js';
import {ProviderManager} from '../src/providers/manager.js';
import {OpenAICompatibleProvider} from '../src/providers/openai-compatible.js';

function directory(t){
  const root=mkdtempSync(join(tmpdir(),'local-agency-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}

test('session restart preserves conversation and rejects redirects, collisions and traversal',t=>{
  const root=directory(t);
  const run=script=>execFileSync(process.execPath,['--input-type=module','-e',
    "import * as session from './src/engine/context.js';import assert from 'node:assert/strict';"+script],
    {env:{...process.env,HOME:root,USERPROFILE:root}});
  run(`assert.notEqual(session.makeSessionId(),session.makeSessionId());
      session.saveSession('20251231-235959',{history:['first','second']});`);
  const file=join(root,'.prompt-works','sessions','20251231-235959.json');
  if(process.platform!=='win32')assert.equal(statSync(file).mode&0o777,0o600);
  writeFileSync(join(root,'outside.json'),'{}');
  symlinkSync(join(root,'outside.json'),join(root,'.prompt-works','sessions','alias.json'));
  run(`assert.deepEqual(session.loadSession('20251231-235959').history,['first','second']);
       assert.equal(session.listSessions().length,1);
       assert.throws(()=>session.loadSession('alias'),/Unsafe/);
       assert.throws(()=>session.saveSession('../../outside',{}),/Invalid/);
       assert.equal(session.loadSession('missing'),null);`);
});

test('SDK cancellation closes loopback inference, prevents fallback and correlates traces across restart',{timeout:10000},async t=>{
  const root=directory(t);
  const started=Promise.withResolvers(),disconnected=Promise.withResolvers();
  let calls=0;
  const server=createServer((req,res)=>{
    calls++;
    res.on('close',disconnected.resolve);
    req.resume();
    started.resolve();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const manager=Object.create(ProviderManager.prototype);
  const adapter=new OpenAICompatibleProvider({id:'ollama',baseUrl:'http://127.0.0.1:'+server.address().port,model:'fixture'});
  manager.active='ollama';
  manager.cfg={fallbackEnabled:true,fallbackOrder:['second']};
  manager.providers=new Map([['ollama',adapter],['second',adapter]]);
  const token=crypto.randomUUID();
  const open=()=>createResearchStudio({schemaVersion:1},{directory:root,manager,token});
  let host=await open();
  t.after(async()=>{await host.server.close().catch(()=>{});await host.close();});
  const {port}=await host.server.listen();
  const api=createAgencyClient({baseUrl:'http://127.0.0.1:'+port,token});
  const job=await api.submit('assistant','sensitive objective');
  await started.promise;
  await api.cancel(job.id);
  await disconnected.promise;
  await host.server.close();
  await host.close();
  host=await open();
  const events=host.traces.list().filter(e=>e.correlationId===job.id);
  assert.deepEqual(events.map(e=>e.type),['started','finished']);
  assert.equal(events.at(-1).status,'cancelled');
  assert.equal(events[0].taskId,host.queue.get(job.id).result.id);
  assert.doesNotMatch(JSON.stringify(events),/sensitive objective/);
  assert.equal(calls,1);
});
