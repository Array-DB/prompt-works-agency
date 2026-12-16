// Batch 39: descriptive catalog only; no dispatch, credentials or executable hooks.
import {boundedRead} from './bounded-storage.mjs';
const divisions = [
 ['executive','Executive & Operations','project-planning'],
 ['software','Software Engineering','software-design'],
 ['web','Web Development','web-design'],
 ['linux','Native Linux Development','desktop-design'],
 ['ai','AI Engineering','model-evaluation'],
 ['agents','Agent Development','workflow-design'],
 ['game','Game Development','game-design'],
 ['film','Film Production','storyboarding'],
 ['music','Music Production','composition'],
 ['image','Image Production','visual-design'],
 ['research','Research & Analytics','literature-review'],
 ['verification','Independent Verification','test-planning']
];
const identifier = /^[a-z][a-z0-9-]{0,63}$/;
const fields = ['id','name','division','role','version','talents','skills','capabilities','dependencies'];
function strings(value){return Array.isArray(value)&&value.length<=64&&value.every(x=>typeof x==='string'&&identifier.test(x))&&new Set(value).size===value.length;}
export function createAgentCatalog(profiles){
 if(!Array.isArray(profiles)||profiles.length>256)throw Error('Invalid catalog size');
 const ids=new Set();
 const records=profiles.map(p=>{
  if(!p||Object.keys(p).length!==fields.length||!fields.every(k=>Object.hasOwn(p,k))||!identifier.test(p.id)||typeof p.id!=='string'||ids.has(p.id)||!divisions.some(d=>d[0]===p.division)||!['name','role','version'].every(k=>typeof p[k]==='string'&&p[k].trim()&&p[k].length<=256)||!['talents','skills','capabilities','dependencies'].every(k=>strings(p[k])))throw Error('Invalid agent profile');
  ids.add(p.id);
  return {...structuredClone(p),status:'declared',evidence:[],permissions:[],authorized:false};
 });
 return Object.freeze({list:()=>structuredClone(records),get:id=>structuredClone(records.find(p=>p.id===id)??null),findCapability:id=>structuredClone(records.filter(p=>p.capabilities.includes(id)))});
}
export function defaultAgentProfiles(){return divisions.map(([division,name,capability])=>({id:division+'-specialist',name,division,role:name+' planning specialist',version:'0.1.0',talents:[],skills:[],capabilities:[capability],dependencies:[]}));}
export async function loadAgentCatalog(path){return createAgentCatalog(JSON.parse(await boundedRead(path,1024*1024)));}
