import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,linkSync,symlinkSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {saveMaintainOrder} from '../src/protocols/maintainOrder.js';
import {OrganizationPolicy} from '../src/agency/procedures.js';
import {installSchedule} from '../src/commands/maintain-order.js';
function fixture(t){const dir=mkdtempSync(join(tmpdir(),'pw-b3-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));return dir;}
test('inventory rejects public state directory',t=>{const dir=fixture(t);mkdirSync(join(dir,'.prompt-works'),{mode:0o755});assert.throws(()=>saveMaintainOrder(dir),/private, owned/);});
test('policy rejects hard links and public files, shares valid denials',t=>{const dir=fixture(t);const file=join(dir,'policy');const a=new OrganizationPolicy(file);a.deny('tool','read',{confirm:true});const b=new OrganizationPolicy(file);assert.throws(()=>b.check('tool','read'),/denied/);a.close();b.close();linkSync(file,join(dir,'alias'));assert.throws(()=>new OrganizationPolicy(file),/Unsafe/);const publicFile=join(dir,'public');writeFileSync(publicFile,'',{mode:0o644});assert.throws(()=>new OrganizationPolicy(publicFile),/Unsafe/);});
test('schedule rejects redirected unit directory before systemctl',t=>{const dir=fixture(t);const old=process.env.XDG_CONFIG_HOME;t.after(()=>{if(old===undefined)delete process.env.XDG_CONFIG_HOME;else process.env.XDG_CONFIG_HOME=old;});process.env.XDG_CONFIG_HOME=dir;mkdirSync(join(dir,'systemd'));mkdirSync(join(dir,'elsewhere'));symlinkSync(join(dir,'elsewhere'),join(dir,'systemd','user'));assert.throws(()=>installSchedule(),/Unsafe unit directory/);});
