// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Batch 81: private local Unix socket between systemd service and menu launcher.
import {createServer,createConnection} from 'node:net';
import {lstat,chmod} from 'node:fs/promises';
import {join,dirname,isAbsolute} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export const DESKTOP_SERVICE='promptworks-agency-studio.service';
export const RUNTIME_NAME='promptworks-agency-studio';
const routes=new Set(['home','journalsPanel']);

export function desktopSocketPath(base=process.env.XDG_RUNTIME_DIR){
 if(typeof base!=='string'||!isAbsolute(base)||/[\u0000-\u001f\u007f]/.test(base))throw Error('GNOME user runtime directory unavailable');
 const path=join(base,RUNTIME_NAME,'control.sock');
 if(Buffer.byteLength(path)>100)throw Error('Desktop socket path is too long');
 return path;
}
async function verifyPrivateDirectory(path){
 const s=await lstat(dirname(path));
 if(!s.isDirectory()||s.isSymbolicLink()||s.uid!==process.getuid()||(s.mode&0o077)!==0)throw Error('Unsafe desktop control directory');
}
async function verifySocket(path){
 await verifyPrivateDirectory(path);
 const s=await lstat(path);
 if(!s.isSocket()||s.uid!==process.getuid()||(s.mode&0o077)!==0)throw Error('Unsafe desktop control socket');
}

export function desktopLaunchURL(port,code,route){
 if(!Number.isInteger(port)||port<1||port>65535||typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code)||!routes.has(route))throw Error('Invalid desktop launch grant');
 return 'http://127.0.0.1:'+port+'/#desktop='+code+'&view='+route;
}
export function validateDesktopLaunchURL(url,route){
 if(typeof url!=='string'||!routes.has(route))throw Error('Invalid desktop launch response');
 const m=/^http:\/\/127\.0\.0\.1:([1-9][0-9]{0,4})\/#desktop=([a-f0-9]{64})&view=(home|journalsPanel)$/.exec(url);
 if(!m||m[3]!==route||Number(m[1])>65535)throw Error('Invalid desktop launch response');
 return url;
}

export async function createDesktopControl({socketPath,port,handoff}){
 if(!isAbsolute(socketPath)||Buffer.byteLength(socketPath)>100||typeof handoff?.issue!=='function')throw Error('Invalid desktop control configuration');
 // Validate port before allocating resources.
 desktopLaunchURL(port,'0'.repeat(64),'home');
 await verifyPrivateDirectory(socketPath);
 const sockets=new Set();
 const server=createServer(socket=>{
  sockets.add(socket);
  socket.setTimeout(1500,()=>socket.destroy());
  socket.on('error',()=>{});
  socket.on('close',()=>sockets.delete(socket));
  let request='',done=false;
  socket.on('data',chunk=>{
   if(done)return;
   request+=chunk.toString('utf8');
   if(request.length>32){done=true;socket.destroy();return;}
   if(!request.includes('\n'))return;
   done=true;
   const route=request.slice(0,-1);
   if(!request.endsWith('\n')||!routes.has(route)){socket.end('{"error":"Invalid request"}\n');return;}
   try{socket.end(JSON.stringify({url:desktopLaunchURL(port,handoff.issue(),route)})+'\n');}
   catch{socket.end('{"error":"Launch unavailable"}\n');}
  });
 });
 server.maxConnections=16;
 await new Promise((resolve,reject)=>{
  server.once('error',reject);server.listen(socketPath,()=>{server.removeListener('error',reject);resolve();});
 });
 let closing;
 const close=()=>closing??=new Promise((resolve,reject)=>{
  for(const socket of sockets)socket.destroy();
  server.close(error=>error?reject(error):resolve());
 });
 try{await chmod(socketPath,0o600);await verifySocket(socketPath);}
 catch(error){await close();throw error;}
 return Object.freeze({close});
}

export async function requestDesktopURL(socketPath,route){
 if(!routes.has(route))throw Error('Invalid launch route');
 await verifySocket(socketPath);
 return new Promise((resolve,reject)=>{
  let result='',settled=false;
  const socket=createConnection(socketPath);
  const finish=(error,url)=>{
   if(settled)return;settled=true;socket.destroy();
   if(error)reject(error);else resolve(url);
  };
  socket.setTimeout(1500,()=>finish(Error('Desktop service did not respond')));
  socket.once('error',e=>finish(e));
  socket.once('connect',()=>socket.write(route+'\n'));
  socket.on('data',chunk=>{
   result+=chunk.toString('utf8');
   if(result.length>512){finish(Error('Invalid desktop launch response'));return;}
   if(!result.includes('\n'))return;
   try{const response=JSON.parse(result);finish(null,validateDesktopLaunchURL(response.url,route));}
   catch(error){finish(error);}
  });
  socket.once('end',()=>finish(Error('Desktop service closed the connection')));
 });
}
export async function waitForDesktopURL(socketPath,route,{timeoutMs=25000}={}){
 const deadline=Date.now()+timeoutMs;
 for(;;){
  try{return await requestDesktopURL(socketPath,route);}
  catch(error){
   if(!['ENOENT','ECONNREFUSED'].includes(error.code)||Date.now()>=deadline)throw error;
   await delay(200);
  }
 }
}
