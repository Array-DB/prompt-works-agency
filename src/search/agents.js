// Search agents — vanilla fetch + small HTML/JSON parsers, no SDKs.
// Each provider is intentionally isolated so one broken API never poisons the
// whole run. Output is normalized into the same result shape, then digested
// into data points, paired domains, matches, and lightweight predictions.

const DEFAULT_LIMIT = 8;
const USER_AGENT = 'PromptWorks-Agency/5 (terminal search)';
const TIMEOUT_MS = 12_000;

export const AGENT_NAMES = ['duckduckgo', 'brave', 'google', 'reddit', 'github', 'huggingface'];

export async function runSearchAgents({ query, agents = ['duckduckgo'], limit = DEFAULT_LIMIT, domain, fetchImpl = fetch, signal }) {
  signal?.throwIfAborted();
  const request = fetchImpl;
  if (signal) fetchImpl = (url, init = {}) => {
    signal.throwIfAborted();
    return request(url,{...init,signal:init.signal ? AbortSignal.any([signal,init.signal]) : signal});
  };
  if (typeof query!=='string'||!query.trim()||query.length>1000) throw new Error('search query is required');
  const wanted = normalizeAgents(agents);
  if(!wanted.length||!Number.isInteger(limit)||limit<1||limit>50||
    (domain!==undefined&&domain!==null&&(typeof domain!=='string'||domain.length>255)))throw Error('Invalid search options');
  const tasks = wanted.map((agent) => runOneAgent(agent, { query: query.trim(), limit, domain, fetchImpl }));
  const settled = await Promise.allSettled(tasks);
  signal?.throwIfAborted();

  const agentRuns = settled.map((r, i) => {
    const agent = wanted[i];
    if (r.status === 'fulfilled') return r.value;
    return { agent, ok: false, error: r.reason?.message || String(r.reason), results: [] };
  });

  const results = agentRuns.flatMap((r) => r.results || []);
  return {
    query,
    domain: domain || null,
    agents: agentRuns,
    digest: digestResults({ query, domain, results, agentRuns }),
  };
}

export function normalizeAgents(agents) {
  const raw = Array.isArray(agents) ? agents : String(agents || '').split(',');
  const names = raw.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const expanded = names.includes('all') ? AGENT_NAMES : names;
  const bad = expanded.filter((a) => !AGENT_NAMES.includes(a));
  if (bad.length) throw new Error(`unknown search agent(s): ${bad.join(', ')}. Use one of: ${AGENT_NAMES.join(', ')}, all`);
  return [...new Set(expanded)];
}

async function runOneAgent(agent, opts) {
  const startedAt = Date.now();
  try {
    const results = await ({
      duckduckgo: searchDuckDuckGo,
      brave: searchBrave,
      google: searchGoogle,
      reddit: searchReddit,
      github: searchGitHub,
      huggingface: searchHuggingFace,
    })[agent](opts);
    return { agent, ok: true, ms: Date.now() - startedAt, results: results.map((r, rank) => normalizeResult(agent, r, rank + 1)) };
  } catch (err) {
    return { agent, ok: false, ms: Date.now() - startedAt, error: err.message || String(err), results: [] };
  }
}

async function searchDuckDuckGo({ query, limit, fetchImpl }) {
  const url = new URL('https://duckduckgo.com/html/');
  url.searchParams.set('q', query);
  const html = await requestText(fetchImpl, url, { headers: { accept: 'text/html' } });
  if(/challenge-form|anomaly-modal|bots use DuckDuckGo/i.test(html))throw Error('DuckDuckGo challenge');
  const hits = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && hits.length < limit) {
    hits.push({ title: cleanHtml(m[2]), url: unwrapDuckUrl(decodeHtml(m[1])), snippet: cleanHtml(m[3]) });
  }
  if(!hits.length&&!/no results|no-results/i.test(html))throw Error('Unrecognized DuckDuckGo response');
  return hits;
}

