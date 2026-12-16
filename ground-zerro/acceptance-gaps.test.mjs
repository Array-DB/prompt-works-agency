import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('../scripts/acceptance-gaps.mjs',import.meta.url));
test('gap report preserves historical decisions and evidence',()=>{
 const report=JSON.parse(execFileSync(process.execPath,[script,'--json'],{encoding:'utf8'}));
 assert.equal(report.accepted+report.open,131);
 assert.equal(report.gaps.length,report.open);
 assert.equal(new Set(report.gaps.map(r=>r.id)).size,report.open);
 assert.ok(report.gaps.every(r=>r.decision==='Open'&&!r.freshVerification&&r.gap));
 assert.ok(report.inputs.every(r=>/^[a-f0-9]{64}$/.test(r.sha256)));
});
