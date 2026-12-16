// Read-only release preflight. Does not certify live integrations or install dependencies.
import {readFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {acceptanceReport} from '../ground-zerro/acceptance.mjs';
export async function inspectRelease(root) {
  const read = p => readFileSync(join(root,p),'utf8');
  const pkg=JSON.parse(read('package.json')), lock=JSON.parse(read('package-lock.json')), release=JSON.parse(read('release.json'));
  const acceptance=await acceptanceReport(root);
  const checks=[];
  const add=(name,ok)=>checks.push({name,status:ok?'pass':'blocked'});
  add('Version alignment',pkg.version===release.version && lock.version===pkg.version && lock.packages?.['']?.version===pkg.version);
  add('Studio header alignment',read('src/agency/studio/index.html').includes(`AGENCY STUDIO · v${release.version} · Batch ${release.batch}</small>`));
  add('Lockfile dependency alignment',['dependencies','devDependencies'].every(k=>{const a=pkg[k]??{},b=lock.packages?.['']?.[k]??{};return Object.keys(a).length===Object.keys(b).length&&Object.entries(a).every(([n,v])=>b[n]===v);}));
  add('Required direct dependencies present',Object.keys({...pkg.dependencies,...pkg.devDependencies}).every(n=>existsSync(join(root,'node_modules',n,'package.json'))));
  add('Stable acceptance',acceptance.open===0);
  return {release,checks,acceptance:{accepted:acceptance.accepted,open:acceptance.open,inputs:acceptance.inputs},unverified:['Fresh online dependency vulnerability audit','Full production checks','Live desktop and provider acceptance'],productionCertified:false};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
  try {const report=await inspectRelease(fileURLToPath(new URL('../',import.meta.url)));console.log(JSON.stringify(report,null,2));if(report.checks.some(c=>c.status!=='pass'))process.exitCode=1;}catch(error){console.error('Release audit failed:',error.message);process.exitCode=1;}
}