async function searchBrave({ query, limit, fetchImpl }) {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  if (!key) throw new Error('BRAVE_SEARCH_API_KEY is not set');
  const url = new URL('https://api.search.brave.com/res/v1/web/search');
  url.searchParams.set('q', query);
  url.searchParams.set('count', String(Math.min(limit, 20)));
  const json = await requestJson(fetchImpl, url, { headers: { 'x-subscription-token': key, accept: 'application/json' } });
  if (!json || typeof json !== 'object' || Array.isArray(json) || json.error || !Array.isArray(json.web?.results)) throw Error('Invalid Brave response');
  return json.web.results.slice(0, limit).map((r) => ({ title: r.title, url: r.url, snippet: r.description }));
}

async function searchGoogle({ query, limit, fetchImpl }) {
  const key = process.env.GOOGLE_API_KEY || process.env.GOOGLE_SEARCH_API_KEY;
  const cx = process.env.GOOGLE_CSE_ID || process.env.GOOGLE_SEARCH_CX;
  if (!key || !cx) throw new Error('GOOGLE_API_KEY and GOOGLE_CSE_ID are required for Google Custom Search JSON API');
  const url = new URL('https://www.googleapis.com/customsearch/v1');
  url.searchParams.set('key', key);
  url.searchParams.set('cx', cx);
  url.searchParams.set('q', query);
  url.searchParams.set('num', String(Math.min(limit, 10)));
  const json = await requestJson(fetchImpl, url);
  if (!json || typeof json !== 'object' || Array.isArray(json) || json.error || (!Array.isArray(json.items) && !(json.items === undefined && json.searchInformation?.totalResults === '0'))) throw Error('Invalid Google response');
  return (json.items || []).slice(0, limit).map((r) => ({ title: r.title, url: r.link, snippet: r.snippet }));
}

