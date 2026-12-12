// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Bind a local principal at listener creation. No request chooses its tenant.
export async function dataRequest(req,send,{memory,knowledge,guard,writable}){
  guard();
  const match=/^\/(memory|documents)(?:\/(search|[a-f0-9-]{36}))?$/.exec(req.url);
  if(!match)return send(404,{error:'Unknown data route'});
  const [,kind,action]=match;
  const records=kind==='memory';
  if(action!=='search'&&!writable)return send(403,{error:'Read only'});
  if(req.method==='DELETE'&&action&&action!=='search'){
    const removed=records?memory.forget(action):knowledge.remove(action);
    return send(removed?200:404,{removed});
  }
  if(req.method!=='POST'||(action&&action!=='search'))return send(405,{error:'Method rejected'});
  if(req.headers['content-type']!=='application/json')return send(415,{error:'JSON required'});
  let size=0;
  const parts=[];
  for await(const part of req){
    if((size+=part.length)>65536)return send(413,{error:'Body too large'});
    parts.push(part);
  }
  const body=JSON.parse(Buffer.concat(parts).toString());
  const keys=action?['query']:records?['content']:['source','content'];
  if(!body||Object.keys(body).length!==keys.length||keys.some(k=>typeof body[k]!=='string'||!body[k].trim()))
    return send(400,{error:'Invalid fields'});
  guard();
  if(action){
    if(body.query.length>256||body.query.trim().split(/\s+/).length>12)throw Error('Query too large');
    const hits=records?memory.search({query:body.query,kind:'episodic'}):await knowledge.retrieve(body.query);
    guard();
    return send(200,hits);
  }
  const id=records?memory.remember({kind:'episodic',content:body.content}).id:knowledge.ingest(body);
  send(201,{id});
}
