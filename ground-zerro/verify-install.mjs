// Reproducible, fail-closed local verification. No installation or source edits.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dependencyPreflight} from './regression-triage.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const npm=process.platform==='win32'?'npm.cmd':'npm';
const digest=()=>createHash('sha256').update(readFileSync(root+'package-lock.json')).digest('hex');
const before=digest();
const preflight=await dependencyPreflight(root);
const results=[];
for(const script of ['g0:test','test','lint','typecheck','build','release:check']){
  if(!preflight.ready && !['g0:test','release:check'].includes(script)) {results.push({script,status:'blocked',reason:'Direct dependency preflight failed'});continue;}
  const r=spawnSync(npm,['run',script],{cwd:root,stdio:'inherit',timeout:120000,shell:process.platform==='win32'});
  results.push({script,status:r.status===0&&!r.error?'passed':'failed',exit:r.status,signal:r.signal,error:r.error?.code??null});
}
const report={node:process.version,platform:process.platform,lockSha256:before,lockUnchanged:before===digest(),preflight,results};
console.log(JSON.stringify(report,null,2));
if(!report.lockUnchanged||!preflight.ready||results.some(r=>r.status!=='passed'))process.exitCode=1;
