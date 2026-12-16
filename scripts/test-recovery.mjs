// Run independent verification stages even when another stage fails. No installs.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export function runRecovery(root, run=spawnSync) {
 const stages=['release:targeted','test','g0:test','lint','typecheck','build','release:check'];
 return stages.map(stage=>{
  const r=run('npm',['run',stage],{cwd:root,encoding:'utf8',timeout:300000,maxBuffer:32*1024*1024});
  return {stage,status:r.status===0&&!r.error?'pass':'failed-or-blocked',exitCode:r.status??null,signal:r.signal??null,error:r.error?.code??null,summary:(r.stdout??'').split('\n').filter(l=>/^# (tests|pass|fail|skipped|cancelled) \d+$/.test(l)).slice(-5)};
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const report=runRecovery(fileURLToPath(new URL('../',import.meta.url)));
 console.log(JSON.stringify(report,null,2));
 if(report.some(r=>r.status!=='pass'))process.exitCode=1;
}
