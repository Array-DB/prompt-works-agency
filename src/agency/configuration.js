// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Trusted host configuration, never model-generated configuration.
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { createAgency } from './index.js';
import { AgentRuntime, TaskStore } from './runtime.js';
import { GovernancePolicy, AuditLog } from './governance.js';
function section(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !keys.includes(k))) throw new TypeError('Invalid Agency configuration section');
  return value;
}
function pathValue(value, base) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) throw new TypeError('Invalid storage path');
  return resolve(base, value);
}
export function validateAgencyConfig(input, base = process.cwd()) {
  const c = section(input, ['schemaVersion','project','runtime','governance','persistence','audit','recovery']);
  if (c.schemaVersion !== 1) throw new TypeError('Unsupported configuration schema');
  const project = section(c.project ?? {}, ['name','framework']);
  if (Object.values(project).some(v => typeof v !== 'string')) throw new TypeError('Invalid project metadata');
  const r = section(c.runtime ?? {}, ['maxSteps','maxDurationMs']);
  const g = section(c.governance ?? {}, ['allowedTools']);
  const p = section(c.persistence ?? {}, ['enabled','directory']);
  const a = section(c.audit ?? {}, ['enabled','path']);
  const recovery = section(c.recovery ?? {}, ['automaticReplay']);
  if (recovery.automaticReplay !== undefined && recovery.automaticReplay !== false) throw new TypeError('Automatic replay is unsupported');
  for (const x of [p,a]) if (x.enabled !== undefined && typeof x.enabled !== 'boolean') throw new TypeError('Invalid enabled flag');
  const maxSteps = r.maxSteps ?? 8, maxDurationMs = r.maxDurationMs ?? 30000;
  const allowedTools = g.allowedTools ?? [];
  if (!Array.isArray(allowedTools) || allowedTools.some(x => typeof x !== 'string' || !/^[a-z][a-z0-9-]*$/.test(x))) throw new TypeError('Invalid allowedTools');
  new GovernancePolicy({maxSteps,maxDurationMs,allowedTools});
  return Object.freeze({schemaVersion:1,project:Object.freeze({...project}),runtime:Object.freeze({maxSteps,maxDurationMs}),governance:Object.freeze({allowedTools:Object.freeze([...new Set(allowedTools)])}),persistence:Object.freeze({enabled:p.enabled ?? false,directory:pathValue(p.directory ?? './agency-data/tasks',base)}),audit:Object.freeze({enabled:a.enabled ?? false,path:pathValue(a.path ?? './agency-data/audit.jsonl',base)}),recovery:Object.freeze({automaticReplay:false})});
}
export async function loadAgencyConfig(file) {
  const path = resolve(file);
  return validateAgencyConfig(JSON.parse(await readFile(path,'utf8')),dirname(path));
}
export function createConfiguredRuntime(config, {manager,onEvent,auditKey,auditCheckpoint} = {}) {
  const c = validateAgencyConfig(config);
  if(!c.audit.enabled&&(auditKey!==undefined||auditCheckpoint!==undefined))throw Error("Enable audit logging before supplying a key");
  const agency = createAgency({manager,allowedTools:c.governance.allowedTools});
  const runtime = new AgentRuntime(agency,{onEvent,defaults:c.runtime,policy:new GovernancePolicy({...c.runtime,...c.governance}),store:c.persistence.enabled ? new TaskStore(c.persistence.directory) : undefined,audit:c.audit.enabled ? new AuditLog(c.audit.path,{key:auditKey,checkpoint:auditCheckpoint}) : undefined});
  return {agency,runtime,config:c};
}
