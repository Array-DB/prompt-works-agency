import { readFile } from 'node:fs/promises';
import { inspectSource,auditMatrix } from './developer-toolkit.mjs';
const start=performance.now();
const snapshot=await inspectSource(process.cwd());
const requirements=auditMatrix(await readFile('FEATURE-MATRIX.md','utf8'));
console.log(JSON.stringify({snapshot,requirements,reviewCandidates:requirements.filter(r=>['P','O'].includes(r.status)),resources:{elapsedMs:performance.now()-start,bytesRead:snapshot.bytes,providerCalls:0},sourceModified:false},null,2));
