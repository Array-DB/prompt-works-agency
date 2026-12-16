import {deliveryFiles,openDelivery} from '../../ground-zerro/delivery.mjs';
import {localHttpAllowed} from './local-http-policy.js';
import {voiceRequest} from './g0-voice.js';
import {createG0Chat,listG0Models} from './g0-chat.js';
// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {dataRequest} from './data-api.js';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { createConfiguredRuntime } from './configuration.js';
import {desktopSessionResponse} from '../../ground-zerro/desktop-handoff.mjs';

// Bounded in-memory queue; cancellation is cooperative.
export class TaskQueue {
  #jobs = new Map(); #active = 0; #closed = false; #runtime; #concurrency; #capacity;
  constructor(runtime, {concurrency=2, capacity=100}={}) {
    if (!Number.isInteger(concurrency)||concurrency<1||concurrency>8||!Number.isInteger(capacity)||capacity<concurrency||capacity>1000) throw new TypeError('Invalid queue limits');
    this.#runtime=runtime; this.#concurrency=concurrency; this.#capacity=capacity;
  }
  submit(agent, objective) {
    if(this.#closed||this.#jobs.size>=this.#capacity) throw new Error('Queue unavailable');
    this.#runtime.agency.agents.get(agent);
    this.#runtime.assertActive?.(agent);
    if(typeof objective!=='string'||!objective.trim()||objective.length>16000) throw new TypeError('Invalid objective');
    const id=randomUUID(); this.#jobs.set(id,{id,agent,objective,status:'queued',controller:new AbortController()}); this.#pump(); return this.get(id);
  }
  get(id){const j=this.#jobs.get(id); if(!j)return null; return {id:j.id,agent:j.agent,status:j.status,...(j.result?{result:structuredClone(j.result)}:{})};}
  list(){return [...this.#jobs.keys()].map(id=>this.get(id));}
  cancel(id){const j=this.#jobs.get(id);if(!j)return null;if(j.status==='queued'){j.status='cancelled';delete j.objective;}else if(j.status==='running')j.controller.abort();return this.get(id);}
  remove(id){const j=this.#jobs.get(id);return !!j&&!['queued','running'].includes(j.status)&&this.#jobs.delete(id);}
  close(){this.#closed=true;for(const id of this.#jobs.keys())this.cancel(id);}
  #pump(){if(this.#closed)return;for(const j of this.#jobs.values()){if(this.#active>=this.#concurrency)break;if(j.status!=='queued')continue;j.status='running';this.#active++;void this.#execute(j);}}
  async #execute(j){try{const task=await this.#runtime.run(j.agent,j.objective,{tools:[],correlationId:j.id,signal:j.controller.signal});j.status=j.controller.signal.aborted?'cancelled':task.status;j.result={id:task.id,status:j.status,...(j.status==='completed'?{answer:task.answer}:{})};}catch{j.status=j.controller.signal.aborted?'cancelled':'failed';}finally{delete j.objective;this.#active--;this.#pump();}}
}
// Explicit local-only HTTP interface. One trusted bearer credential, no tenant isolation.
export function createAgencyServer(queue,{token,studio,dataScope,readOnly=false}={}){
  if(typeof readOnly!=="boolean"||(dataScope&&studio))throw Error("Invalid server scope");
  if(typeof token!=='string'||token.length<32||token.length>256||!/^[A-Za-z0-9._~-]+$/.test(token))throw new TypeError('Invalid API token');
  const localChat=createG0Chat();
  const g0Chat=async(body,options)=>{
    if(studio?.chatMission){try{const result=await studio.chatMission(body?.message);if(result)return {status:200,body:result};}catch(e){return {status:409,body:{error:e.message}};}}
    return localChat(body,options);
  };
  const expected=Buffer.from('Bearer '+token);
  const server=createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(body));};
    if(!localHttpAllowed(req,server.address().port)){send(403,{error:'Local origin required'});return;}
    if(studio && req.method==='GET' && req.url==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'x-content-type-options':'nosniff'});res.end(studio.html);return;}
    if(studio && req.method==='GET' && ['/agency-team.webp','/agency-guide.webp','/agency-logo.webp','/neural-network.webp','/neural-capability-matrix.webp'].includes(req.url)){
      const image=req.url==='/neural-network.webp'?studio.neuralNetwork:req.url==='/neural-capability-matrix.webp'?studio.neuralCapabilityMatrix:req.url==='/agency-team.webp'?studio.team:req.url==='/agency-logo.webp'?studio.logo:studio.guide;
      if(image){res.writeHead(200,{'content-type':'image/webp','x-content-type-options':'nosniff'});res.end(image);return;}
    }
    if(studio && req.method==='GET' && studio.menuArt && Object.hasOwn(studio.menuArt,req.url.slice(1))){
      res.writeHead(200,{'content-type':req.url.endsWith('.png')?'image/png':'image/webp','x-content-type-options':'nosniff','cache-control':'no-store'});res.end(studio.menuArt[req.url.slice(1)]);return;
    }
    if(studio && req.method==='GET' && /^\/icons\/[a-z-]+\.svg$/.test(req.url)){
      const name=req.url.slice(7,-4);const svg=studio.icons && Object.hasOwn(studio.icons,name)?studio.icons[name]:null;
      if(svg){res.writeHead(200,{'content-type':'image/svg+xml','x-content-type-options':'nosniff'});res.end(svg);return;}
      res.writeHead(404);res.end();return;
    }
    if(studio && studio.mascot && req.method==='GET' && req.url==='/mascot.webp'){res.writeHead(200,{'content-type':'image/webp','x-content-type-options':'nosniff'});res.end(studio.mascot);return;}
    if(studio && req.method==='GET' && ['/studio.js','/studio.css'].includes(req.url)){res.writeHead(200,{'content-type':req.url.endsWith('.js')?'text/javascript':'text/css','x-content-type-options':'nosniff','cache-control':'no-store'});res.end(req.url.endsWith('.js')?studio.js:studio.css);return;}
    // Only desktop Studio explicitly receives a one-use handoff issuer.
    if(studio?.desktopHandoff&&!readOnly&&req.url==='/desktop-session'){
      const reply=desktopSessionResponse(req,{port:server.address().port,token,handoff:studio.desktopHandoff});
      send(reply.status,reply.body);return;
    }
    const actual=Buffer.from(req.headers.authorization??'');
    if(actual.length!==expected.length||!timingSafeEqual(actual,expected)){send(401,{error:'Unauthorized'});return;}
    try{
      if(readOnly&&req.method!=='GET'){send(403,{error:'Read only'});return;}
      if(studio && req.method==='POST' && ['/g0/transcribe','/g0/speak'].includes(req.url))return await voiceRequest(req,res,send);
      if(dataScope)return await dataRequest(req,send,dataScope);
      if(studio && req.method==='GET' && req.url==='/g0/models'){try{send(200,{models:await listG0Models()});}catch{send(503,{error:'Ollama unavailable'});}return;}
      if(studio?.missionControl && req.method==='GET' && req.url.startsWith('/mission-delivery?')){
        try{const q=new URL(req.url,'http://localhost').searchParams;const job=(await studio.missionControl.status()).jobs.find(j=>j.id===q.get('id')&&j.digest===q.get('digest'));
        if(!q.has('file')){send(200,{files:(await deliveryFiles(job)).map(({name,size})=>({name,size}))});return;}
        const f=await openDelivery(job,q.get('file'));res.writeHead(200,{'content-type':'application/zip','content-length':f.size,'content-disposition':'attachment; filename="'+f.name+'"','cache-control':'no-store','x-content-type-options':'nosniff'});const stream=f.handle.createReadStream();stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
        }catch(e){if(!res.headersSent)send(409,{error:e.message});else res.destroy();}return;
      }
      // Alpha.19: keep runtime actions behind existing local origin and bearer checks.
      if(studio?.applicationRuntime && studio.missionControl && req.method==='GET' && (req.url==='/application-runtime'||req.url.startsWith('/application-runtime?'))){
        try{
          const q=new URL(req.url,'http://localhost').searchParams;
          if(!q.size){send(200,await studio.applicationRuntime.status());return;}
          if(q.size!==2||!q.has('id')||!q.has('digest'))throw Error('Invalid runtime discovery request');
          const job=(await studio.missionControl.status()).jobs.find(j=>j.id===q.get('id')&&j.digest===q.get('digest'));
          send(200,await studio.applicationRuntime.discover(job));
        }catch(e){send(409,{error:e.message});}return;
      }
      if(studio?.missionControl && req.method==='GET' && req.url==='/missions'){try{send(200,await studio.missionControl.status());}catch(e){send(409,{error:e.message});}return;}
      if(studio?.journalImport && req.method==='POST' && req.url==='/journals/import'){try{send(200,await studio.journalImport());}catch{send(409,{error:'Journal setup or import failed; check local vault and registry locks.'});}return;}
      if(studio && req.method==='GET' && req.url==='/overview'){send(200,await studio.overview());return;}
      if(studio && req.method==='DELETE' && /^\/history\/[a-f0-9-]{36}$/.test(req.url??'')){send(queue.remove(req.url.slice(9))?200:409,{removed:!queue.get(req.url.slice(9))});return;}
      if(req.method==='GET'&&req.url==='/tasks'){send(200,queue.list());return;}
      const journal=studio?.journal;
      if(journal && req.method==='DELETE' && /^\/schedules\/[a-f0-9-]{36}$/.test(req.url)){
        journal.cancelTask(req.url.slice(11));
        send(200,{cancelRequested:true});
        return;
      }
      const documents=studio?.documents;
      const documentPath=/^\/documents\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(req.url);
      if(documents && documentPath && req.method==='DELETE'){
        const removed=documents.remove(documentPath[1]);
        send(removed?200:404,{removed});
        return;
      }
      if(req.method==='POST' && (req.url==='/tasks'||(studio?.missionControl && req.url==='/missions')||(studio?.applicationRuntime&&studio.missionControl&&req.url==='/application-runtime')||(studio?.journalCompose && req.url==='/journals/compose')||(studio && req.url==='/g0/chat')||(journal && req.url==='/schedules')||(documents && ['/documents','/documents/search'].includes(req.url)))){
        if(req.headers['content-type']!=='application/json'){send(415,{error:'JSON required'});return;}
        let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>65536){send(413,{error:'Body too large'});return;}chunks.push(chunk);}
        const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if(req.url==='/application-runtime'){
          try{
            if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['action','id','digest','candidate','confirm'].includes(k))||!['launch','stop','restart'].includes(body.action)||body.confirm!==true)throw Error('Explicit runtime confirmation required');
            const job=body.action==='stop'?null:(await studio.missionControl.status()).jobs.find(j=>j.id===body.id&&j.digest===body.digest);
            send(200,await studio.applicationRuntime.action(body,job));
          }catch(e){send(409,{error:e.message});}return;
        }
        if(req.url==='/missions'){try{send(200,await studio.missionControl.action(body));}catch(e){send(409,{error:e.message});}return;}
        if(req.url==='/journals/compose'){try{send(201,await studio.journalCompose(body));}catch{send(409,{error:'Journal write failed; check fields and vault.'});}return;}
        if(req.url==='/g0/chat'){
          const controller=new AbortController();
          const cancel=()=>controller.abort();res.once('close',cancel);
          try{
            if(req.headers.accept==='application/x-ndjson'){
              res.writeHead(200,{'content-type':'application/x-ndjson','cache-control':'no-store','x-content-type-options':'nosniff'});
              const emit=event=>{if(!res.destroyed)res.write(JSON.stringify(event)+'\n');};
              const reply=await g0Chat(body,{signal:controller.signal,onDelta:delta=>emit({delta})});
              if(!res.destroyed){emit(reply.status===200?{done:true,...reply.body}:{error:reply.body.error});res.end();}
            }else{const reply=await g0Chat(body,{signal:controller.signal});if(!res.destroyed)send(reply.status,reply.body);}
          }finally{res.off('close',cancel);}return;
        }
        if(req.url==='/schedules'){
          if(!body||Object.keys(body).some(k=>!['agent','objective','due','key','confirm'].includes(k)))throw new TypeError();
          send(201,{id:journal.scheduleTask(body)});
          return;
        }
        if(req.url==='/documents'){
          if(!body || Object.keys(body).some(k=>!['source','content'].includes(k)))throw new TypeError();
          send(201,{id:documents.ingest(body)});
          return;
        }
        if(req.url==='/documents/search'){
          if(!body || Object.keys(body).length!==1 || typeof body.query!=='string' ||
             body.query.length>256 || body.query.trim().split(/\s+/).length>12)throw new TypeError();
          send(200,await documents.retrieve(body.query));
          return;
        }
        if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['agent','objective'].includes(k)))throw new TypeError('Invalid body');
        send(202,queue.submit(body.agent,body.objective));return;
      }
      const match=/^\/tasks\/([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.exec(req.url??'');
      if(match&&req.method==='GET'){const job=queue.get(match[1]);send(job?200:404,job??{error:'Not found'});return;}
      if(match&&req.method==='DELETE'){const job=queue.cancel(match[1]);send(job?200:404,job??{error:'Not found'});return;}
      send(404,{error:'Not found'});
    }catch{if(!res.headersSent)send(400,{error:'Request rejected'});}
  });
  let opening,closing;
  return {listen(port=0){if(opening||closing)return Promise.reject(Error("Server already started or closed"));return opening=new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{server.removeListener('error',reject);resolve(server.address());});});},close(){
    return closing??=(async()=>{
      try{await opening;}catch{return;}
      if(server.listening)await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));
    })();
  }};
}
export function createIntegratedAgency(config,{manager,onEvent,queue:limits}={}){
  const foundation=createConfiguredRuntime(config,{manager,onEvent});const queue=new TaskQueue(foundation.runtime,limits);return {...foundation,queue,createServer:options=>createAgencyServer(queue,options)};
}

