import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,symlinkSync,existsSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createFoundation} from '../src/agency/index.js';

function setup(t){
  const root=mkdtempSync(join(tmpdir(),'edit-project-'));
  const host=createFoundation({schemaVersion:1});
  t.after(async()=>{await host.close();rmSync(root,{recursive:true,force:true});});
  execFileSync('git',['init','-q'],{cwd:root});
  mkdirSync(join(root,'src'));
  writeFileSync(join(root,'src','math.mjs'),'export function sum(a,b){return a+b;}\n');
  return {root,editor:host.services.developer.openProject(root)};
}
test('compiler diagnosis, approved repair, recheck and undo on a Git project',async t=>{
  const {root,editor}=setup(t);
  const bad='export function double(value: number) { return valu * 2; }';
  writeFileSync(join(root,'bad.ts'),bad);
  const [issue]=editor.review('bad.ts');
  assert.equal(issue.code,2552);
  assert.equal(issue.line,1);
  const plan=issue.fixes[0].plan;
  assert.throws(()=>editor.apply(plan),/confirmation/);
  assert.throws(()=>editor.apply({...plan},{confirm:true}),/Original/);
  assert.match(plan.content,/return value/);
  editor.apply(plan,{confirm:true});
  assert.deepEqual(editor.review('bad.ts'),[]);
  assert.throws(()=>editor.apply(plan,{confirm:true}));
  editor.undo({confirm:true});
  assert.equal(readFileSync(join(root,'bad.ts'),'utf8'),bad);
});
test('incremental export index, generated API guide and executable test cases',async t=>{
  const {root,editor}=setup(t);
  const source='src/math.mjs';
  const first=await editor.refresh();
  assert.equal(first.files[0].exports[0].name,'sum');
  first.files[0].exports[0].name='changed';
  assert.deepEqual((await editor.refresh()).changed,[]);
  assert.equal((await editor.refresh()).files[0].exports[0].name,'sum');
  const docs=editor.documentation(source,'API.md');
  editor.apply(docs,{confirm:true});
  assert.match(readFileSync(join(root,'API.md'),'utf8'),/sum\(a, b\)/);
  assert.throws(()=>editor.tests(source,'math.test.mjs',[{name:'absent',args:[]}]));
  const cases=[{name:'sum',args:[-1,4],expected:3},{name:'sum',args:[0,0],expected:0}];
  editor.apply(editor.tests(source,'math.test.mjs',cases),{confirm:true});
  const env={...process.env};delete env.NODE_TEST_CONTEXT;
  const run=()=>execFileSync(process.execPath,['--test','math.test.mjs'],{cwd:root,stdio:'pipe',env});
  run();
  editor.apply(editor.preview(source,'export function sum(a,b){return a-b;}'),{confirm:true});
  assert.throws(run);
  assert.deepEqual((await editor.refresh()).changed,[source,'math.test.mjs'].sort());
  editor.undo({confirm:true});
  run();
  editor.undo({confirm:true});
  assert.equal(existsSync(join(root,'math.test.mjs')),false);
  assert.deepEqual((await editor.refresh()).removed,['math.test.mjs']);
});

test('multi-hunk edit rejects stale approvals, parent links, external changes and cancellation',t=>{
  const {root,editor}=setup(t);
  const path='lines.txt';
  const lines=Array.from({length:50},(_,i)=>'line '+i);
  writeFileSync(join(root,path),lines.join('\n'));
  lines[1]='first';lines[45]='last';
  const plan=editor.preview(path,lines.join('\n'));
  assert.equal(plan.hunks.length,2);
  assert.throws(()=>editor.apply(plan,{confirm:true,signal:AbortSignal.abort()}));
  writeFileSync(join(root,path),'edited elsewhere');
  assert.throws(()=>editor.apply(plan,{confirm:true}),/Stale/);
  editor.apply(editor.preview(path,'new'),{confirm:true});
  writeFileSync(join(root,path),'outside');
  assert.throws(()=>editor.undo({confirm:true}),/conflict/);
  assert.equal(readFileSync(join(root,path),'utf8'),'outside');
  symlinkSync(join(root,'src'),join(root,'link'),'dir');
  for(const name of ['../other.txt','link/math.mjs','.git/config.txt','/tmp/file.txt','a\\b.txt'])
    assert.throws(()=>editor.preview(name,'content'));
});
