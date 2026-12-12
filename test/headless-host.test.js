import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createGroundZerro} from '../src/agency/index.js';
import {DatabaseSync} from 'node:sqlite';

test('real CLI uses Foundation limits, persists audit and checkpoints, enforces suspension and stops on SIGINT',{timeout:20000},async t=>{
  const root=mkdtempSync(join(tmpdir(),'headless-'));
  const gotRequest=Promise.withResolvers();
  let calls=0;
  const server=createServer((req,res)=>{
    calls++;
    req.resume();
    if(calls===3){gotRequest.resolve();return;}
    const action=calls===1?{type:'finish',answer:'done'}:{type:'tool',id:'shell',input:{}};
    res.end(JSON.stringify({message:{content:JSON.stringify(action)}}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();rmSync(root,{recursive:true,force:true});});
  const config={schemaVersion:1,runtime:{maxSteps:1},audit:{enabled:true,path:'audit.jsonl'},persistence:{enabled:true,directory:'tasks'}};
  writeFileSync(join(root,'host.json'),JSON.stringify(config));
  function run(agent){
    const child=spawn(process.execPath,[resolve('bin/prompt-works.js'),'--provider','ollama','agents','task',agent,'private input','--config','host.json','--research-dir','research'],{
      cwd:root,env:{...process.env,HOME:root,USERPROFILE:root,PROVIDER_FALLBACK_ENABLED:'false',OLLAMA_BASE_URL:'http://127.0.0.1:'+server.address().port}
    });
    let out='',err='';
    child.stdout.on('data',v=>out+=v);
    child.stderr.on('data',v=>err+=v);
    return {child,done:once(child,'close').then(([code])=>({code,out,err}))};
  }
  const first=await run('assistant').done;
  assert.equal(first.code,0,first.err);
  const completed=JSON.parse(first.out);
  assert.equal(completed.answer,'done');
  assert.deepEqual(JSON.parse(readFileSync(join(root,'tasks',completed.id+'.json'))),completed);
  assert.doesNotMatch(readFileSync(join(root,'audit.jsonl'),'utf8'),/private input/);
  const denied=await run('assistant').done;
  assert.equal(denied.code,1);
  assert.match(JSON.parse(denied.out).error,/permission denied/);
  const host=await createGroundZerro({schemaVersion:1},{directory:join(root,'research')});
  host.foundation.services.lifecycle.transition('reviewer','suspended');
  await host.close();
  assert.equal((await run('reviewer').done).code,1);
  assert.equal(calls,2);
  const pending=run('assistant');
  await gotRequest.promise;
  pending.child.kill('SIGINT');
  const stopped=await pending.done;
  assert.equal(stopped.code,130);
  assert.equal(JSON.parse(stopped.out).status,'cancelled');
  assert.equal(calls,3);
});

test('one-slot interrupted queue can recover once and retain only confirmed history',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'queue-recovery-'));
  const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:'{"type":"finish","answer":"ok"}'})};
  const open=()=>createGroundZerro({schemaVersion:1},{directory,manager,queue:{capacity:1,concurrency:1}});
  let host=await open();
  t.after(async()=>{await host.close();rmSync(directory,{recursive:true,force:true});});
  await host.close();
  const db=new DatabaseSync(join(directory,'tasks.db'));
  db.exec("INSERT INTO durable_jobs VALUES('old','assistant','review','running',NULL,NULL)");
  db.close();
  host=await open();
  const {queue}=host.foundation;
  assert.deepEqual(queue.prune({keep:0,confirm:true}).ids,[]);
  const job=queue.retry('old',{confirm:true});
  assert.throws(()=>queue.retry('old',{confirm:true}));
  for(let n=0;n<100&&queue.get(job.id).status==='running';n++)await new Promise(r=>setTimeout(r,5));
  assert.equal(queue.get(job.id).status,'completed');
  assert.equal(queue.prune({keep:0}).deleted,0);
  assert.equal(queue.prune({keep:0,confirm:true}).deleted,2);
  assert.deepEqual(queue.list(),[]);
});
