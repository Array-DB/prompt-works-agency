// Read-only dependency preflight and historical TAP triage. No package installation.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export function triageTap(log) {
  const missing = new Map();
  for (const match of log.matchAll(/Cannot find package '([^']+)'/g)) missing.set(match[1], (missing.get(match[1]) ?? 0) + 1);
  const totals = Object.fromEntries([...log.matchAll(/^# (tests|pass|fail) (\d+)$/gm)].map(m=>[m[1],Number(m[2])]));
  return {totals,missingPackageMentions:Object.fromEntries(missing),failedEntries:[...log.matchAll(/^not ok \d+ - (.+)$/gm)].map(m=>m[1]),classification:'Historical diagnostic only; package mentions are not unique failures.'};
}
export async function dependencyPreflight(root) {
  const read = async p=>JSON.parse(await readFile(join(root,p),'utf8'));
  const manifest=await read('package.json'), lock=await read('package-lock.json');
  const direct={...manifest.dependencies,...manifest.devDependencies};
  const entries=[];
  for(const name of Object.keys(direct).sort()) {
    const path=`node_modules/${name}`, expected=lock.packages?.[path]?.version;
    let actual=null, error=null;
    try {actual=(await read(`${path}/package.json`)).version;} catch(e){error=e.code??'INVALID_MANIFEST';}
    entries.push({name,expected:expected??null,actual,error,status:!expected?'unlocked':error?'unavailable':actual===expected?'matched':'mismatch'});
  }
  return {ready:entries.every(e=>e.status==='matched'),entries,scope:'Direct package manifest versions only; not transitive integrity or runtime verification.'};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=process.cwd();
  const preflight=await dependencyPreflight(root);
  const historical=triageTap(await readFile(join(root,'ground-zerro/verification/g020-full.log'),'utf8'));
  console.log(JSON.stringify({preflight,historical},null,2));
  if(!preflight.ready) process.exitCode=1;
}
