// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Dedicated Linux session leader. Only this process signals its own process
// group; the Studio never signals a PID from a registry or kills by port.
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
const stat=readFileSync('/proc/self/stat','utf8').split(') ').at(-1).split(' ');
if(Number(stat[2])!==process.pid||Number(stat[3])!==process.pid||!process.send)process.exit(1);
let child,stopping=false;
function shutdown(){
 if(stopping)return;stopping=true;
 // The supervisor is still alive and is the group/session leader.
 // Other host sessions cannot join this private process group.
 process.kill(-process.pid,'SIGTERM');
 setTimeout(()=>process.kill(-process.pid,'SIGKILL'),1200);
}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
process.on('disconnect',shutdown);
process.on('message',message=>{
 if(message?.action==='stop'){shutdown();return;}
 if(message?.action!=='start'||child||stopping)return;
 try{
  child=spawn(message.command,message.args,{cwd:message.cwd,env:message.env,stdio:['ignore','inherit','inherit'],shell:false});
  child.on('error',e=>{if(process.connected)process.send({type:'exit',error:e.message});shutdown();});
  child.on('exit',(code,signal)=>{if(process.connected)process.send({type:'exit',code,signal});shutdown();});
 }catch(e){if(process.connected)process.send({type:'exit',error:e.message});shutdown();}
});
