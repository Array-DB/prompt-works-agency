// Read-only dashboard summaries. No execution or approval authority.
import {readdir,readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {readRegistry} from './capability-inheritance.mjs';
import {auditMatrix} from './developer-toolkit.mjs';
export async function studioReports(directory='ground-zerro-data',matrix='FEATURE-MATRIX.md') {
  const errors=[];
  async function capture(name,fn){try{return await fn();}catch{errors.push(name+' unavailable');return null;}}
  const motor=await capture('Motor',async()=>{
    const dir=join(directory,'motor');
    const entries=await readdir(dir,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
    const files=[];
    for(const entry of entries.filter(e=>e.isFile()&&/^[a-f0-9-]{36}\.json$/.test(e.name)).slice(0,1000)){
      const path=join(dir,entry.name), stat=await lstat(path);
      if(stat.isFile()&&stat.size<=1024*1024)files.push({path,time:stat.mtimeMs});
    }
    const reports=[];
    for(const f of files.sort((a,b)=>b.time-a.time).slice(0,10)){
      const r=JSON.parse(await readFile(f.path,'utf8'));
      reports.push({id:r.id,at:r.at,status:r.status,requested:r.requested,completed:r.completed,usage:r.usage});
    }
    return reports;
  });
  const inheritance=await capture('Inheritance',async()=>{const r=await readRegistry(directory);return {capabilities:r.capabilities.slice(-100),evidenceCount:r.evidence.length};});
  const developer=await capture('Developer',async()=>{const r=auditMatrix(await readFile(matrix,'utf8'));return {requirements:r.length,reviewCandidates:r.filter(x=>['P','O'].includes(x.status)).length,classification:'Historical baseline only'};});
  return {motor,inheritance,developer,errors,automaticPromotion:false,sourceModification:false};
}
