import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPromptWorksMd, contextsFromPromptWorksMd } from '../src/engine/context.js';
test('PromptWorks.md is loaded and takes precedence over legacy context', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-context-'));
  try {
    const legacy = path.join(dir, 'CLAUDE.md');
    const preferred = path.join(dir, 'PromptWorks.md');
    fs.writeFileSync(legacy, 'legacy context');
    assert.equal(loadPromptWorksMd(dir).at(-1).content, 'legacy context');
    fs.writeFileSync(preferred, 'new context');
    const files = loadPromptWorksMd(dir);
    assert.equal(files.at(-1).path, preferred);
    assert.ok(!files.some(f => f.path === legacy));
    assert.match(contextsFromPromptWorksMd(files).at(-1), /new context/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('AGENTS.md fallback preserves legacy precedence and rejects symlinks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pw-agents-'));
  try {
    const agents = path.join(dir, 'AGENTS.md');
    const legacy = path.join(dir, 'CLAUDE.md');
    fs.writeFileSync(agents, 'agent context');
    assert.equal(loadPromptWorksMd(dir).at(-1).path, agents);
    fs.writeFileSync(legacy, 'legacy context');
    assert.equal(loadPromptWorksMd(dir).at(-1).path, legacy);
    fs.unlinkSync(legacy);
    fs.writeFileSync(agents, 'x'.repeat(32001));
    assert.ok(!loadPromptWorksMd(dir).some(f => f.path === agents));
    fs.unlinkSync(agents);
    const target = path.join(dir, 'other.md');
    fs.writeFileSync(target, 'external context');
    fs.symlinkSync(target, agents);
    assert.ok(!loadPromptWorksMd(dir).some(f => f.path === agents));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('project context picks one regular file and cannot redirect through any alias',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'context-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const names=['PromptWorks.md','CLAUDE.md','AGENTS.md'];
  const files=()=>loadPromptWorksMd(root).filter(f=>path.dirname(f.path)===root);
  for(const name of names)fs.writeFileSync(path.join(root,name),name);
  for(const name of names){
    assert.deepEqual(contextsFromPromptWorksMd(files()),['# From '+path.join(root,name)+'\n'+name]);
    fs.unlinkSync(path.join(root,name));
    fs.symlinkSync('outside',path.join(root,name));
    fs.writeFileSync(path.join(root,'outside'),'external instructions');
    assert.deepEqual(files(),[]);
    fs.unlinkSync(path.join(root,name));
  }
  assert.deepEqual(files(),[]);
});

test('nested worktrees isolate outer instructions even through a directory alias', t=>{
  const outer=fs.mkdtempSync(path.join(os.tmpdir(),'pw-parent-'));
  t.after(()=>fs.rmSync(outer,{recursive:true,force:true}));
  const inner=path.join(outer,'worktree'),leaf=path.join(inner,'src');
  fs.mkdirSync(leaf,{recursive:true});
  fs.mkdirSync(path.join(outer,'.git'));
  fs.writeFileSync(path.join(outer,'PromptWorks.md'),'outer');
  fs.writeFileSync(path.join(inner,'.git'),'gitdir: ../metadata');
  fs.writeFileSync(path.join(inner,'AGENTS.md'),'inner');
  fs.writeFileSync(path.join(leaf,'PromptWorks.md'),'leaf');
  const alias=path.join(outer,'alias');
  fs.symlinkSync(leaf,alias,'dir');
  for(const cwd of [leaf,alias]){
    const files=loadPromptWorksMd(cwd).filter(f=>f.path.startsWith(outer));
    assert.deepEqual(files.map(f=>f.content),['inner','leaf']);
  }
});
