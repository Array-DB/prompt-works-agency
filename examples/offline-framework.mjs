import {randomBytes} from 'node:crypto';
import {createIntegratedAgency} from '../src/agency/index.js';
const manager={selectStartup:()=> 'mock',parseTarget:()=>({}),complete:async()=>({text:JSON.stringify({type:'finish',answer:'42'})})};
const framework=createIntegratedAgency({schemaVersion:1},{manager});
const token=randomBytes(32).toString('hex');
const server=framework.createServer({token});
const {port}=await server.listen();
const url=`http://127.0.0.1:${port}/tasks`;
const headers={authorization:`Bearer ${token}`,'content-type':'application/json'};
try{const response=await fetch(url,{method:'POST',headers,body:JSON.stringify({agent:'assistant',objective:'Calculate 6 times 7'})});if(response.status!==202)throw Error('Submission failed');let job=await response.json();for(let i=0;i<100&&['queued','running'].includes(job.status);i++){await new Promise(r=>setTimeout(r,10));job=await (await fetch(`${url}/${job.id}`,{headers})).json();}if(job.status!=='completed'||job.result.answer!=='42')throw Error('Demo failed');console.log(JSON.stringify(job,null,2));}finally{framework.queue.close();await server.close();}
