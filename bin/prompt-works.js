#!/usr/bin/env node
process.stdout.on('error', e=>{if(e.code==='EPIPE')process.exit(0);});
process.stderr.on('error', e=>{if(e.code==='EPIPE')process.exit(0);});
import { launchLegacy } from './legacy-launch.js';
try {
  const bare=process.argv.length===2;
  const inline=process.argv.length===3&&process.argv[2]==='--in-terminal';
  if(!(bare&&await launchLegacy())) {
    const {run}=await import('../src/cli.js');
    if(bare||inline){
      if(!process.stdin.isTTY||!process.stdout.isTTY){await run([...process.argv.slice(0,2),'--help']);}
      else {process.env.PROMPT_WORKS_LEGACY_WINDOW='1';await run([...process.argv.slice(0,2),'--provider','chatgpt','chat']);}
    } else await run(process.argv);
  }
} catch(err){console.error(`\n✖ ${err?.message||err}`);if(process.env.DEBUG)console.error(err.stack);process.exitCode=1;}
