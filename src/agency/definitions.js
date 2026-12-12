// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Store definitions only. The live host supplies every permission at resolution.
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,openSync,closeSync} from 'node:fs';
import {dirname} from 'node:path';

export function definitions(file,kind,restore){
  if(file===undefined)return ()=>{};
  if(typeof file!=='string'||!file||file===':memory:')throw TypeError('Expected persistent registry');
  mkdirSync(dirname(file),{recursive:true,mode:0o700});
  closeSync(openSync(file,'a',0o600));
  const db=new DatabaseSync(file);
  try {
    db.exec('CREATE TABLE IF NOT EXISTS definitions_v1(kind TEXT,ref TEXT,value TEXT NOT NULL,PRIMARY KEY(kind,ref))');
    for(const row of db.prepare('SELECT ref,value FROM definitions_v1 WHERE kind=? ORDER BY rowid').iterate(kind)){
      if(restore(JSON.parse(row.value)).ref!==row.ref)throw Error('Definition identity mismatch');
    }
  } finally {db.close();}
  return entry=>{
    const db=new DatabaseSync(file);
    try {
      db.exec('BEGIN IMMEDIATE');
      const insert=db.prepare('INSERT INTO definitions_v1 VALUES(?,?,?)');
      for(const row of Array.isArray(entry)?entry:[entry])insert.run(kind,row.ref,JSON.stringify(row));
      db.exec('COMMIT');
    } finally {db.close();}
  };
}
