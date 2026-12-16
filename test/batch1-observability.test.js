import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,linkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {TraceCollector} from '../src/agency/security-observability.js';
import {AuditLog} from '../src/agency/audit-log.js';
const task={id:'a',status:'running',steps:[]};
function directory(t){const dir=mkdtempSync(join(tmpdir(),'pw-observe-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
test('trace rejects non-scalar metadata without recording it',()=>{const c=new TraceCollector();for(const patch of [{id:''},{status:{secret:'private'}},{correlationId:{secret:'private'}},{id:'a'.repeat(257)}])assert.throws(()=>c.record({type:'started',task:{...task,...patch}}),/Invalid trace/);assert.equal(c.list().length,0);c.record({type:'started',task});assert.equal(c.list().length,1);c.close();});
test('cooperating persistent trace writers refresh retained events on write',t=>{const file=join(directory(t),'trace.db');const a=new TraceCollector({file,limit:2}),b=new TraceCollector({file,limit:2});t.after(()=>{a.close();b.close();});a.record({type:'started',task});b.record({type:'started',task:{...task,id:'b'}});assert.deepEqual(b.list().map(e=>e.taskId),['a','b']);a.record({type:'started',task:{...task,id:'c'}});assert.deepEqual(a.list().map(e=>e.taskId),['b','c']);});
test('audit rejects hard-linked writer lock',async t=>{const dir=directory(t),file=join(dir,'audit');writeFileSync(join(dir,'other'),'');linkSync(join(dir,'other'),file+'.writer.db');await assert.rejects(new AuditLog(file).record('started',task),/Unsafe audit lock/);});
