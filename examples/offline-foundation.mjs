import {createFoundation} from '../src/agency/index.js';
const foundation=createFoundation({schemaVersion:1},{manager:{selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})}});
try {const task=await foundation.gateway.run('assistant','Calculate 6 times 7');console.log(JSON.stringify({status:task.status,answer:task.answer,services:Object.keys(foundation.services),metrics:foundation.services.traces.metrics()},null,2));}finally{await foundation.close();}
