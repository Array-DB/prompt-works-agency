import { throwHttp, readLines } from './base.js';
export class GeminiProvider {
  constructor({apiKey,baseUrl,model,models=[]}) { this.id='gemini'; this.name='Google Gemini'; Object.assign(this,{apiKey,baseUrl:baseUrl.replace(/\/$/,''),model,configuredModels:models}); }
  isConfigured(){return Boolean(this.apiKey)}
  async status(){if(!this.apiKey)return{configured:false,connected:false,label:'Not Configured'};try{const r=await fetch(`${this.baseUrl}/models`,{headers:{'x-goog-api-key':this.apiKey},redirect:'error',signal:AbortSignal.timeout(2500)});return{configured:true,connected:r.ok,label:r.ok?'Connected':`HTTP ${r.status}`}}catch{return{configured:true,connected:false,label:'Unavailable'}}}
  async listModels(){if(!this.apiKey)return this.configuredModels;try{const r=await fetch(`${this.baseUrl}/models`,{headers:{'x-goog-api-key':this.apiKey},redirect:'error',signal:AbortSignal.timeout(4000)});if(!r.ok)return this.configuredModels;const j=await r.json();return [...new Set([...this.configuredModels,...(j.models||[]).map(m=>(m.name||'').replace(/^models\//,''))])]}catch{return this.configuredModels}}
  body(messages,system,maxTokens,temperature,tools=[]){
    const names = new Map();
    const contents = [];
    for (const m of messages || []) {
      const parts = [];
      for (const b of typeof m.content==='string'?[{type:'text',text:m.content}]:m.content||[]) {
        if(b.type==='text' && b.text) parts.push({text:b.text});
        if(b.type==='tool_use') {names.set(b.id,b.name);parts.push({functionCall:{name:b.name,args:b.input}});}
        if(b.type==='tool_result') parts.push({functionResponse:{name:names.get(b.tool_use_id),response:{result:b.content,is_error:!!b.is_error}}});
      }
      if(parts.length) contents.push({role:m.role==='assistant'?'model':'user',parts});
    }
    const b={contents,generationConfig:{maxOutputTokens:maxTokens}};
    if(system)b.systemInstruction={parts:[{text:system}]};
    if(temperature!==undefined)b.generationConfig.temperature=temperature;
    if(tools.length)b.tools=[{functionDeclarations:tools.map(t=>({name:t.name,description:t.description,parametersJsonSchema:t.input_schema}))}];
    return b;
  }
  async complete({signal,messages,model=this.model,system='',maxTokens=4096,temperature}){const r=await fetch(`${this.baseUrl}/models/${encodeURIComponent(model)}:generateContent`,{signal,method:'POST',redirect:'error',headers:{'content-type':'application/json','x-goog-api-key':this.apiKey},body:JSON.stringify(this.body(messages,system,maxTokens,temperature))});if(!r.ok)await throwHttp(this.id,r);const j=await r.json();return{text:j.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'',model,usage:j.usageMetadata||{},raw:j}}
  async *stream({signal,messages,model=this.model,system='',maxTokens=4096,temperature,tools=[]}){const r=await fetch(`${this.baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,{signal,method:'POST',redirect:'error',headers:{'content-type':'application/json','x-goog-api-key':this.apiKey},body:JSON.stringify(this.body(messages,system,maxTokens,temperature,tools))});if(!r.ok)await throwHttp(this.id,r);let seq=0;for await(const line of readLines(r.body)){if(!line.startsWith('data:'))continue;let j;try{j=JSON.parse(line.slice(5).trim())}catch{continue}if(j.error)throw new Error(j.error.message);for(const p of j.candidates?.[0]?.content?.parts||[]){if(p.functionCall)yield{type:'tool_call',id:p.functionCall.id||`gemini-${Date.now()}-${seq++}`,name:p.functionCall.name,arguments:p.functionCall.args||{}};}const text=j.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');if(text)yield{type:'text',text};if(j.candidates?.[0]?.finishReason)yield{type:'done',reason:j.candidates[0].finishReason,usage:j.usageMetadata||{}}}}
}
