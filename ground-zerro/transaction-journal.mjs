// Local write-ahead journal for trusted, explicitly reviewed operations.
import {mkdir,open,unlink,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {boundedRead,checkDirectories} from './bounded-storage.mjs';
export async function openTransactionJournal(directory){
  await mkdir(directory,{recursive:true,mode:0o700}); await checkDirectories(directory);
  const path=join(directory,'transactions.json'), lock=path+'.lock';
  const handle=await open(lock,'wx',0o600); let records=[],busy=false,closed=false;
  const valid=r=>r&&typeof r.id==='string'&&/^[\w-]{1,64}$/.test(r.id)&&['prepared','running','uncertain','committed'].includes(r.state);
  async function save(next){const data=JSON.stringify(next);if(Buffer.byteLength(data)>1024*1024)throw Error('Journal limit');const tmp=path+'.'+randomUUID();try{const f=await open(tmp,'wx',0o600);try{await f.writeFile(data);await f.sync();}finally{await f.close();}await rename(tmp,path);records=next;}finally{await unlink(tmp).catch(()=>{});}}
  try{try{records=JSON.parse(await boundedRead(path,1024*1024));}catch(e){if(e.code!=='ENOENT')throw e;}if(!Array.isArray(records)||records.length>1000||!records.every(valid)||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid journal');if(records.some(r=>r.state==='running'))await save(records.map(r=>r.state==='running'?{...r,state:'uncertain'}:r));}catch(e){await handle.close();await unlink(lock);throw e;}
  async function change(fn){if(busy||closed)throw Error('Journal unavailable');busy=true;try{return await fn();}finally{busy=false;}}
  const transition=(id,from,to)=>change(async()=>{const r=records.find(r=>r.id===id);if(!r||r.state!==from)throw Error('Invalid transition');await save(records.map(r=>r.id===id?{...r,state:to}:r));});
  return Object.freeze({list:()=>structuredClone(records),prepare:id=>change(async()=>{const r={id,state:'prepared'};if(!valid(r)||records.length>=1000||records.some(r=>r.id===id))throw Error('Invalid or duplicate operation');await save([...records,r]);}),start:id=>transition(id,'prepared','running'),commit:id=>transition(id,'running','committed'),interrupt:id=>transition(id,'running','uncertain'),close:async()=>{if(busy)throw Error('Journal busy');if(!closed){closed=true;await handle.close();await unlink(lock);}}});
}
