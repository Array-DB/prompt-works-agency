import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAgentCatalog,defaultAgentProfiles,loadAgentCatalog} from './agent-registry.mjs';
import {fileURLToPath} from 'node:url';
test('catalog covers twelve divisions without granting authority',()=>{const r=createAgentCatalog(defaultAgentProfiles()).list();assert.equal(r.length,12);assert.equal(new Set(r.map(x=>x.division)).size,12);assert.ok(r.every(x=>!x.authorized&&x.status==='declared'&&!x.permissions.length&&!x.evidence.length));});
test('catalog rejects duplicate and malformed profiles',()=>{const p=defaultAgentProfiles()[0];assert.throws(()=>createAgentCatalog([p,p]));assert.throws(()=>createAgentCatalog([{...p,skills:['x','x']} ]));});
test('catalog rejects self-asserted permission and evidence',()=>{const p=defaultAgentProfiles()[0];for(const extra of [{authorized:true},{evidence:['fake']},{permissions:['all']}])assert.throws(()=>createAgentCatalog([{...p,...extra}]));});
test('catalog queries return isolated copies',()=>{const c=createAgentCatalog(defaultAgentProfiles());const p=c.findCapability('project-planning')[0];p.capabilities.push('fake');assert.equal(c.findCapability('fake').length,0);assert.equal(c.get('unknown'),null);});
test('bundled persistent catalog loads',async()=>{const c=await loadAgentCatalog(fileURLToPath(new URL('./agent-profiles.json',import.meta.url)));assert.deepEqual(c.list(),createAgentCatalog(defaultAgentProfiles()).list());});
