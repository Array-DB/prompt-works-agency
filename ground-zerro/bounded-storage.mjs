// Bounded regular-file reads for trusted local storage. Not a race-proof sandbox.
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve,dirname} from 'node:path';
export async function checkDirectories(path){
  const absolute=resolve(path), parent=dirname(absolute);
  if(parent!==absolute) await checkDirectories(parent);
  const s=await lstat(absolute);
  if(!s.isDirectory()||s.isSymbolicLink()) throw Error('Unsafe storage directory');
}
export async function boundedRead(path,limit){
  await checkDirectories(dirname(path));
  const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{const s=await f.stat();if(!s.isFile()||s.size>limit)throw Error('Invalid storage file or size limit');
    const b=Buffer.alloc(s.size+1);let offset=0;
    while(offset<b.length){const {bytesRead}=await f.read(b,offset,b.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
    const after=await f.stat();if(offset!==s.size||after.size!==s.size||after.mtimeMs!==s.mtimeMs)throw Error('Changed storage file');
    return b.subarray(0,offset).toString('utf8');
  }finally{await f.close();}
}
