// Read-only local dependency evidence; no installation or execution of dependencies.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {dependencyPreflight} from './regression-triage.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const lockBytes=await readFile(join(root,'package-lock.json'));
const lock=JSON.parse(lockBytes);
const entries=[];
for(const [path,record] of Object.entries(lock.packages??{})) {
  if(!path.startsWith('node_modules/')) continue;
  let actual=null, error=null;
  try {actual=JSON.parse(await readFile(join(root,path,'package.json'),'utf8')).version??null;}
  catch(e){error=e.code??'INVALID_MANIFEST';}
  entries.push({path,expected:record.version??null,actual,optional:record.optional===true,status:error?(error==='ENOENT'&&record.optional===true?'optional-absent':'unavailable'):actual===record.version&&actual!==null?'matched':'mismatch'});
}
const direct=await dependencyPreflight(root);
const counts={};
for(const entry of entries) counts[entry.status]=(counts[entry.status]??0)+1;
const ready=direct.ready&&entries.length>0&&entries.every(e=>['matched','optional-absent'].includes(e.status));
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,lockSha256:createHash('sha256').update(lockBytes).digest('hex'),ready,counts,direct,entries,scope:'Installed manifest versions only; optional absence is not runtime compatibility evidence. No content integrity or release acceptance asserted.'},null,2));
if(!ready)process.exitCode=1;
