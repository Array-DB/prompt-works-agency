// Explicit, local setup for a dedicated PromptWorks Obsidian vault.
// Run with three separate directories. Repeat to register edited source notes;
// existing starter files are preserved. --snapshots opts in to publication.
import {setupObsidianJournal} from '../ground-zerro/obsidian-vault.mjs';
const args=process.argv.slice(2);
const snapshots=args.at(-1)==='--snapshots';
if(snapshots)args.pop();
if(args.length!==3||args.some(a=>a.startsWith('--'))){
 console.error('Usage: node examples/setup-obsidian-journal.mjs VAULT REGISTRY CONTINUITY [--snapshots]');
 process.exitCode=1;
}else{
 try{
  const [vault,registry,continuity]=args;
  const result=await setupObsidianJournal({vault,registry,continuity,snapshots});
  console.log(JSON.stringify(result,null,2));
  console.log('Open the vault folder in Obsidian, then open Home.md. Setup did not authorize execution.');
 }catch(error){
  console.error('Journal setup failed:',error.message);
  process.exitCode=1;
 }
}
