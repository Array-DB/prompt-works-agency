// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// A dedicated SQLite transaction owns the directory until shutdown or process exit.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {join} from 'node:path';

export function claimDirectory(root){
  mkdirSync(root,{recursive:true,mode:0o700});
  const file=join(root,'ownership.db');
  closeSync(openSync(file,'a',0o600));
  const owner=new DatabaseSync(file);
  try {owner.exec('BEGIN IMMEDIATE');}
  catch(error){
    owner.close();
    if(error.errcode===5)throw new Error('Research directory already in use');
    throw error;
  }
  return {close(){owner.close();}};
}
