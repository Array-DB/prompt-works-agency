import {readFileSync} from 'node:fs';
// Only bundled public documentation; never scan user files or credentials.
const sources=['README.md','ARCHITECTURE.md','FOUNDATION.md','FEATURE-MATRIX.md','docs/AGENCY.md','docs/GROUND-ZERRO.md','docs/DESKTOP-LAUNCHER.md','docs/RELEASE-5.29.0-alpha.1.md'];
// Stable identity from the bundled README overview and capabilities.
export const G0_PROJECT_IDENTITY = 'PROMPTWORKS AGI-G0 — GROUND ZERRO is the current host project: Prompt Works Agency, a source-available multi-provider AI developer CLI and agentic framework. Agency Studio is its local browser interface. It supports agent orchestration, teams, governed tools, memory, research and developer workflows. This is a development alpha, not production-certified. Ask Chat conversations are temporary.';
const localReference=/\b(?:this|our|your|the)\s+(?:project|app(?:lication)?|software|platform|system|product|studio|framework|codebase)\b/i;
const chunks=[];
for(const name of sources){
 try{const content=readFileSync(new URL('../../'+name,import.meta.url),'utf8');for(const section of content.split(/\n(?=#{1,4} )/)){for(let i=0;i<section.length;i+=850)chunks.push({name,text:section.slice(i,i+850)});}}catch{}
}
// Route silently on the server. Recent user turns resolve short follow-ups.
export function isG0ProductQuestion(question, history=[]){
 const product=/\b(?:prompt[ -]?works|ground[ -]?zerr?o|agency studio|g0 framework|agent g0|our framework|this framework|our agents|studio|framework)\b/i;
 if(product.test(question)||localReference.test(question))return true;
 return /^(?:and\b|what about\b|how (?:does|do|can|is) (?:it|that|they|i)\b|(?:its|their)\b|tell me more\b)/i.test(question.trim()) && history.some(m=>m.role==='user'&&(product.test(m.content)||localReference.test(m.content)));
}
export function g0Knowledge(question, history=[]){
 if(!isG0ProductQuestion(question,history))return '';
 if(localReference.test(question))question+=' Prompt Works Agency Ground Zerro overview capabilities';
 if(!isG0ProductQuestion(question))question=history.filter(m=>m.role==='user').map(m=>m.content).join(' ').slice(-1500)+' '+question;
 const terms=[...new Set(question.toLowerCase().match(/[a-z0-9_-]{3,}/g)||[])].filter(t=>!['the','and','what','how','can','you','does','about','tell','with','for','are','this'].includes(t));
 if(!terms.length)return '';
 const ranked=chunks.map(c=>({ ...c,score:terms.reduce((n,t)=>n+(c.text.toLowerCase().includes(t)?1:0),0)})).filter(c=>c.score>0).sort((a,b)=>b.score-a.score).slice(0,3);
 return (ranked.length?ranked:chunks.filter(c=>c.name==='README.md').slice(0,3)).map(c=>`Source: ${c.name}\n${c.text}`).join('\n\n');
}
