import pc from 'picocolors';
export async function runProviderModels({manager,json=false}){const rows=await manager.models();if(json){console.log(JSON.stringify(rows,null,2));return}console.log(pc.bold('Providers\n'));for(const r of rows){console.log(`${r.configured?pc.green('✓'):pc.dim('○')} ${r.name}`);for(const m of r.models)console.log(`    • ${m}`);console.log('')}}
