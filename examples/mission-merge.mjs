import {mergeMission} from '../ground-zerro/controlled-merge.mjs';
const [workspace,source,baseline,approval]=process.argv.slice(2);
if(!workspace||!source||! /^[a-f0-9]{40,64}$/.test(baseline||'')||approval!=='--approve')throw Error('Usage: npm run mission:merge -- WORKSPACE SOURCE BASELINE --approve (inspect diff and tests first)');
console.log('Merged commit:',await mergeMission({workspace,source,baseline,approved:true}));
