// Read-only acceptance packet. Never promotes historical decisions or certifies a release.
import {fileURLToPath} from 'node:url';
import {inspectRelease} from './release-audit.mjs';
import {acceptanceReport} from '../ground-zerro/acceptance.mjs';
export const liveChecks = Object.freeze([
 'GNOME install, launch, restart and rollback',
 'Browser layout, chat streaming and cancellation',
 'Ollama inference and hardware benchmark',
 'Microphone transcription and Piper playback',
 'Obsidian vault registration and journal opening',
 'Approved Agent Clean apply and rollback in disposable files'
]);
export async function productionPacket(root) {
 const audit=await inspectRelease(root);
 const acceptance=await acceptanceReport(root);
 const gates=[...audit.checks,
 {name:'Full production checks',status:'unverified',command:'npm run production:check'},
 {name:'Fresh dependency audit',status:'unverified',command:'npm audit --audit-level=high'},
 ...liveChecks.map(name=>({name,status:'unverified'}))];
 return {release:audit.release,generatedAt:new Date().toISOString(),status:'blocked',productionCertified:false,gates,acceptance:{accepted:acceptance.accepted,open:acceptance.open,inputs:acceptance.inputs,gaps:acceptance.requirements.filter(r=>r.decision==='Open')},scope:'Read-only evidence packet; live and full-suite results require independent review.'};
}
if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]) {
 try {console.log(JSON.stringify(await productionPacket(fileURLToPath(new URL('../',import.meta.url))),null,2));process.exitCode=1;}
 catch(error){console.error('Acceptance packet failed:',error.message);process.exitCode=1;}
}
