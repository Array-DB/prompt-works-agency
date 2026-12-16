// CPU-only local benchmark. Fixed synthetic prompt; no chat history or agent tools.
import {performance} from 'node:perf_hooks';
import {totalmem,freemem,cpus} from 'node:os';
import {pathToFileURL} from 'node:url';
import {listG0Models,G0_MODEL} from '../src/agency/g0-chat.js';
const endpoint='http://127.0.0.1:11434/api/chat';
export async function benchmark(model,{fetcher=fetch,clock=()=>performance.now()}={}){
 if(!(await listG0Models(fetcher)).includes(model))throw Error('Model not installed locally: '+model);
 const start=clock(),freeBefore=freemem();let first=null,final=null,buffer='';
 const response=await fetcher(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(180000),headers:{'content-type':'application/json'},body:JSON.stringify({model,stream:true,messages:[{role:'user',content:'Explain what a JavaScript function is in three short sentences, with one example.'}],options:{num_gpu:0,num_ctx:4096,num_predict:96,temperature:0,seed:42},keep_alive:'10m'})});
 if(!response.ok||!response.body)throw Error('Ollama benchmark request failed: '+response.status);
 function consume(line){if(!line.trim())return;const event=JSON.parse(line);if(event.error)throw Error('Ollama inference failed');if(event.message?.content&&first===null)first=clock()-start;if(event.done)final=event;}
 const decoder=new TextDecoder();for await(const chunk of response.body){buffer+=decoder.decode(chunk,{stream:true});const lines=buffer.split('\n');buffer=lines.pop();for(const line of lines)consume(line);if(buffer.length>1048576)throw Error('Oversized stream record');}buffer+=decoder.decode();consume(buffer);
 if(!final||first===null)throw Error('Incomplete benchmark response');
 const ms=n=>Number.isFinite(n)?n/1e6:null;
 return {model,firstTokenMs:first,wallMs:clock()-start,loadMs:ms(final.load_duration),promptMs:ms(final.prompt_eval_duration),generatedTokens:final.eval_count??null,tokensPerSecond:final.eval_duration>0&&Number.isFinite(final.eval_count)?final.eval_count*1e9/final.eval_duration:null,systemFreeBytesBefore:freeBefore,systemFreeBytesAfter:freemem()};
}
async function main(){const args=process.argv.slice(2);if(args.includes('--help')){console.log('npm run studio:benchmark -- [--model NAME] [--runs 1-5] [--json]');return;}let models=[],runs=2,json=false;for(let i=0;i<args.length;i++){if(args[i]==='--model'&&args[i+1])models.push(args[++i]);else if(args[i]==='--runs')runs=Number(args[++i]);else if(args[i]==='--json')json=true;else throw Error('Unknown or incomplete option: '+args[i]);}if(!Number.isInteger(runs)||runs<1||runs>5||models.length>5)throw Error('Use 1–5 runs and at most five models');if(!models.length)models=[G0_MODEL];const results=[];for(const model of models)for(let i=0;i<runs;i++){const result=await benchmark(model);results.push({...result,run:i+1});if(!json)console.log(result);}const report={hardware:{cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalBytes:totalmem()},results};if(json)console.log(JSON.stringify(report,null,2));else console.log('System memory snapshots are not model RSS or peak memory. First run may already be warm.');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
