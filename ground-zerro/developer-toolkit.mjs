// Batch 10: read-only source inspection and reviewable development proposals.
import { readdir, readFile, lstat, realpath } from 'node:fs/promises';
import { resolve, relative, join, extname, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
const hash = data => createHash('sha256').update(data).digest('hex');
const extensions = new Set(['.js','.mjs','.cjs','.ts','.json','.md','.html','.css']);
const excluded = new Set(['node_modules','ground-zerro-data','dist','coverage','package-lock.json']);
export async function inspectSource(root) {
  root = await realpath(root);
  const files = []; let bytes = 0;
  async function walk(dir) {
    for (const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
      if (entry.name.startsWith('.') || excluded.has(entry.name) || entry.isSymbolicLink()) continue;
      const path = join(dir,entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && extensions.has(extname(path))) {
        const stat = await lstat(path);
        if (stat.size > 1024*1024 || files.length >= 10000 || bytes+stat.size > 32*1024*1024) throw Error('Inspection budget exceeded');
        const data = await readFile(path); bytes += data.length;
        files.push({path:relative(root,path).split('\\').join('/'),bytes:data.length,sha256:hash(data)});
      }
    }
  }
  await walk(root);
  return {files,bytes,fingerprint:hash(JSON.stringify(files))};
}
export function auditMatrix(markdown) {
  return markdown.split(/\r?\n/).flatMap(line=>{
    const m=line.match(/^\|\s*(\d+\.\d+)\s*\|\s*([^|]+)\|\s*([IAPO])\s*\|/);
    return m ? [{id:m[1],requirement:m[2].trim(),status:m[3],reviewRequired:true}] : [];
  });
}
export function proposeChange(snapshot,{objective,path,replacement}) {
  if(typeof objective!=='string'||!objective.trim()||objective.length>2000) throw Error('Invalid objective');
  if(typeof path!=='string'||isAbsolute(path)||path.includes('\\')||path.split('/').some(p=>!p||p==='..'||p==='.'||p.startsWith('.'))) throw Error('Invalid path');
  const file=snapshot.files.find(f=>f.path===path);
  if(!file||typeof replacement!=='string'||Buffer.byteLength(replacement)>1024*1024) throw Error('Invalid replacement or unknown source');
  const proposal={objective,path,baseHash:file.sha256,replacement,replacementHash:hash(replacement),status:'pending-review',authorized:false};
  return {...proposal,id:hash(JSON.stringify(proposal))};
}
export function verifyProposal(proposal,snapshot) {
  const {id,...body}=proposal;
  return body.status==='pending-review' && body.authorized===false && hash(JSON.stringify(body))===id && hash(body.replacement)===body.replacementHash && snapshot.files.some(f=>f.path===body.path&&f.sha256===body.baseHash);
}
