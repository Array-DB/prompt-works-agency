import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, copyFile, readFile, readdir, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';

test('Linux evidence collector records a timed-out check and continues', {skip:process.platform!=='linux'}, async()=>{
 const root=await mkdtemp(join(tmpdir(),'g0-collector-test-'));
 try {
  for(const dir of ['examples','ground-zerro','bin','evidence']) await mkdir(join(root,dir));
  await copyFile(new URL('../examples/collect-manjaro-evidence.sh',import.meta.url),join(root,'examples/collect-manjaro-evidence.sh'));
  await writeFile(join(root,'package-lock.json'),'{}');
  await writeFile(join(root,'ground-zerro/dependency-evidence.mjs'),'process.exitCode=1;');
  await writeFile(join(root,'bin/npm'),'#!/bin/sh\nif [ "$2" = "g0:test" ]; then sleep 10; fi\nexit 0\n',{mode:0o700});
  const r=spawnSync('bash',[join(root,'examples/collect-manjaro-evidence.sh')],{env:{...process.env,PATH:join(root,'bin')+':'+process.env.PATH,TMPDIR:join(root,'evidence'),G0_CHECK_TIMEOUT:'1'},encoding:'utf8',timeout:8000});
  assert.equal(r.error,undefined); assert.equal(r.status,1);
  const [dir]=await readdir(join(root,'evidence'));
  const summary=await readFile(join(root,'evidence',dir,'summary.tsv'),'utf8');
  assert.match(summary,/g0-test\t124\n/); assert.match(summary,/acceptance\t0\n/); assert.match(summary,/lock-unchanged\t0\n/);
 } finally {await rm(root,{recursive:true,force:true});}
});
