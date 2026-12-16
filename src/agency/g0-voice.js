import {spawn} from 'node:child_process';
import {homedir} from 'node:os';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
let busy=false;
export async function voiceRequest(req, res, send){
 const stt=req.url==='/g0/transcribe';
 const type=String(req.headers?.['content-type']??'').split(';')[0].trim().toLowerCase();
 if(stt?!['audio/webm','audio/ogg','audio/wav','audio/mp4','audio/mpeg','audio/x-wav'].includes(type):type!=='application/json')return send(415,{error:'Unsupported voice content type'});
 if(busy)return send(429,{error:'Voice engine busy'});
 busy=true;
 try{
 const limit=stt?8*1024*1024:24000;
 let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>limit)return send(413,{error:'Voice input too large'});chunks.push(chunk);}
 let input=Buffer.concat(chunks);
 if(!input.length)return send(400,{error:'Empty voice input'});
 if(!stt){let body;try{body=JSON.parse(input.toString());}catch{return send(400,{error:'Invalid speech JSON'});}if(!body)return send(400,{error:'Invalid speech text'});if(typeof body.text!=='string'||!body.text.trim()||body.text.length>12000)return send(400,{error:'Invalid speech text'});input=Buffer.from(body.text);}
 const root=join(homedir(),'.local/share/promptworks-g0-voice');
 const required=['venv/bin/python',...(stt?['whisper/model.bin']:['en_US-bryce-medium.onnx','en_US-bryce-medium.onnx.json'])];
 const missing=required.find(file=>!existsSync(join(root,file)));
 if(missing)return send(503,{error:'Local voice file missing: '+missing+'. Run npm run install:g0-voice.'});
 const output=await new Promise((resolve,reject)=>{
 const child=spawn(join(root,'venv/bin/python'),[fileURLToPath(new URL('./g0-voice.py',import.meta.url)),stt?'stt':'tts',root],{stdio:['pipe','pipe','pipe']});
 const parts=[];let total=0;const timer=setTimeout(()=>{child.kill();reject(Error('Voice timed out'));},120000);
 child.stdout.on('data',b=>{total+=b.length;if(total>32*1024*1024){child.kill();reject(Error('Voice output too large'));}else parts.push(b);});let diagnostic='';child.stderr.on('data',b=>{diagnostic=(diagnostic+b.toString()).slice(-4000);});child.stdin.on('error',()=>{});
 child.on('error',e=>{clearTimeout(timer);reject(e);});child.on('close',code=>{clearTimeout(timer);code===0?resolve(Buffer.concat(parts)):(console.error('[G0 voice] worker failed:',code,diagnostic),reject(Error('Voice processing failed')));});child.stdin.end(input);
 });
 if(stt)return send(200,{text:output.toString('utf8')});
 if(output.length<44||output.toString('ascii',0,4)!=='RIFF'||output.toString('ascii',8,12)!=='WAVE')return send(502,{error:'Voice engine returned invalid audio'});
 res.writeHead(200,{'content-type':'audio/wav','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(output);
 }catch(e){return send(503,{error:e.message==='Voice timed out'?'Local voice timed out. Try a shorter message.':'Local '+(stt?'Whisper transcription':'Piper synthesis')+' failed. Run npm run studio:doctor and inspect the Studio service journal.'});}finally{busy=false;}
}
