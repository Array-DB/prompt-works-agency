import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,mkdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Agency,AgentRuntime,indexProject,searchProject,analyzeDependencies,DeveloperToolkit,scaffoldProject,WorkflowEngine,SnapshotStore} from '../src/agency/index.js';
const fixture=async t=>{const dir=await mkdtemp(join(tmpdir(),'agency-dev-'));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;};
const runtime=()=>new AgentRuntime(new Agency({manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'review complete'})})}}));
test('index excludes hidden and symlink entries and reads declared dependencies',async t=>{const dir=await fixture(t);await writeFile(join(dir,'package.json'),JSON.stringify({dependencies:{example:'1'}}));await writeFile(join(dir,'.env'),'secret');await symlink('/etc/passwd',join(dir,'link.js'));const result=await indexProject(dir);assert.deepEqual(result.files.map(f=>f.path),['package.json']);assert.deepEqual(result.dependencies,['example']);});
test('developer suggestions use tool-free runtime',async()=>{const result=await new DeveloperToolkit(runtime()).analyze('assistant','review','const x=1;');assert.equal(result.status,'completed');assert.equal(result.answer,'review complete');});
test('scaffold requires approval and never overwrites',async t=>{const dir=await fixture(t);await assert.rejects(scaffoldProject(dir,'demo'));const result=await scaffoldProject(dir,'demo',{confirm:true});assert.equal(result.files.length,4);await assert.rejects(scaffoldProject(dir,'demo',{confirm:true}));await assert.rejects(scaffoldProject(dir,'../escape',{confirm:true}));});
const stages=[{id:'review',agent:'assistant',objective:'Review',maxSteps:1,approval:true},{id:'follow-up',agent:'assistant',objective:'Follow up',maxSteps:1,dependsOn:['review']}];
test('workflow denies approval by default and skips dependent stage',async()=>{const {report}=await new WorkflowEngine(runtime()).run(stages);assert.deepEqual(report.stages.map(s=>s.status),['denied','skipped']);assert.equal(report.resources.allocatedSteps,0);});
test('workflow validates budget and dependencies and persists approved report',async t=>{const dir=await fixture(t);const store=new SnapshotStore(dir);const engine=new WorkflowEngine(runtime(),{store});await assert.rejects(engine.run(stages,{maxSteps:1}));await assert.rejects(engine.run([...stages].reverse()));const {report,snapshotId}=await engine.run(stages,{approve:()=>true});assert.equal(report.status,'completed');assert.equal(report.resources.allocatedSteps,2);assert.deepEqual(await store.load(snapshotId),report);});
test('workflow retries failed tasks within reserved ceiling',async()=>{const rt=runtime();let calls=0;rt.run=async(...args)=>{if(++calls===1){args[2].sharedBudget.reserve(1);return {id:'failed',status:'failed',answer:''};}return AgentRuntime.prototype.run.apply(rt,args);};const {report}=await new WorkflowEngine(rt).run([{id:'retry',agent:'assistant',objective:'Review',maxSteps:1,retries:1}],{maxSteps:2});assert.equal(report.status,'completed');assert.equal(report.stages[0].attempts.length,2);assert.equal(report.resources.allocatedSteps,2);});
test('workflow checkpoints attempts and preserves a failed report on gateway exception',async t=>{
  const dir=await fixture(t);const store=new SnapshotStore(join(dir,'reports'));
  const checkpoints=[];const rt=runtime();let calls=0;
  rt.run=async()=>{calls++;throw new Error('gateway unavailable');};
  const engine=new WorkflowEngine(rt,{store,checkpointStore:{save:async value=>checkpoints.push(structuredClone(value))}});
  const {report,snapshotId}=await engine.run([{id:'first',agent:'assistant',objective:'Review',maxSteps:1,retries:2}],{maxSteps:3});
  assert.equal(calls,1);assert.equal(report.status,'failed');assert.equal(checkpoints.length,2);
  assert.equal(checkpoints[1].stages[0].status,'failed');assert.deepEqual(await store.load(snapshotId),report);
});