async function searchReddit({ query, limit, fetchImpl }) {
  const url = new URL('https://www.reddit.com/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('sort', 'relevance');
  url.searchParams.set('limit', String(Math.min(limit, 25)));
  const json = await requestJson(fetchImpl, url, { headers: { accept: 'application/json' } });
  if (!Array.isArray(json?.data?.children) || json.data.children.some(r => !r?.data || typeof r.data.title !== 'string')) throw Error('Invalid Reddit response');
  return json.data.children.slice(0, limit).map(({ data }) => ({
    title: data.title,
    url: data.permalink ? `https://www.reddit.com${data.permalink}` : data.url,
    snippet: [data.subreddit_name_prefixed, data.selftext?.slice(0, 240)].filter(Boolean).join(' — '),
    score: data.score,
  }));
}

async function searchGitHub({ query, limit, fetchImpl }) {
  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', query);
  url.searchParams.set('sort', 'stars');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('per_page', String(Math.min(limit, 20)));
  const headers = { accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const json = await requestJson(fetchImpl, url, { headers });
  if(!Array.isArray(json?.items)||json.items.some(r=>!r?.full_name||r.html_url!=='https://github.com/'+r.full_name))throw Error('Invalid GitHub response');
  return json.items.slice(0, limit).map((r) => ({
    title: r.full_name,
    url: r.html_url,
    snippet: r.description || '',
    stars: r.stargazers_count,
    language: r.language,
  }));
}

async function searchHuggingFace({ query, limit, fetchImpl }) {
  const url = new URL('https://huggingface.co/api/models');
  url.searchParams.set('search', query);
  url.searchParams.set('sort', 'downloads');
  url.searchParams.set('direction', '-1');
  url.searchParams.set('limit', String(Math.min(limit, 50)));
  const headers = { accept: 'application/json' };
  if (process.env.HUGGINGFACE_TOKEN || process.env.HF_TOKEN) headers.authorization = `Bearer ${process.env.HUGGINGFACE_TOKEN || process.env.HF_TOKEN}`;
  const json = await requestJson(fetchImpl, url, { headers });
  if(!Array.isArray(json)||json.some(r=>!validModel(r?.modelId||r?.id)))throw Error('Invalid Hugging Face response');
  return json.slice(0, limit).map((r) => ({
    title: r.modelId || r.id,
    url: `https://huggingface.co/${r.modelId || r.id}`,
    snippet: [r.pipeline_tag, ...(r.tags || []).slice(0, 8)].filter(Boolean).join(' · '),
    downloads: r.downloads,
    likes: r.likes,
  }));
}

function validModel(id){
  return typeof id==='string'&&id.split('/').length<=2&&id.split('/').every(part=>/^[a-z0-9_][a-z0-9._-]{0,127}$/i.test(part));
}

function normalizeResult(agent, r, rank) {
  const url = safeUrl(r.url);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password || typeof r.title !== 'string' || !r.title.trim()) throw Error('Invalid search result');
  return {
    agent,
    rank,
    title: cleanText(r.title || ''),
    url: url.href,
    domain: url?.hostname?.replace(/^www\./, '') || '',
    snippet: cleanText(r.snippet || ''),
    metrics: Object.fromEntries(Object.entries(r).filter(([k]) => !['title', 'url', 'snippet'].includes(k))),
  };
}

function digestResults({ query, domain, results, agentRuns }) {
  const terms = tokenize(query);
  const byDomain = new Map();
  for (const r of results) {
    if (!byDomain.has(r.domain)) byDomain.set(r.domain, []);
    byDomain.get(r.domain).push(r);
  }
  const data_points = results.map((r) => {
    const hay = `${r.title} ${r.snippet} ${r.domain}`.toLowerCase();
    const matched_terms = terms.filter((t) => hay.includes(t));
    const domain_related = domain ? (r.domain.includes(domain) || hay.includes(domain.toLowerCase())) : matched_terms.length / Math.max(1, terms.length) >= 0.5;
    const score = Math.round((matched_terms.length / Math.max(1, terms.length) * 70 + (domain_related ? 20 : 0) + Math.max(0, 10 - r.rank)) * 10) / 10;
    return { agent: r.agent, rank: r.rank, title: r.title, domain: r.domain, url: r.url, matched_terms, domain_related, score };
  }).sort((a, b) => b.score - a.score || a.rank - b.rank);

  const paired_sets = [...byDomain.entries()].map(([d, rows]) => ({
    domain: d,
    agents: [...new Set(rows.map((r) => r.agent))],
    count: rows.length,
    best_title: rows[0]?.title || '',
    urls: rows.slice(0, 3).map((r) => r.url),
  })).sort((a, b) => b.agents.length - a.agents.length || b.count - a.count);

  const matched = data_points.filter((p) => p.domain_related || p.matched_terms.length > 0).slice(0, 12);
  const predicted = paired_sets.slice(0, 8).map((p) => ({
    domain: p.domain,
    confidence: confidenceLabel(p.agents.length, p.count),
    reason: `${p.count} hit(s) across ${p.agents.length} agent(s)`,
  }));

  return {
    ok_agents: agentRuns.filter((a) => a.ok).map((a) => a.agent),
    failed_agents: agentRuns.filter((a) => !a.ok).map((a) => ({ agent: a.agent, error: a.error })),
    data_points,
    paired_sets,
    matched,
    predicted,
  };
}

export async function requestJson(fetchImpl, url, init = {}) {
  const text = await requestText(fetchImpl, url, init);
  try { return JSON.parse(text); } catch { throw new Error(`non-JSON response from ${url.hostname}`); }
}

async function requestText(fetchImpl, url, init = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { ...init, redirect:'error', signal: ctrl.signal, headers: { 'user-agent': USER_AGENT, ...(init.headers || {}) } });
    if(!res.ok){await res.body?.cancel();throw Error(url.hostname+' HTTP '+res.status);}
    const chunks=[];
    let size=0;
    for await(const chunk of res.body){
      if((size+=chunk.length)>2097152)throw Error('Search response too large');
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    clearTimeout(timer);
  }
}

function safeUrl(s) { try { return new URL(s); } catch { return null; } }
function tokenize(s) { return [...new Set(String(s).toLowerCase().split(/[^a-z0-9_+#.-]+/).filter((x) => x.length > 1))]; }
function cleanText(s) { return decodeHtml(String(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()); }
function cleanHtml(s) { return cleanText(s); }
function decodeHtml(s) { return String(s).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>'); }
function unwrapDuckUrl(s) { try { const u = new URL(s, 'https://duckduckgo.com'); return u.searchParams.get('uddg') || u.href; } catch { return s; } }
function confidenceLabel(agentCount, count) { if (agentCount >= 3 || count >= 5) return 'high'; if (agentCount >= 2 || count >= 2) return 'medium'; return 'low'; }
