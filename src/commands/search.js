import pc from 'picocolors';
import { runSearchAgents, AGENT_NAMES } from '../search/agents.js';

export async function runSearchCommand({ args, opts }) {
  const query = args.query.join(' ').trim();
  if (!query) throw new Error('Usage: prompt-works search "your query"');

  const out = await runSearchAgents({
    query,
    agents: opts.agent || ['duckduckgo'],
    limit: opts.limit,
    domain: opts.domain,
  });

  if (opts.json) {
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  console.log(pc.bold(`Search: ${out.query}`));
  console.log(pc.dim(`Agents: ${out.digest.ok_agents.join(', ') || '(none)'}`));
  for (const f of out.digest.failed_agents) console.log(pc.yellow(`△ ${f.agent}: ${f.error}`));

  const rows = out.digest.data_points.slice(0, opts.digest ? 12 : opts.limit);
  for (const r of rows) {
    const tag = r.domain_related ? pc.cyan('domain✓') : pc.dim('domain—');
    console.log(`\n${pc.cyan('•')} ${pc.bold(r.title || '(untitled)')} ${pc.dim(`[${r.agent} #${r.rank}]`)} ${tag} ${pc.dim(`score ${r.score}`)}`);
    console.log(pc.dim(`  ${r.domain}`));
    console.log(`  ${r.url}`);
  }

  if (opts.digest) {
    console.log(`\n${pc.bold('Paired sets')}`);
    for (const p of out.digest.paired_sets.slice(0, 8)) console.log(`- ${p.domain} — ${p.count} hit(s), ${p.agents.join('+')}`);
    console.log(`\n${pc.bold('Predicted best domains')}`);
    for (const p of out.digest.predicted.slice(0, 8)) console.log(`- ${p.domain}: ${p.confidence} (${p.reason})`);
  }
}

export function searchAgentHelp() {
  return AGENT_NAMES.join(', ') + ', all';
}
