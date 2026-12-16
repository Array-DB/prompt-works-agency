// Batch 63: read-only verification against an explicitly supplied local Studio.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const url = new URL(process.env.STUDIO_URL ?? '');
assert(url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password, 'Use the actual printed loopback root URL');
const token = process.env.STUDIO_TOKEN;
assert(typeof token === 'string' && /^[A-Za-z0-9._~-]{32,256}$/.test(token), 'Supply STUDIO_TOKEN privately');
const get = (path, credential) => fetch(new URL(path,url), {redirect:'error',signal:AbortSignal.timeout(10000),headers:credential ? {authorization:`Bearer ${credential}`} : {}});
for (const credential of [undefined, randomBytes(32).toString('hex')]) {
  const response = await get('/overview',credential);
  assert.equal(response.status,401);
  assert.deepEqual(await response.json(),{error:'Unauthorized'});
  assert.equal(response.headers.get('cache-control'),'no-store');
}
const response = await get('/overview',token);
assert.equal(response.status,200);
assert.equal(response.headers.get('cache-control'),'no-store');
const report = await response.json();
assert.equal(report.journals?.authorized,false);
assert(Array.isArray(report.journals.projects));
for (const project of report.journals.projects) assert.equal(project.authorized,false);
const anonymous = await get('/overview');
assert.equal(anonymous.status,401);
await anonymous.arrayBuffer();
for (const name of ['agent-g0.webp','agent-g0-orchestrator.webp','agent-g0-poster.webp','world-model-ground-zerro.webp']) {
  const asset = await get('/'+name);
  assert.equal(asset.status,200);
  assert.equal(asset.headers.get('content-type'),'image/webp');
  assert.equal(asset.headers.get('x-content-type-options'),'nosniff');
  assert(Buffer.from(await asset.arrayBuffer()).equals(await readFile(new URL('../assets/'+name,import.meta.url))), 'Artwork mismatch: '+name);
}
console.log('PASS: anonymous and invalid credentials rejected; authenticated report remains unauthorized for execution; artwork matches source.');
