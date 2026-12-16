import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openTransactionJournal} from './transaction-journal.mjs';
test('transaction restart preserves uncertain operations and blocks duplicate dispatch',async()=>{const dir=await mkdtemp(join(tmpdir(),'g0-tx-'));let j;try{j=await openTransactionJournal(dir);await j.prepare('one');await j.start('one');await j.close();j=await openTransactionJournal(dir);assert.equal(j.list()[0].state,'uncertain');await assert.rejects(j.start('one'));await assert.rejects(j.prepare('one'));await j.prepare('two');await j.start('two');await j.commit('two');await assert.rejects(j.start('two'));await j.close();j=await openTransactionJournal(dir);assert.equal(j.list()[1].state,'committed');}finally{await j?.close();await rm(dir,{recursive:true,force:true});}});
