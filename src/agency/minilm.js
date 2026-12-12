// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Optional trusted local runtime. No downloads or executable model code.
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const expected=['6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452',
  'be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037'];
export async function miniLMEmbeddings({runtime,Tokenizer,modelFile,tokenizerFile}){
  const files=await Promise.all([modelFile,tokenizerFile].map(path=>readFile(path)));
  if(files.some((data,i)=>createHash('sha256').update(data).digest('hex')!==expected[i]))
    throw Error('MiniLM model or tokenizer digest mismatch');
  const tokenizer=new Tokenizer(JSON.parse(files[1]),{});
  const session=await runtime.InferenceSession.create(files[0],{intraOpNumThreads:2,interOpNumThreads:1,executionProviders:['cpu']});
  let closed=false,closing;
  const active=new Set();
  async function encode(text,signal){
    signal?.throwIfAborted();
    if(typeof text!=='string'||!text.trim()||text.length>16000)throw Error('Invalid MiniLM input');
    const {ids}=tokenizer.encode(text,{add_special_tokens:false});
    if(!ids.length)throw Error('No input tokens');
    const sum=Array(384).fill(0);
    // Keep every token in long chunks. Each window has its own CLS and SEP.
    for(let start=0;start<ids.length;start+=254){
      signal?.throwIfAborted();
      const tokens=[101,...ids.slice(start,start+254),102];
      const tensor=items=>new runtime.Tensor('int64',BigInt64Array.from(items,BigInt),[1,tokens.length]);
      const output=await session.run({input_ids:tensor(tokens),attention_mask:tensor(tokens.map(()=>1)),token_type_ids:tensor(tokens.map(()=>0))});
      signal?.throwIfAborted();
      const state=output.last_hidden_state;
      if(state?.dims.join(',')!=='1,'+tokens.length+',384')throw Error('Invalid MiniLM output');
      for(let i=0;i<state.data.length;i++)sum[i%384]+=state.data[i];
    }
    const norm=Math.hypot(...sum);
    if(!Number.isFinite(norm)||!norm)throw Error('Invalid embedding norm');
    return sum.map(x=>x/norm);
  }
  return Object.freeze({id:'all-MiniLM-L6-v2:window254:'+expected[0],dimensions:384,
    async embed(text,{signal}={}){
      if(closed)throw Error('Embedding provider closed');
      const job=encode(text,signal);
      active.add(job);
      try{return await job;}finally{active.delete(job);}
    },
    close(){closed=true;return closing??=Promise.allSettled([...active]).then(()=>session.release());}
  });
}
