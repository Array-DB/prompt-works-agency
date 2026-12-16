// Batch 82: public, descriptive Home roster derived from the bundled catalog.
// This module renders HTML only. It never consults runtime agents or authorizes tasks.
import {createAgentCatalog} from './agent-registry.mjs';

const divisions=Object.freeze({
 executive:{icon:'briefcase-business',description:'Defines project scope, priorities and operational plans.'},
 software:{icon:'code',description:'Plans software architecture, implementation and maintainability.'},
 web:{icon:'globe',description:'Plans accessible interfaces and web application architecture.'},
 linux:{icon:'terminal',description:'Plans Linux desktop applications, packaging and integration.'},
 ai:{icon:'brain-circuit',description:'Plans model evaluation and AI system design.'},
 agents:{icon:'network',description:'Plans agent workflows, responsibilities and coordination.'},
 game:{icon:'gamepad',description:'Plans game mechanics, systems and player experiences.'},
 film:{icon:'film',description:'Plans storyboards, scenes and film production workflows.'},
 music:{icon:'music',description:'Plans composition, arrangements and audio production.'},
 image:{icon:'image',description:'Plans visual concepts, image assets and art direction.'},
 research:{icon:'search',description:'Plans literature reviews, analytical questions and evidence gathering.'},
 verification:{icon:'shield-check',description:'Plans independent tests and reviews against acceptance criteria.'}
});
export const studioTeamIcons=Object.freeze([...new Set(Object.values(divisions).map(d=>d.icon))]);
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const titleCase=value=>value.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
const BEGIN='<!-- STUDIO_TEAM_BEGIN -->', END='<!-- STUDIO_TEAM_END -->';
export function renderStudioTeam(profiles){
 const roster=createAgentCatalog(profiles).list();
 return `<section class="studio-team" aria-labelledby="studioTeamTitle">
  <div class="studio-team-heading">
    <div><h2 id="studioTeamTitle">The Team Behind</h2><p>Planning profiles from the Agency Studio agent registry.</p></div>
    <span class="studio-team-count"><img src="/icons/network.svg" width="17" height="17" alt=""/> ${roster.length} specialists</span>
  </div>
  <a class="studio-team-lead" href="#agentG0Panel">
    <img class="studio-team-avatar" src="/agent-g0.webp" width="76" height="76" loading="lazy" alt=""/>
    <span class="studio-team-lead-copy"><strong>Agent G0 <span>— The Asset</span></strong><small>Ground Zerro's official mascot and orchestration concept</small></span>
    <span class="studio-team-about">About Agent G0 <span aria-hidden="true">→</span></span>
  </a>
  <ul class="studio-team-grid" aria-label="Specialist profiles">
${roster.map(profile=>{
  const {icon,description}=divisions[profile.division];
  return `    <li class="studio-team-card" data-profile-id="${escape(profile.id)}">
      <div class="studio-team-card-heading">
        <span class="studio-team-icon"><img src="/icons/${icon}.svg" width="24" height="24" loading="lazy" alt=""/></span>
        <div><h3>${escape(profile.name)}</h3><span class="studio-team-role">Planning specialist</span></div>
      </div>
      <p>${escape(description)}</p>
      <div class="studio-team-capabilities">${profile.capabilities.map(capability=>`<span>${escape(titleCase(capability))}</span>`).join('')}</div>
    </li>`;
 }).join('\n')}
  </ul>
  <p class="studio-team-note"><img src="/icons/shield-check.svg" width="16" height="16" alt=""/> Declared planning roles, not live agent status or execution permissions.</p>
</section>`;
}
export function updateStudioTeam(html,profiles){
 const start=html.indexOf(BEGIN),end=html.indexOf(END);
 if(start<0||end<=start||html.indexOf(BEGIN,start+BEGIN.length)>=0||html.indexOf(END,end+END.length)>=0)throw Error('Expected exactly one ordered Studio Team marker pair');
 return html.slice(0,start)+BEGIN+'\n'+renderStudioTeam(profiles)+'\n'+html.slice(end);
}
