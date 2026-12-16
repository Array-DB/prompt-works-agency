import {runRuntime} from './runtime.mjs';
const controller=new AbortController();
for(const name of ['SIGINT','SIGTERM'])process.on(name,()=>controller.abort());
try{console.log(JSON.stringify(await runRuntime({cycles:Number(process.argv[2]??1),intervalMs:Number(process.argv[3]??1000),signal:controller.signal}),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
