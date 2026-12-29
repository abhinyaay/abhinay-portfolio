// Live GitHub numbers: public repos, merged pull requests and commits, straight
// from api.github.com. No key and no server: the visitor's browser asks, and the
// answer is kept for ten minutes. If GitHub says no (offline, rate limit), the
// last good answer stays up, and before that the dated snapshot below does.
import { esc } from './ui/util.js';
import { snapshot } from './github-snapshot.js';

const USER = 'abhinyaay';
const API = 'https://api.github.com';
const KEY = 'ak-github';
const FRESH = 10 * 60e3; // GitHub allows 60 anonymous requests an hour; one refresh is three
const COOLDOWN = 30e3;
const PR_QUERY = `author:${USER} type:pr is:merged -user:${USER}`;
export const PR_URL = `https://github.com/search?q=${encodeURIComponent(PR_QUERY)}&type=pullrequests`;
export const REPOS_URL = `https://github.com/${USER}?tab=repositories&type=source&sort=pushed`;
const NOT_WORK = new Set(['abhinay-portfolio', 'portfolio-creative', USER]); // portfolios and the profile readme: counted, not shown
const COURSE = /\bc-?dac\b/i; // course assignments: counted, not shown
const work = (repos) => repos.filter((r) => !NOT_WORK.has(r.name) && !COURSE.test(`${r.name} ${r.text}`));

const valid = (d) => !!d && Array.isArray(d.repos) && Array.isArray(d.prs) && Number.isFinite(d.at);