// Trusted local SDK. Never forward credentials through redirects.
export function createAgencyClient({baseUrl, token, timeoutMs=10000}={}) {
  const url = new URL(baseUrl);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new TypeError('Expected loopback HTTP origin');
  if (typeof token !== 'string' || !/^[A-Za-z0-9._~-]{32,256}$/.test(token)) throw new TypeError('Invalid API token');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) throw new TypeError('Invalid timeout');
  const path = id => { if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) throw new TypeError('Invalid task ID'); return '/tasks/'+id; };
  async function request(route, method='GET', body) {
    const response = await fetch(new URL(route,url), {method, redirect:'error', signal:AbortSignal.timeout(timeoutMs), headers:{authorization:'Bearer '+token, ...(body === undefined ? {} : {'content-type':'application/json'})}, ...(body === undefined ? {} : {body:JSON.stringify(body)})});
    if (!response.ok) throw new Error('Agency request failed: '+response.status);
    return response.json();
  }
  return Object.freeze({
    schedule:task=>request('/schedules','POST',task),
    cancelSchedule:id=>request(path(id).replace('/tasks/','/schedules/'),'DELETE'),
    ingest:(source,content)=>request('/documents','POST',{source,content}),
    search:query=>request('/documents/search','POST',{query}),
    removeDocument:id=>request(path(id).replace('/tasks/','/documents/'),'DELETE'),
    list:()=>request('/tasks'), submit:(agent,objective)=>request('/tasks','POST',{agent,objective}), get:id=>request(path(id)), cancel:id=>request(path(id),'DELETE')});
}
