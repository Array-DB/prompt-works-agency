// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Minimal loopback-only static preview; no directory listing, dotfiles or escapes.
import {createServer} from 'node:http';
import {realpath,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
const root=await realpath(process.argv[2]);
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method))throw Error();
  const url=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(url.split('/').some(s=>s.startsWith('.'))||url.includes('\\'))throw Error();
  const path=await realpath(resolve(root,'.'+url+(url.endsWith('/')?'index.html':'')));
  if(!path.startsWith(root+sep)||!mime[extname(path)]||!(await stat(path)).isFile())throw Error();
  res.writeHead(200,{'content-type':mime[extname(path)],'x-content-type-options':'nosniff','cache-control':'no-store'});
  if(req.method==='HEAD'){res.end();return;}
  const stream=createReadStream(path);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 }catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT),'127.0.0.1');
