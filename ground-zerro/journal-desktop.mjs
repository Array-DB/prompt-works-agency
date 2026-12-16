// Local journal bridge: fixed dedicated vault, explicit import, no execution.
import {homedir} from 'node:os';
import {join} from 'node:path';
import {readJournal,JOURNAL} from './journal-intake.mjs';
import {setupObsidianJournal} from './obsidian-vault.mjs';
export function journalDesktopConfig(home=homedir()){
 const base=join(home,'PromptWorks-G0');
 return {vault:join(base,'Obsidian','Prompt Works G0 Journals'),registry:join(base,'Journal Data','registry'),continuity:join(base,'Journal Data','continuity')};
}
export async function journalDesktopStatus(config){
 if(!config?.vault)return {available:false};
 let ready=false;try{await readJournal(config.vault);ready=true;}catch{}
 return {available:true,ready,vault:config.vault,uri:ready?'obsidian://open?path='+encodeURIComponent(join(config.vault,JOURNAL)):null};
}
export function createJournalDesktop(config){
 let busy=false;
 return async()=>{
  if(busy)throw Error('Journal import already running');
  busy=true;try{await setupObsidianJournal({...config,snapshots:false});return await journalDesktopStatus(config);}finally{busy=false;}
 };
}
