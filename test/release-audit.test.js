import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {inspectRelease} from '../scripts/release-audit.mjs';
test('release preflight reports metadata alignment without certifying production',async()=>{
 const report=await inspectRelease(fileURLToPath(new URL('../',import.meta.url)));
 for(const name of ['Version alignment','Studio header alignment','Lockfile dependency alignment']) assert.equal(report.checks.find(c=>c.name===name).status,'pass');
 assert.equal(report.productionCertified,false);
 assert.equal(report.acceptance.accepted+report.acceptance.open,131);
 assert.equal(report.checks.find(c=>c.name==='Stable acceptance').status,report.acceptance.open?'blocked':'pass');
});
