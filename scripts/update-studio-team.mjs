#!/usr/bin/env node
// Regenerate the checked-in, offline Home roster only. No configuration is changed.
import {readFileSync,writeFileSync} from 'node:fs';
import {updateStudioTeam} from '../ground-zerro/studio-team.mjs';
const catalog=JSON.parse(readFileSync(new URL('../ground-zerro/agent-profiles.json',import.meta.url),'utf8'));
const file=new URL('../src/agency/studio/index.html',import.meta.url);
const existing=readFileSync(file,'utf8'), updated=updateStudioTeam(existing,catalog);
if(process.argv.includes('--check')){
 if(updated!==existing){console.error('Studio Team directory is out of sync. Run node scripts/update-studio-team.mjs.');process.exitCode=1;}
 else console.log('Studio Team roster is current.');
}else{
 if(updated!==existing)writeFileSync(file,updated,'utf8');
 console.log('Studio Team roster generated from '+catalog.length+' declared profiles.');
}
