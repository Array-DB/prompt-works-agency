// Batch 82: verify the shipped static roster and the catalog boundary.
// No browser or framework dependency is required to exercise the exact generator.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultAgentProfiles} from './agent-registry.mjs';
import {renderStudioTeam,updateStudioTeam,studioTeamIcons} from './studio-team.mjs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const profiles=JSON.parse(read('./agent-profiles.json'));
const html=read('../src/agency/studio/index.html');
const roster=renderStudioTeam(profiles);

test('Home contains the complete bundled specialist directory directly after its original artwork',()=>{
 assert.deepEqual(profiles,defaultAgentProfiles());
 const artwork=html.indexOf('class="home-original-art"');
 const team=html.indexOf('<!-- STUDIO_TEAM_BEGIN -->');
 const chat=html.indexOf('class="home-chat"');
 assert.ok(artwork>=0&&artwork<team&&team<chat);
 assert.match(html.slice(artwork,team),/<\/figure>\s*$/);
 assert.equal(updateStudioTeam(html,profiles),html);
 assert.deepEqual([...roster.matchAll(/data-profile-id="([^"]+)"/g)].map(m=>m[1]),profiles.map(p=>p.id));
 assert.match(roster,/12 specialists<\/span>/);
 assert.equal([...roster.matchAll(/<li class="studio-team-card"/g)].length,12);
 assert.match(roster,/href="#agentG0Panel"/);
 assert.match(html,/data-view="agentG0Panel"/);
});

test('each public profile has its own icon, identity and declared capability',()=>{
 for(const profile of profiles){
  const card=roster.split('data-profile-id="'+profile.id+'"')[1].split('</li>')[0];
  assert.ok(card.includes(profile.name.replaceAll('&','&amp;')),profile.id);
  assert.match(card,/Planning specialist/);
  assert.match(card,/src="\/icons\/[a-z-]+\.svg"/);
  for(const capability of profile.capabilities){
   const label=capability.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase());
   assert.ok(card.includes(label),profile.id+': '+label);
  }
 }
 assert.equal(studioTeamIcons.length,12);
 assert.equal(new Set([...roster.matchAll(/class="studio-team-icon"><img src="\/icons\/([a-z-]+)\.svg"/g)].map(m=>m[1])).size,12);
 const server=read('../src/agency/studio.js');
 assert.match(server,/\.\.\.studioTeamIcons/);
 for(const icon of studioTeamIcons){
  assert.match(icon,/^[a-z-]+$/);
  const svg=read('../src/agency/studio/icons/'+icon+'.svg');
  assert.match(svg,/<svg\b/);assert.match(svg,/<\/svg>/);
  assert.doesNotMatch(svg,/<script\b|\bon\w+=|<foreignObject\b/i);
 }
});

test('the public directory signals planning-only authority and escapes profile names',()=>{
 assert.match(roster,/not live agent status or execution permissions/);
 assert.doesNotMatch(roster,/<(?:button|form|input|script)\b/i);
 assert.ok(profiles.every(p=>!Object.hasOwn(p,'authorized')));
 const [first]=profiles;
 const marked={...first,name:'<img src=x onerror=alert(1)> & "name"'};
 const escaped=renderStudioTeam([marked]);
 assert.match(escaped,/&lt;img src=x onerror=alert\(1\)&gt; &amp; &quot;name&quot;/);
 assert.doesNotMatch(escaped,/<img src=x/);
 assert.throws(()=>renderStudioTeam([{...first,authorized:true}]),/Invalid agent profile/);
});

test('generation is deterministic, preserves the surrounding page and rejects malformed marker pairs',()=>{
 const template='before<!-- STUDIO_TEAM_BEGIN -->old<!-- STUDIO_TEAM_END -->after';
 const generated=updateStudioTeam(template,profiles);
 assert.ok(generated.startsWith('before<!-- STUDIO_TEAM_BEGIN -->'));
 assert.ok(generated.endsWith('<!-- STUDIO_TEAM_END -->after'));
 assert.equal(updateStudioTeam(generated,profiles),generated);
 for(const invalid of ['no markers','<!-- STUDIO_TEAM_END --><!-- STUDIO_TEAM_BEGIN -->',template+'<!-- STUDIO_TEAM_BEGIN -->']){
  assert.throws(()=>updateStudioTeam(invalid,profiles),/marker pair/);
 }
});

test('team styling is section-scoped, uses a responsive card grid and small-phone single column',()=>{
 const css=read('../src/agency/studio/studio.css').split('/* Batch 82')[1];
 assert.match(css,/#home \.studio-team \{[\s\S]*?grid-column:1\/-1/);
 assert.match(css,/#home \.studio-team-grid \{[\s\S]*?repeat\(auto-fit,minmax\(min\(100%,220px\),1fr\)\)/);
 assert.match(css,/@media\(max-width:520px\)[\s\S]*?#home \.studio-team-grid \{grid-template-columns:1fr/);
});