async function get(path) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(API + path, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw Object.assign(new Error(`GitHub answered ${r.status}`), { status: r.status });
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

// "[ISSUE #12]♻️Rename x" → "Rename x"
const tidy = (s) => String(s || '').replace(/^\s*\[ISSUE #\d+\]\s*/i, '').replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '').trim();

/** Ask GitHub for everything the site shows, in the shape the snapshot uses. */
export async function fetchGithub() {
  const [repos, prs, commits] = await Promise.all([
    get(`/users/${USER}/repos?type=owner&sort=pushed&per_page=100`),
    get(`/search/issues?q=${encodeURIComponent(PR_QUERY)}&sort=updated&per_page=100`),
    get(`/search/commits?q=${encodeURIComponent(`author:${USER}`)}&per_page=1`),
  ]);
  return {
    at: Date.now(),
    commits: commits.total_count,
    merged: prs.total_count,
    repos: repos
      .filter((r) => !r.fork && !r.archived && r.size > 0)
      .map((r) => ({ name: r.name, text: r.description || '', lang: r.language || '', stars: r.stargazers_count, pushed: r.pushed_at })),
    prs: prs.items
      .map((p) => ({ repo: p.repository_url.split('/repos/')[1], n: p.number, title: tidy(p.title), at: p.pull_request?.merged_at || p.closed_at }))
      .sort((a, b) => (a.at < b.at ? 1 : -1)),
  };
}

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  for (const [name, n] of [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]]) {
    if (s >= n) {
      const v = Math.floor(s / n);
      return `${v} ${name}${v === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}

/** Merged pull requests by project, most first. */
export function byProject(prs) {
  const m = new Map();
  for (const p of prs) {
    if (!m.has(p.repo)) m.set(p.repo, []);
    m.get(p.repo).push(p);
  }
  return [...m].map(([repo, items]) => ({ repo, items })).sort((a, b) => b.items.length - a.items.length || (a.items[0].at < b.items[0].at ? 1 : -1));
}

/** Projects per main language: the five most used, then the rest together. */
function byLanguage(repos) {
  const m = new Map();
  for (const r of repos) if (r.lang) m.set(r.lang, [...(m.get(r.lang) || []), r.name]);
  const all = [...m].map(([lang, names]) => ({ lang, names })).sort((a, b) => b.names.length - a.names.length || a.lang.localeCompare(b.lang));
  if (all.length <= 6) return all;
  return [...all.slice(0, 5), { lang: 'Other', names: all.slice(5).flatMap((x) => x.names) }];
}

const gh = (path) => `https://github.com/${String(path).split('/').map(encodeURIComponent).join('/')}`;
const ext = '<span class="ext-arrow" aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span>';
const a = (href, label, cls = '') => `<a href="${esc(href)}"${cls ? ` class="${cls}"` : ''} target="_blank" rel="noopener">${esc(label)}${ext}</a>`;
const time = (iso) => `<time datetime="${esc(iso)}">${esc(ago(iso))}</time>`;

function view(d) {
  const projects = byProject(d.prs);
  const langs = byLanguage(d.repos);
  const most = Math.max(1, ...langs.map((l) => l.names.length));
  const stat = (n, l) => `<div class="stat"><p class="stat-n">${Number(n).toLocaleString('en')}</p><p class="stat-l">${l}</p></div>`;
  return `<div class="stats gh-stats">${stat(d.merged, 'PRs merged')}${stat(projects.length, 'Projects helped')}${stat(d.commits, 'Public commits')}${stat(d.repos.length, 'Own repos')}</div>
<h3 class="sb-h">Merged into other people's projects</h3>
<ul class="gh-projects">${projects.slice(0, 6).map(({ repo, items }) => `<li class="gh-project">
  <p class="gh-repo">${a(gh(repo), repo)}<span class="gh-count">${items.length} merged</span></p>
  <ul class="gh-prs">${items.slice(0, 3).map((p) => `<li>${a(gh(`${p.repo}/pull/${Number(p.n)}`), p.title)}${time(p.at)}</li>`).join('')}</ul>
</li>`).join('')}</ul>
<p class="gh-more">${a(PR_URL, `All ${d.merged} merged pull requests`)}</p>
<h3 class="sb-h">Freshest repos</h3>
<ul class="gh-repos">${work(d.repos).filter((r) => r.text).slice(0, 8).map((r) => `<li class="gh-card">
  <p class="gh-repo">${a(gh(`${USER}/${r.name}`), r.name)}</p>
  <p class="gh-text">${esc(r.text)}</p>
  <p class="gh-meta">${[r.lang && esc(r.lang), r.stars > 0 && `★ ${Number(r.stars)}`, `pushed ${time(r.pushed)}`].filter(Boolean).join(' · ')}</p>
</li>`).join('')}</ul>
<p class="gh-more">${a(REPOS_URL, `All ${d.repos.length} repos`)}</p>
<h3 class="sb-h">Main language, by number of repos</h3>
<ul class="gh-langs">${langs.map((l) => `<li title="${esc(l.names.filter((n) => !COURSE.test(n)).join(', '))}"><span class="gh-lang">${esc(l.lang)}</span><span class="gh-bar" aria-hidden="true"><i style="width:${((l.names.length / most) * 100).toFixed(1)}%"></i></span><span class="gh-n">${l.names.length}</span></li>`).join('')}</ul>`;
}

export function createGithub({ onUpdate } = {}) {
  let data = snapshot;
  let live = false; // true once this data came from GitHub rather than from the snapshot
  let busy = null;
  let tried = 0;
  let failed = false;
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (valid(kept) && kept.at > snapshot.at) { data = kept; live = true; }
  } catch (e) { /* private mode, or something odd in there */ }

  function status() {
    if (busy) return 'Asking GitHub…';
    const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(data.at);
    const when = live ? `Fetched from GitHub ${ago(data.at)}` : `Saved copy from ${day}`;
    return failed ? `GitHub isn't answering right now. ${when}` : when;
  }

  /** Fill every copy of the section: the page's own and the panel's clone. */
  function paint({ all = true } = {}) {
    if (all) document.querySelectorAll('.gh-live').forEach((el) => { el.innerHTML = view(data); });
    document.querySelectorAll('.gh-status').forEach((el) => { el.textContent = status(); el.classList.toggle('is-live', live && !failed && !busy); });
    document.querySelectorAll('[data-gh-refresh]').forEach((b) => { b.setAttribute('aria-disabled', String(!!busy)); });
  }

  function refresh({ force = false } = {}) {
    if (busy) return busy;
    const now = Date.now();
    if (now - tried < COOLDOWN || (!force && now - Math.max(tried, live ? data.at : 0) < FRESH)) {
      paint({ all: false });
      return Promise.resolve(data);
    }
    tried = now;
    busy = fetchGithub().then((d) => {
      data = d;
      live = true;
      failed = false;
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* full or blocked: fine */ }
      return true;
    }, (e) => {
      failed = true;
      console.info('[github] keeping the last copy:', e.message);
      return false;
    }).then((ok) => {
      busy = null;
      paint({ all: ok });
      if (ok && onUpdate) onUpdate();
      return data;
    });
    paint({ all: false });
    return busy;
  }

  /** Short lines for the LED sign in the room. */
  function ticker() {
    const [last] = work(data.repos);
    const cut = (s, n = 58) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
    return [
      `${data.merged} PULL REQUESTS MERGED INTO ${byProject(data.prs).length} PROJECTS`,
      last && `LAST PUSH: ${last.name}, ${ago(last.pushed)}`,
      ...data.prs.slice(0, 3).map((p) => `MERGED: ${p.repo.split('/')[1]}: ${cut(p.title)}`),
      `${data.repos.length} REPOS, ${data.commits} PUBLIC COMMITS`,
      `FRESHEST: ${work(data.repos).slice(1, 4).map((r) => r.name).join(', ')}`,
    ].filter(Boolean);
  }

  paint();
  return { refresh, paint, ticker, latest: (n) => work(data.repos).slice(0, n), status, get data() { return data; }, get live() { return live; } };
}
