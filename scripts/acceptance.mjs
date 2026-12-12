// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Check inventory integrity separately from the release decision.
import {readFileSync,accessSync} from 'node:fs';
import assert from 'node:assert/strict';
const rows=path=>readFileSync(path,'utf8').split(/\r?\n/).filter(s=>/^\| \d\d\.\d\d \|/.test(s))
  .map(line=>line.split('|').slice(1,-1).map(s=>s.trim()));
const original=rows('FEATURE-MATRIX.md');
const current=rows('docs/ACCEPTANCE-5.29.md');
assert.equal(current.length,131);
assert.equal(new Set(current.map(r=>r[0])).size,131);
assert.deepEqual(current.map(r=>r.slice(0,2)),original.map(r=>r.slice(0,2)));
const totals={};
const open=[];
for(const [id,,status,source,test,detail,decision] of current){
  assert.ok(detail&&source&&test&&status);
  assert.ok(['ACCEPTED','Open'].includes(decision));
  assert.equal(status==='ACCEPTED',decision==='ACCEPTED');
  const group=totals[id.slice(0,2)]??={accepted:0,total:0};
  group.total++;
  if(decision==='ACCEPTED'){
    group.accepted++;
    assert.notEqual(test,'No direct evidence');
    for(const path of [...source.split(', '),...test.split(', ')])accessSync(path.split(' · ')[0]);
  }else open.push(id);
}
assert.equal(Object.keys(totals).length,12);
console.table(totals);
console.log(131-open.length,'accepted,',open.length,'open');
if(process.argv.includes('--stable')&&open.length){
  console.error('Stable release blocked. First outstanding requirement',open[0]);
  process.exitCode=1;
}
