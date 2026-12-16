// Release gate. Build may write project output; never installs dependencies or changes user settings.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const checks=[['Dependency inventory',process.execPath,['ground-zerro/dependency-evidence.mjs']],['Framework tests','npm',['test']],['Ground Zerro tests','npm',['run','g0:test']],['Lint','npm',['run','lint']],['Typecheck','npm',['run','typecheck']],['Build','npm',['run','build']],['Dependency audit','npm',['audit','--audit-level=high']],['Stable acceptance','npm',['run','release:check']]];
let failed=false;
for(const [name,command,args] of checks){
 console.log('\n=== '+name+' ===');
 const result=spawnSync(command,args,{cwd:root,stdio:'inherit',timeout:300000});
 const ok=result.status===0&&!result.error;
 console.log(name+': '+(ok?'PASS':'BLOCKED / FAILED'));
 if(!ok)failed=true;
}
console.log('\nLive GNOME, browser, Ollama and voice acceptance must also be recorded separately.');
console.log(failed?'PRODUCTION GATE BLOCKED':'Automated gates passed; live acceptance still required.');
process.exitCode=failed?1:0;