test('lexical search returns bounded source locations and excludes symlinks',async t=>{
  const dir=await fixture(t);await writeFile(join(dir,'a.js'),'first\nNeedle\nneedle again');
  await symlink(join(dir,'a.js'),join(dir,'link.js'));
  const result=await searchProject(dir,'needle',{maxMatches:1});
  assert.deepEqual(result,{matches:[{path:'a.js',line:2,preview:'Needle'}],truncated:true});
  await assert.rejects(searchProject(dir,''));
});
test('dependency analysis distinguishes declared and locked packages without execution',async t=>{
  const dir=await fixture(t);await writeFile(join(dir,'package.json'),JSON.stringify({dependencies:{example:'^1'},devDependencies:{missing:'2'}}));
  await writeFile(join(dir,'package-lock.json'),JSON.stringify({lockfileVersion:3,packages:{'':{},'node_modules/example':{version:'1.2.0'},'node_modules/transitive':{version:'3'}}}));
  const result=await new DeveloperToolkit(runtime()).dependencies(dir);
  assert.equal(result.direct[0].lockedVersion,'1.2.0');assert.equal(result.lockedPackageCount,2);assert.deepEqual(result.unresolved,['missing']);
  await rm(join(dir,'package-lock.json'));assert.equal((await analyzeDependencies(dir)).lockfileVersion,null);
  await symlink(join(dir,'package.json'),join(dir,'package-lock.json'));await assert.rejects(analyzeDependencies(dir));
});

test('both scaffolds run independently and refuse collisions',async t=>{
  const dir=await fixture(t);
  const {execFileSync}=await import('node:child_process');
  const env={...process.env};
  delete env.NODE_TEST_CONTEXT;
  for(const template of ['python','node']){
    const {root}=await scaffoldProject(dir,template,{template,confirm:true});
    const options={cwd:root,env,encoding:'utf8',stdio:'pipe'};
    if(template==='python'){
      assert.equal(execFileSync('python',['app.py'],options).trim(),'ready');
      execFileSync('python',['-m','unittest','discover','-s','tests'],options);
      await writeFile(join(root,'app.py'),'def main(): return "broken"\n');
      assert.throws(()=>execFileSync('python',['-m','unittest','discover','-s','tests'],options));
    }else assert.match(execFileSync(process.execPath,['--test'],options),/pass 1/);
    await assert.rejects(scaffoldProject(dir,template,{template,confirm:true}),/EEXIST/);
  }
  await assert.rejects(scaffoldProject(dir,'demo',{template:'unknown',confirm:true}),/Unsupported/);
});
test('Composer inventory separates dev, runtime and unresolved platform requirements',async t=>{
  const dir=await fixture(t);
  const save=(file,data)=>writeFile(join(dir,file),JSON.stringify(data));
  await save('composer.json',{require:{php:'^8','a/b':'^1'},'require-dev':{'c/d':'^2'}});
  await save('composer.lock',{packages:[{name:'a/b',version:'1.1.0'}],'packages-dev':[{name:'c/d',version:'2.0.0'}]});
  const result=await new DeveloperToolkit(runtime()).dependencies(dir,{format:'composer'});
  assert.deepEqual(result.unresolved,['php']);
  assert.deepEqual(result.direct.map(d=>d.lockedVersion),[null,'1.1.0','2.0.0']);
  await save('composer.lock',{packages:[{name:'a/b'}]});
  await assert.rejects(analyzeDependencies(dir,{format:'composer'}),/metadata/);
});
test('reject malformed dependency groups, manifests and lock entries',async t=>{
  const dir=await fixture(t);
  for(const pkg of [null,[],{dependencies:'abc'},{dependencies:null},{dependencies:{foo:3}}]){
    await writeFile(join(dir,'package.json'),JSON.stringify(pkg));
    await assert.rejects(analyzeDependencies(dir),/metadata/);
  }
  await writeFile(join(dir,'package.json'),'{}');
  for(const packages of [[],{'node_modules/x':null},{'node_modules/x':{version:123}}]){
    await writeFile(join(dir,'package-lock.json'),JSON.stringify({lockfileVersion:3,packages}));
    await assert.rejects(analyzeDependencies(dir),/metadata|lockfile/);
  }
});
