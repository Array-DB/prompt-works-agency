import {runEffectoMotor} from './effecto-motor.mjs';
const controller=new AbortController();process.once('SIGINT',()=>controller.abort());
try{console.log(JSON.stringify(await runEffectoMotor({rotors:Number(process.argv[2]??2),signal:controller.signal}),null,2));}catch(e){console.error(e.message);process.exitCode=1;}
