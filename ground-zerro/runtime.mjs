import {rotorMatrix,saveMatrix} from './neural-capability-matrix.mjs';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Single-writer, bounded experimental Rotor lifecycle.
import {mkdir,readFile,writeFile,rename,open,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {rotorCube,saveCube} from './cube.mjs';
import {runRotor} from './rotor.mjs';
export async function readRuntime(directory='./ground-zerro-data') {
  try {return JSON.parse(await readFile(join(directory,'runtime.json'),'utf8'));}
  catch(e){if(e.code==='ENOENT')return null;throw e;}
}
export async function runRuntime({directory='./ground-zerro-data',cycles=1,intervalMs=1000,signal}={}) {
  if(!Number.isSafeInteger(cycles)||cycles<1||cycles>100)throw new RangeError('cycles must be 1–100');
  if(!Number.isSafeInteger(intervalMs)||intervalMs<100||intervalMs>60000)throw new RangeError('intervalMs must be 100–60000');
  await mkdir(directory,{recursive:true,mode:0o700});
  const lock=join(directory,'runtime.lock');
  const handle=await open(lock,'wx',0o600);
  let state;
  const save=async()=>{const tmp=join(directory,`runtime-${randomUUID()}.tmp`);state.updatedAt=new Date().toISOString();await writeFile(tmp,JSON.stringify(state,null,2),{mode:0o600});await rename(tmp,join(directory,'runtime.json'));};
  try {
    const previous=await readRuntime(directory);
    state={schema:1,session:randomUUID(),status:'running',phase:'discover',completed:0,limit:cycles,lifetimeCompleted:previous?.lifetimeCompleted??0,lastReport:previous?.lastReport??null,automaticPromotion:false,usage:{inputTokens:0,outputTokens:0,providerCostUSD:0}};
    await save();
    while(state.completed<cycles&&!signal?.aborted){
      state.phase='experiment';await save();
      const report=await runRotor(join(directory,'experiments'));
      const cube=await rotorCube(report,{signal});await saveCube(directory,cube);state.lastCube=cube.id;
      if(cube.status==='stopped')break;
      if(cube.status!=='completed')throw new Error('Cube '+cube.status);
      const matrix=await rotorMatrix(report,{signal,cube});await saveMatrix(directory,matrix);state.lastMatrix=matrix.id;
      if(matrix.status==='stopped')break;
      if(matrix.status!=='completed')throw new Error('Matrix '+matrix.status);
      state.completed++;state.lifetimeCompleted++;state.lastReport=report.id;state.phase='checkpoint';await save();
      if(state.completed<cycles&&!signal?.aborted){state.phase='waiting';await save();try{await delay(intervalMs,undefined,{signal});}catch(e){if(e.name!=='AbortError')throw e;}}
    }
    state.status=signal?.aborted?'stopped':'completed';state.phase='idle';await save();return state;
  }catch(e){if(state){state.status='failed';state.phase='idle';state.error=String(e.message);await save();}throw e;}
  finally{await handle.close();await unlink(lock);}
}
