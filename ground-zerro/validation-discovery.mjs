import {readdir,lstat,realpath} from 'node:fs/promises';
import {join,dirname,relative} from 'node:path';
export async function discoverValidation(workspace){
 const root=await realpath(workspace), candidates=[];
 for(const dir of [root,...(await readdir(root,{withFileTypes:true})).filter(e=>e.isDirectory()&&!e.name.startsWith('.')&&!['release','node_modules'].includes(e.name)).map(e=>join(root,e.name))]){
  const file=join(dir,'scripts','check_release.py');
  try{if((await lstat(file)).isFile()&&await realpath(file)===file)candidates.push({cwd:dir,argv:['python3','scripts/check_release.py'],label:relative(root,file)});}catch(e){if(e.code!=='ENOENT')throw e;}
 }
 return candidates.length===1?candidates[0]:null;
}
