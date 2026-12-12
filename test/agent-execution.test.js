import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runTurn} from '../src/engine/turn.js';
import {OpenAICompatibleProvider} from '../src/providers/openai-compatible.js';
import {GeminiProvider} from '../src/providers/gemini.js';
import {ProviderManager} from '../src/providers/manager.js';
import {classify} from '../src/exec/bash.js';
import {detectEdit} from '../src/edit/detect.js';

test('agent actually writes approved file and returns result to provider; off blocks writes', async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pw-agent-'));
 try {
 for(const exec of ['ask','off']) {
 const file=path.join(dir,exec+'.txt'); let round=0; const history=[{role:'user',content:'create file'}];
 const manager={providers:new Map(),parseTarget:()=>({provider:'openai',model:'mock'}),async *stream(req){
 if(round++===0) yield {type:'tool_call',id:'one',name:'bash',arguments:{command:`cat > ${file} <<'EOF'\nhello\nEOF`}};
 else {const result=req.messages.at(-1).content[0]; assert.equal(result.is_error,exec==='off'); yield {type:'text',text:'done'};}
 }};
 await runTurn({client:manager,history,exec,confirmEditHunks:async()=> 'all'});
 assert.equal(round,2); assert.equal(fs.existsSync(file),exec==='ask'); if(exec==='ask')assert.equal(fs.readFileSync(file,'utf8'),'hello\n');
 }
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
test('OpenAI fragmented calls and result wire format',async()=>{
 const old=globalThis.fetch;let body;
 globalThis.fetch=async(_,opts)=>{body=JSON.parse(opts.body);return new Response([{choices:[{delta:{tool_calls:[{index:0,id:'x',function:{name:'bash',arguments:'{"command":'}}]}}]},{choices:[{delta:{tool_calls:[{index:0,function:{arguments:'"pwd"}'}}]},finish_reason:'tool_calls'}]}].map(x=>'data: '+JSON.stringify(x)+'\n').join(''));};
 try {const p=new OpenAICompatibleProvider({id:'openai',baseUrl:'http://mock',model:'mock'});const events=[];for await(const e of p.stream({messages:[{role:'assistant',content:[{type:'tool_use',id:'old',name:'bash',input:{command:'pwd'}}]},{role:'user',content:[{type:'tool_result',tool_use_id:'old',content:'ok'}]}],tools:[{name:'bash',input_schema:{type:'object'}}]}))events.push(e);assert.equal(body.tools[0].function.name,'bash');assert.equal(body.messages[1].role,'tool');assert.equal(events[0].arguments.command,'pwd');}finally{globalThis.fetch=old;}
});
test('Gemini includes function declarations and results',()=>{const p=new GeminiProvider({baseUrl:'http://mock'});const b=p.body([{role:'assistant',content:[{type:'tool_use',id:'a',name:'bash',input:{command:'pwd'}}]},{role:'user',content:[{type:'tool_result',tool_use_id:'a',content:'ok'}]}],'',100,undefined,[{name:'bash',input_schema:{type:'object'}}]);assert.equal(b.tools[0].functionDeclarations[0].name,'bash');assert.equal(b.contents[1].parts[0].functionResponse.name,'bash');});
test('fallback off and conservative command classification',()=>{const p=Object.create(ProviderManager.prototype);p.cfg={fallbackEnabled:false,fallbackOrder:['b']};p.providers=new Map([['a',{}],['b',{}]]);assert.deepEqual(p.order('a'),['a']);assert.equal(classify('ls; touch file'),'ask');assert.equal(classify('python -c "print(1)"'),'ask');assert.equal(classify('ls -l'),'allow');assert.equal(detectEdit("cat > x <<'EOF'\nabc\nEOF").content,'abc\n');});
