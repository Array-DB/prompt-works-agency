import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {productionPacket,liveChecks} from '../scripts/production-acceptance.mjs';
test('production packet retains all open requirements and never certifies unverified gates',async()=>{
 const report=await productionPacket(fileURLToPath(new URL('../',import.meta.url)));
 assert.equal(report.productionCertified,false);
 assert.equal(report.status,'blocked');
 assert.equal(report.acceptance.gaps.length,report.acceptance.open);
 assert.equal(report.acceptance.accepted+report.acceptance.open,131);
 for(const name of liveChecks) assert.equal(report.gates.find(g=>g.name===name).status,'unverified');
 assert.equal(report.gates.find(g=>g.name==='Full production checks').status,'unverified');
});
