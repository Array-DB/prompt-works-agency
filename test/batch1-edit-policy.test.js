import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {writeAtomic} from '../src/edit/apply.js';
import {GovernancePolicy} from '../src/agency/governance.js';

test('atomic edit rejects symlink, stale content and non-text input',t=>{
 const dir=fs.mkdtempSync(join(tmpdir(),'pw-edit-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=join(dir,'file'), link=join(dir,'link');
 fs.writeFileSync(file,'original');fs.symlinkSync(file,link);
 assert.throws(()=>writeAtomic(link,'new',{capture:false}),/regular file/);
 assert.throws(()=>writeAtomic(file,'new',{capture:false,expected:'stale'}),/conflict/);
 assert.throws(()=>writeAtomic(file,Buffer.from('new'),{capture:false}),/text content/);
 assert.equal(fs.readFileSync(file,'utf8'),'original');
 assert.equal(writeAtomic(file,'new',{capture:false,expected:'original'}).wroteBytes,3);
 assert.equal(fs.readFileSync(file,'utf8'),'new');
});
test('governance rejects sparse and empty tool identifiers',()=>{
 for(const tools of [Array(1),['']]){
  assert.throws(()=>new GovernancePolicy({allowedTools:tools}),/Invalid/);
  assert.throws(()=>new GovernancePolicy().authorize(tools,1,100),/Invalid/);
 }
 assert.deepEqual(new GovernancePolicy({allowedTools:['read']}).authorize(['read'],1,100),{maxSteps:1,maxDurationMs:100});
});
