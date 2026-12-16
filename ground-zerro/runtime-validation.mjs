import {verifyEngineering} from './engineering-pipeline.mjs';
// Private loopback: fixed project ports cannot collide with host listeners.
export async function verifyIsolated(plan){
 const probe=await verifyEngineering(plan.cwd,['unshare','--user','--map-root-user','--net','--pid','--fork','--kill-child','--','sh','-c','ip link set lo up']);
 if(probe.status!=='passed')return {...probe,output:'Private runtime unavailable; no project checker executed. Install iproute2 and enable permitted user namespaces.\n'+probe.output};
 return verifyEngineering(plan.cwd,['unshare','--user','--map-root-user','--net','--pid','--fork','--kill-child','--','sh','-c','ip link set lo up && exec "$@"','validation',...plan.argv]);
}
