// Read-only local integration checks. No credentials, downloads or agent execution.
import {access} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {listG0Models,G0_MODEL} from '../src/agency/g0-chat.js';
import {journalDesktopConfig,journalDesktopStatus} from '../ground-zerro/journal-desktop.mjs';
const results=[];
async function check(name,fn){try{results.push({name,ok:true,detail:await fn()});}catch(e){results.push({name,ok:false,detail:e.message});}}
const root=join(homedir(),'.local/share/promptworks-g0-voice');
await check('Ollama',async()=>{const models=await listG0Models();if(!models.includes(G0_MODEL))throw Error('Default model missing: '+G0_MODEL);return models.join(', ');});
await check('Voice dependencies',async()=>{const r=spawnSync(join(root,'venv/bin/python'),['-c','import piper, faster_whisper'],{timeout:30000,encoding:'utf8'});if(r.status!==0)throw Error('Voice imports failed; run npm run install:g0-voice');return 'Piper and Whisper import successfully';});
for(const file of ['whisper/model.bin','en_US-bryce-medium.onnx','en_US-bryce-medium.onnx.json'])await check('Voice file '+file,async()=>{await access(join(root,file));return 'Present';});
await check('Obsidian URI handler',async()=>{const r=spawnSync('xdg-mime',['query','default','x-scheme-handler/obsidian'],{encoding:'utf8',timeout:5000});if(r.status!==0||!r.stdout.trim())throw Error('No registered Obsidian URI handler');return r.stdout.trim();});
await check('Dedicated journal',async()=>{const status=await journalDesktopStatus(journalDesktopConfig());if(!status.ready)throw Error('Journal not ready; use Set up / register journal in Studio');return 'Journal readable (Obsidian registration not verified)';});
await check('GNOME service registration',async()=>{const r=spawnSync('systemctl',['--user','show','promptworks-agency-studio.service','--property=LoadState','--value'],{encoding:'utf8',timeout:5000});if(r.status!==0||r.stdout.trim()!=='loaded')throw Error('Studio service not loaded in this user session');return 'Loaded';});
for(const r of results)console.log(`${r.ok?'PASS':'FAIL'} ${r.name}: ${r.detail}`);
console.log('These checks do not certify live audio, inference, vault registration or browser behavior.');
if(results.some(r=>!r.ok))process.exitCode=1;
