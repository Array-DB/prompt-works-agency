// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Field encryption for one trusted local SQLite owner. No key is persisted.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';

export function configureMemory(db,{memoryKey,migrateMemory=false}={}){
  if(memoryKey!==undefined && (!(memoryKey instanceof Uint8Array)||memoryKey.length!==32))
    throw TypeError('Expected a 32-byte memory key');
  const key=memoryKey===undefined?null:Buffer.from(memoryKey);
  function seal(value,id,owner,kind,field){
    if(!key)return value;
    const nonce=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',key,nonce);
    cipher.setAAD(Buffer.from(JSON.stringify([id,owner,kind,field])));
    const body=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
    return Buffer.concat([nonce,cipher.getAuthTag(),body]).toString('base64');
  }
  function open(value,id,owner,kind,field){
    if(!key)return value;
    const bytes=Buffer.from(value,'base64');
    if(bytes.length<28||bytes.toString('base64')!==value)throw Error('Invalid memory envelope');
    const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12),{authTagLength:16});
    decipher.setAAD(Buffer.from(JSON.stringify([id,owner,kind,field])));
    decipher.setAuthTag(bytes.subarray(12,28));
    return Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8');
  }
  db.function('pw_write',{directOnly:true},seal);
  db.function('pw_read',{directOnly:true},open);
  db.exec('BEGIN IMMEDIATE');
  try {
    const exists=name=>db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
    const marked=exists('memory_encryption_v1');
    if(marked){
      if(!key)throw Error('Encrypted memory requires key');
      const marker=db.prepare('SELECT proof FROM memory_encryption_v1 WHERE id=1').get();
      if(!marker||open(marker.proof,'proof','','','')!=='memory-v1')throw Error('Invalid memory key');
    }
    if(key){
      const tables=[
        ['agency_memory_v1','owner','kind',['content']],
        ['agency_shared_memory_v1','team','author',['content','source']]
      ];
      for(const [table,owner,kind,fields] of tables){
        if(!exists(table))continue;
        if(!marked && db.prepare('SELECT 1 FROM '+table+' LIMIT 1').get()){
          if(migrateMemory!==true)throw Error('Back up memory and explicitly confirm migration');
          const changes=fields.map(f=>`${f}=pw_write(${f},id,${owner},${kind},'${f}')`);
          db.exec('UPDATE '+table+' SET '+changes.join(','));
        }
        // Previous application versions cannot silently append plaintext.
        for(const operation of ['INSERT','UPDATE']){
          db.exec(`CREATE TRIGGER IF NOT EXISTS guard_${table}_${operation}
            BEFORE ${operation} ON ${table} BEGIN
              SELECT CASE WHEN pw_encrypted_writer() IS NOT 1 THEN RAISE(ABORT,'Encrypted writer required') END;
            END`);
        }
      }
      db.function('pw_encrypted_writer',()=>1);
      if(!marked){
        db.exec('CREATE TABLE memory_encryption_v1(id INTEGER PRIMARY KEY,proof TEXT NOT NULL)');
        db.prepare('INSERT INTO memory_encryption_v1 VALUES(1,?)').run(seal('memory-v1','proof','','',''));
      }
    }
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
}
