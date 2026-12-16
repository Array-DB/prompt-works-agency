import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {runBash} from '../src/exec/bash.js';
import {ToolPlugins} from '../src/agency/provider-tools.js';

test('shell output artifacts use separate private directories and files', async () => {
  const results = await Promise.all([runBash('printf hello', {outputMode:'tmpfile'}),runBash('printf world', {outputMode:'tmpfile'})]);
  try {
    assert.notEqual(path.dirname(results[0].stdout_path),path.dirname(results[1].stdout_path));
    for (const [i,r] of results.entries()) {
      assert.equal(fs.readFileSync(r.stdout_path,'utf8'),i?'world':'hello');
      if(process.platform!=='win32') {
        assert.equal(fs.statSync(r.stdout_path).mode & 0o777,0o600);
        assert.equal(fs.statSync(path.dirname(r.stdout_path)).mode & 0o777,0o700);
      }
    }
  } finally {for(const r of results) if(r.stdout_path) fs.rmSync(path.dirname(r.stdout_path),{recursive:true,force:true});}
});
test('plugin custom validation requires literal true even without schema',async()=>{
  const entries=[];
  const plugins=new ToolPlugins({tools:{list:()=>entries,register:t=>entries.push(t)}});
  plugins.register({id:'demo',tools:[{id:'echo',validate:async x=>x,execute:x=>x}]});
  assert.equal(await entries[0].validate('yes'),false);
  assert.equal(await entries[0].validate(true),true);
});
