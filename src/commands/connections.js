import pc from 'picocolors';
export async function runConnections({manager,json=false}){const rows=await manager.statuses();if(json){console.log(JSON.stringify(rows,null,2));return}console.log(pc.bold('Providers\n'));for(const r of rows)console.log(`${r.connected?pc.green('✓'):r.configured?pc.yellow('!'):pc.dim('○')} ${r.name.padEnd(16)} ${r.label}`)}
