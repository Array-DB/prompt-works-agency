import {smoke} from './studio-smoke.mjs';
try {
 const results=await smoke({url:process.env.STUDIO_URL,token:process.env.STUDIO_TOKEN});
 for(const r of results) console.log(`${r.ok?'PASS':'FAIL'} ${r.name}`);
 if(results.some(r=>!r.ok))process.exitCode=1;
} catch {console.error('Supply STUDIO_URL (canonical loopback root) and STUDIO_TOKEN privately.');process.exitCode=1;}
