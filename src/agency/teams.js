// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
import {definitions} from './definitions.js';
import { randomUUID } from 'node:crypto';
const validId = value => typeof value === 'string' && /^[a-z][a-z0-9-]{0,79}$/.test(value);
export class AgentTeams {
  #agency; #teams = new Map();
  #save; #restored=new Set();
  constructor(agency,{file}={}) {
    this.#agency=agency;
    this.#save=definitions(file,'team',row=>{
      const team=this.register(row);
      this.#restored.add(team.id);
      return {ref:team.id};
    });
  }
  register({id, members}) {
    if (!validId(id) || (this.#teams.has(id)&&!this.#restored.has(id)) || !Array.isArray(members) || !members.length || members.length > 20) throw new TypeError('Invalid or duplicate team');
    const seen = new Set();
    const entries = members.map(member => {
      if (!member || !validId(member.agent) || !validId(member.role) || seen.has(member.agent)) throw new TypeError('Invalid or duplicate team member');
      this.#agency.agents.get(member.agent); seen.add(member.agent);
      return Object.freeze({agent:member.agent, role:member.role});
    });
    const team = Object.freeze({id, members:Object.freeze(entries)});
    if(this.#restored.has(id)){
      const existing=this.get(id);
      if(JSON.stringify(existing)!==JSON.stringify(team))throw Error('Stored team mismatch');
      this.#restored.delete(id);
      return existing;
    }
    this.#save?.({...team,ref:id});
    this.#teams.set(id,team); return team;
  }
  get(id) { const team = this.#teams.get(id); if (!team) throw new Error('Unknown team'); return team; }
  list() { return [...this.#teams.values()]; }
  async save(store) { return store.save({schema:1,teams:this.list()}); }
  async restore(store,id) {
    const data = await store.load(id);
    if (data?.schema !== 1 || !Array.isArray(data.teams)) throw new Error('Invalid team snapshot');
    const staged = new AgentTeams(this.#agency);
    for (const team of [...this.list(),...data.teams]) staged.register(team);
    this.#save(data.teams.map(t=>({...staged.get(t.id),ref:t.id})));
    this.#teams = staged.#teams; return this.list();
  }
}
// Host-mediated mailbox. Sender identity is asserted by trusted host code.
export class TeamMailbox {
  #team; #messages = []; #limit;
  constructor(team,{maxMessages=100}={}) {
    if (!Number.isInteger(maxMessages) || maxMessages<1 || maxMessages>10000) throw new RangeError('Invalid message limit');
    this.#team = new Set(team.members.map(m=>m.agent)); this.#limit=maxMessages;
  }
  send({from,to,body}) {
    if (!this.#team.has(from) || !this.#team.has(to)) throw new Error('Message member denied');
    if (typeof body !== 'string' || !body.trim() || body.length>16000) throw new TypeError('Invalid message body');
    if (this.#messages.length>=this.#limit) throw new RangeError('Mailbox capacity exceeded');
    const message=Object.freeze({id:randomUUID(),from,to,body,createdAt:new Date().toISOString()});
    this.#messages.push(message); return message;
  }
  inbox(agent) { if (!this.#team.has(agent)) throw new Error('Message member denied'); return this.#messages.filter(m=>m.to===agent); }
}
