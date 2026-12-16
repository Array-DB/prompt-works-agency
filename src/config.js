// Multi-provider configuration loader. Environment variables override
// ~/.promptworks-legacy/config.json, which overrides ./.env and defaults.
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const DIR=path.join(os.homedir(),'.promptworks-legacy');
const FILE=path.join(DIR,'config.json');
function parseDotenv(file){if(!fs.existsSync(file))return{};const out={};for(const raw of fs.readFileSync(file,'utf8').split(/\r?\n/)){const line=raw.trim();if(!line||line.startsWith('#'))continue;const i=line.indexOf('=');if(i<0)continue;let v=line.slice(i+1).trim();if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);out[line.slice(0,i).trim()]=v;}return out}
function split(v,fallback=[]){return String(v||'').split(',').map(x=>x.trim()).filter(Boolean).length?String(v||'').split(',').map(x=>x.trim()).filter(Boolean):fallback}
// Do not let a project choose credential files, executable paths, or
// destinations for credentials inherited from a trusted host.
const projectOptions=new Set([
  'DEFAULT_PROVIDER','PROVIDER_FALLBACK_ENABLED','PROVIDER_FALLBACK_ORDER',
  'OPENAI_API_KEY','ANTHROPIC_API_KEY','PROMPT_WORKS_API_KEY','GOOGLE_API_KEY','GEMINI_API_KEY',
  'OPENROUTER_API_KEY','OPENROUTER_SITE_URL','OPENROUTER_APP_NAME','BRAVE_SEARCH_API_KEY',
  'GOOGLE_CSE_ID','GOOGLE_SEARCH_CX','GOOGLE_SEARCH_API_KEY','PROMPT_WORKS_DEFAULT_MODEL',
  'ANTHROPIC_VERSION','ANTHROPIC_ADMIN_KEY'
]);
function projectDefaults(){
  const file=path.join(process.cwd(),'.env');
  const st=fs.lstatSync(file,{throwIfNoEntry:false});
  if(!st?.isFile()||st.size>131072)return;
  const trusted=process.env.PROMPT_WORKS_TRUST_PROJECT_ENDPOINTS==='1';
  for(const [k,v] of Object.entries(parseDotenv(file))){
    const model=/^(OPENAI|ANTHROPIC|GOOGLE|GEMINI|OLLAMA|OPENROUTER|CHATGPT)_MODELS?$/.test(k);
    const endpoint=/^(OPENAI|ANTHROPIC|GOOGLE|OLLAMA|OPENROUTER)_BASE_URL$/.test(k);
    if(projectOptions.has(k)||model||(trusted&&(endpoint||k==='AUTO_INSTALL_OLLAMA'))){
      if(process.env[k]===undefined)process.env[k]=v;
    }
  }
}
export function loadConfig(){
 projectDefaults();
 let home={};try{home=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch{}
 const defaultProvider=process.env.DEFAULT_PROVIDER||home.defaultProvider||'anthropic';
 const providers={
  chatgpt:{model:process.env.CHATGPT_MODEL||home.providers?.chatgpt?.model||'default',models:['default'],sandbox:process.env.CHATGPT_CODEX_SANDBOX||home.providers?.chatgpt?.sandbox||'read-only'},
  openai:{apiKey:process.env.OPENAI_API_KEY||home.providers?.openai?.apiKey||'',baseUrl:process.env.OPENAI_BASE_URL||home.providers?.openai?.baseUrl||'https://api.openai.com/v1',model:process.env.OPENAI_MODEL||home.providers?.openai?.model||'gpt-5-mini',models:split(process.env.OPENAI_MODELS,['gpt-5-mini','gpt-5'])},
  anthropic:{apiKey:process.env.ANTHROPIC_API_KEY||process.env.PROMPT_WORKS_API_KEY||home.providers?.anthropic?.apiKey||home.apiKey||'',baseUrl:process.env.ANTHROPIC_BASE_URL||home.providers?.anthropic?.baseUrl||home.baseUrl||'https://api.anthropic.com',model:process.env.ANTHROPIC_MODEL||process.env.PROMPT_WORKS_DEFAULT_MODEL||home.providers?.anthropic?.model||home.model||'claude-sonnet-4-5',models:split(process.env.ANTHROPIC_MODELS,['claude-sonnet-4-5'])},
  gemini:{apiKey:process.env.GOOGLE_API_KEY||process.env.GEMINI_API_KEY||home.providers?.gemini?.apiKey||'',baseUrl:process.env.GOOGLE_BASE_URL||home.providers?.gemini?.baseUrl||'https://generativelanguage.googleapis.com/v1beta',model:process.env.GOOGLE_MODEL||process.env.GEMINI_MODEL||home.providers?.gemini?.model||'gemini-2.5-pro',models:split(process.env.GOOGLE_MODELS,['gemini-2.5-pro','gemini-2.5-flash'])},
  ollama:{baseUrl:process.env.OLLAMA_BASE_URL||home.providers?.ollama?.baseUrl||'http://localhost:11434',openaiBaseUrl:(process.env.OLLAMA_BASE_URL||home.providers?.ollama?.baseUrl||'http://localhost:11434').replace(/\/$/,'')+'/v1',model:process.env.OLLAMA_MODEL||home.providers?.ollama?.model||'qwen3:4b-instruct-2507-q4_K_M',models:split(process.env.OLLAMA_MODELS,[process.env.OLLAMA_MODEL||'qwen3:4b-instruct-2507-q4_K_M'])},
  openrouter:{apiKey:process.env.OPENROUTER_API_KEY||home.providers?.openrouter?.apiKey||'',baseUrl:process.env.OPENROUTER_BASE_URL||home.providers?.openrouter?.baseUrl||'https://openrouter.ai/api/v1',model:process.env.OPENROUTER_MODEL||home.providers?.openrouter?.model||'openai/gpt-5-mini',models:split(process.env.OPENROUTER_MODELS,['openai/gpt-5-mini']),siteUrl:process.env.OPENROUTER_SITE_URL||'',appName:process.env.OPENROUTER_APP_NAME||'prompt-works'},
 };
 const selected=providers[defaultProvider]||providers.anthropic;
 return{defaultProvider,providers,fallbackEnabled:String(process.env.PROVIDER_FALLBACK_ENABLED??home.fallbackEnabled??'true').toLowerCase()!=='false',fallbackOrder:split(process.env.PROVIDER_FALLBACK_ORDER,home.fallbackOrder||['anthropic','chatgpt','openai','gemini','ollama','openrouter']),autoInstallOllama:String(process.env.AUTO_INSTALL_OLLAMA??home.autoInstallOllama??'false').toLowerCase()==='true',apiKey:providers.anthropic.apiKey,adminKey:process.env.ANTHROPIC_ADMIN_KEY||home.adminKey||'',baseUrl:providers.anthropic.baseUrl,version:process.env.ANTHROPIC_VERSION||home.version||'2023-06-01',model:`${defaultProvider}:${selected.model}`,user:process.env.USER||process.env.USERNAME||''};}
export function saveConfig(patch){
  fs.mkdirSync(DIR,{recursive:true,mode:0o700});
  if(!fs.lstatSync(DIR).isDirectory())throw Error('Unsafe config directory');
  const stat=fs.lstatSync(FILE,{throwIfNoEntry:false});
  let cur={};
  if(stat){
    if(!stat.isFile()||stat.nlink!==1)throw Error('Unsafe config file');
    try{cur=JSON.parse(fs.readFileSync(FILE,'utf8'));}catch{throw Error('Invalid config file');}
    if(!cur||Array.isArray(cur)||typeof cur!=='object')throw Error('Invalid config file');
  }
  const providers={...(cur.providers||{})};
  for(const [k,v] of Object.entries(patch.providers||{}))providers[k]={...(providers[k]||{}),...v};
  const merged={...cur,...patch,providers};
  const tmp=path.join(DIR,'.config-'+randomUUID());
  try{
    fs.writeFileSync(tmp,JSON.stringify(merged,null,2),{flag:'wx',mode:0o600,flush:true});
    fs.renameSync(tmp,FILE);
  }finally{fs.rmSync(tmp,{force:true});}
  return merged;
}
export function configPath(){return FILE}
