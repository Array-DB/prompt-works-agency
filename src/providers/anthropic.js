import { AnthropicClient } from '../client.js';
import { messages as api } from '../api/messages.js';

export class AnthropicProvider {
  constructor(cfg) { this.id='anthropic'; this.name='Anthropic'; this.model=cfg.providers.anthropic.model; this.cfg=cfg; this.client=new AnthropicClient({ ...cfg, apiKey: cfg.providers.anthropic.apiKey, baseUrl: cfg.providers.anthropic.baseUrl, model: this.model }); }
  isConfigured() { return Boolean(this.client.oauth?.access_token); }
  async status() { if (!this.isConfigured()) return { configured:false, connected:false, label:'Not Configured' }; try { await this.client.request('GET','/v1/models',{query:{limit:1}}); return {configured:true,connected:true,label:'Connected'}; } catch { return {configured:true,connected:false,label:'Unavailable'}; } }
  async listModels() { try { const r=await this.client.request('GET','/v1/models',{query:{limit:100}}); return [...new Set([this.model,...(r.data||[]).map(m=>m.id)])]; } catch { return [this.model]; } }
  async complete({signal,messages,model=this.model,system='',maxTokens=4096,temperature}) { const body={model,max_tokens:maxTokens,messages}; if(system) body.system=system; if(temperature!==undefined) body.temperature=temperature; const r=await api.create(this.client,body,signal); return {text:(r.content||[]).filter(b=>b.type==='text').map(b=>b.text).join(''),model:r.model||model,usage:r.usage||{},raw:r}; }
  async *stream({signal,messages,model=this.model,system='',maxTokens=4096,temperature}) {
    const body={model,max_tokens:maxTokens,messages};
    if(system) body.system=system;
    if(temperature!==undefined) body.temperature=temperature;
    let usage={}, reason, stopped=false;
    for await (const ev of api.stream(this.client,body,signal)) {
      if(ev.event==='error') throw new Error(ev.json?.error?.message||ev.data);
      if(ev.event==='message_start') usage={...usage,...ev.json?.message?.usage};
      else if(ev.event==='content_block_delta'&&ev.json?.delta?.type==='text_delta') yield {type:'text',text:ev.json.delta.text};
      else if(ev.event==='message_delta') {
        usage={...usage,...ev.json?.usage};
        reason=ev.json?.delta?.stop_reason??reason;
      } else if(ev.event==='message_stop') { stopped=true; break; }
    }
    if(!stopped || !reason) throw new Error('Incomplete Anthropic message stream');
    yield {type:'done',reason,usage};
  }
}
