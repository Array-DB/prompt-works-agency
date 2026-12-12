import {createGroundZerro} from '../src/agency/index.js';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const directory=await mkdtemp(join(tmpdir(),'ground-zerro-'));
const responses=['{"plan":["calculate"]}','{"type":"finish","answer":"42"}','{"summary":"checked"}'];
const g=await createGroundZerro({schemaVersion:1},{directory,manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:responses.shift()??'{"type":"finish","answer":"42"}'})}});
try {const result=await g.cognitive('assistant','Calculate 6 times 7',{memory:true,criteria:[{id:'correct',description:'Answer equals 42',check:t=>t.answer==='42'}]});if(result.report.status!=='accepted')throw Error('Demo failed');console.log(JSON.stringify({status:result.report.status,answer:result.report.task.answer,experience:result.experience.id,snapshot:result.report.snapshotId},null,2));}finally{await g.close();await rm(directory,{recursive:true,force:true});}
