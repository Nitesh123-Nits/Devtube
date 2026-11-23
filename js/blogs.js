// DevTube Blogs — live, categorised engineering reading with infinite scroll.
//
// Sources (all keyless and CORS-friendly, so it runs on GitHub Pages):
//   devto : DEV Community articles by tag        → paged, never runs out
//   hn    : Hacker News stories via Algolia       → paged, never runs out
//   gha   : GitHub Security Advisories (Maven)    → paged (cursor), fresh CVEs + patched versions
//   rss   : engineering blogs / newsletters        → one page each, via rss2json (XML proxies as fallback)
// A category mixes several sources; each scroll batch is merged, de-duplicated and sorted newest first.
// First batch per category is cached so the tab opens instantly, then refreshed in the background.

import { cache } from './store.js';
import { ALIAS, norm, tokens } from './search.js';
import { CLASSICS, PAPERS } from './classics.js';

const T = 9000; // per-request timeout (ms)

/* ───────────────────────────── catalogue ───────────────────────────── */
const rss = (url, name) => ({ t: 'rss', url, name });
const devto = (tag) => ({ t: 'devto', tag });
const hn = (q, minPoints = 15) => ({ t: 'hn', q, minPoints });

export const BLOG_CATS = [
  { id: 'foryou', name: 'For you', icon: '✨', color: '#FFB224', blurb: 'A mix of everything on your stack',
    src: [devto('java'), devto('springboot'), devto('systemdesign'), devto('ai'),
      hn('java spring microservices kafka llm distributed "system design" backend'),
      rss('https://blog.bytebytego.com/feed', 'ByteByteGo'), rss('https://newsletter.systemdesign.one/feed', 'System Design Newsletter'),
      rss('https://inside.java/feed.xml', 'Inside Java'), rss('https://spring.io/blog.atom', 'Spring Blog'),
      rss('https://netflixtechblog.com/feed', 'Netflix TechBlog'), rss('https://blog.pragmaticengineer.com/rss/', 'The Pragmatic Engineer')] },
  { id: 'java', name: 'Java', icon: '☕', color: '#F89820', blurb: 'Java, JVM, performance, new JDK features',
    src: [devto('java'), devto('jvm'), hn('java jvm jdk openjdk graalvm'),
      rss('https://inside.java/feed.xml', 'Inside Java'), rss('https://www.baeldung.com/feed', 'Baeldung'),
      rss('https://foojay.io/feed/', 'foojay'), rss('https://vladmihalcea.com/feed/', 'Vlad Mihalcea')] },
  { id: 'spring', name: 'Spring Boot', icon: '🌱', color: '#6DB33F', blurb: 'Spring Boot, Spring Cloud, Spring AI',
    src: [devto('springboot'), devto('spring'), hn('"spring boot" "spring framework" "spring ai" "spring cloud"', 5),
      rss('https://spring.io/blog.atom', 'Spring Blog'), rss('https://reflectoring.io/index.xml', 'Reflectoring'),
      rss('https://www.baeldung.com/feed', 'Baeldung')] },
  { id: 'backend', name: 'Backend', icon: '⚙️', color: '#3B82F6', blurb: 'APIs, microservices, backend engineering',
    src: [devto('backend'), devto('microservices'), devto('api'), hn('backend microservices api rest grpc'),
      rss('https://martinfowler.com/feed.atom', 'Martin Fowler'), rss('https://microservices.io/feed.xml', 'microservices.io'),
      rss('https://reflectoring.io/index.xml', 'Reflectoring')] },
  { id: 'sysdesign', name: 'System Design', icon: '🏗️', color: '#A855F7', blurb: 'HLD, scalability, architecture',
    src: [devto('systemdesign'), devto('architecture'), hn('"system design" scalability architecture "how we built" "at scale"'),
      rss('https://blog.bytebytego.com/feed', 'ByteByteGo'), rss('https://newsletter.systemdesign.one/feed', 'System Design Newsletter'),
      rss('https://www.allthingsdistributed.com/atom.xml', 'All Things Distributed'), rss('https://highscalability.com/rss/', 'High Scalability')] },
  { id: 'lld', name: 'LLD & Patterns', icon: '🧩', color: '#EC4899', blurb: 'Low-level design, OOP, SOLID, clean code',
    src: [devto('designpatterns'), devto('cleancode'), devto('oop'), devto('solid'), hn('"design patterns" "clean code" refactoring oop solid', 8),
      rss('https://blog.cleancoder.com/atom.xml', 'Clean Coder'), rss('https://martinfowler.com/feed.atom', 'Martin Fowler')] },
  { id: 'distributed', name: 'Distributed & Data', icon: '🛰️', color: '#14B8A6', blurb: 'Kafka, Redis, databases, consensus',
    src: [devto('kafka'), devto('distributedsystems'), devto('redis'), devto('database'),
      hn('kafka redis postgres database distributed consensus raft replication'),
      rss('https://www.confluent.io/rss.xml', 'Confluent'), rss('https://muratbuffalo.blogspot.com/feeds/posts/default', 'Metadata (Murat)'),
      rss('https://jepsen.io/blog.atom', 'Jepsen'), rss('https://planetscale.com/blog/feed.atom', 'PlanetScale')] },
  { id: 'devops', name: 'DevOps & Cloud', icon: '☁️', color: '#0EA5E9', blurb: 'Kubernetes, Docker, AWS, observability',
    src: [devto('devops'), devto('kubernetes'), devto('docker'), devto('aws'), hn('kubernetes docker aws terraform observability opentelemetry'),
      rss('https://kubernetes.io/feed.xml', 'Kubernetes'), rss('https://aws.amazon.com/blogs/architecture/feed/', 'AWS Architecture'),
      rss('https://www.docker.com/blog/feed/', 'Docker'), rss('https://grafana.com/blog/index.xml', 'Grafana')] },
  { id: 'ai', name: 'AI & LLMs', icon: '🤖', color: '#22C55E', blurb: 'LLMs, RAG, agents, AI for engineers',
    src: [devto('ai'), devto('llm'), devto('rag'), devto('machinelearning'), hn('llm gpt claude gemini rag agents "ai coding" mcp', 40),
      rss('https://simonwillison.net/atom/everything/', 'Simon Willison'), rss('https://huggingface.co/blog/feed.xml', 'Hugging Face'),
      rss('https://www.latent.space/feed', 'Latent Space'), rss('https://openai.com/news/rss.xml', 'OpenAI')] },
  { id: 'security', name: 'Security & Bugs', icon: '🛡️', color: '#EF4444', blurb: 'New vulnerabilities, CVEs, patches to apply',
    src: [{ t: 'gha', eco: 'maven' }, devto('security'), devto('cybersecurity'), hn('vulnerability cve exploit "zero-day" patch breach rce', 20),
      rss('https://feeds.feedburner.com/TheHackersNews', 'The Hacker News'), rss('https://www.bleepingcomputer.com/feed/', 'BleepingComputer'),
      rss('https://krebsonsecurity.com/feed/', 'Krebs on Security')] },
  { id: 'eng', name: 'Company Eng Blogs', icon: '🏢', color: '#F59E0B', blurb: 'How big tech builds things',
    src: [hn('"engineering blog" "how we" "postmortem" "migrated" "at scale"', 30),
      rss('https://netflixtechblog.com/feed', 'Netflix TechBlog'), rss('https://www.uber.com/blog/engineering/rss/', 'Uber Engineering'),
      rss('https://engineering.fb.com/feed/', 'Engineering at Meta'), rss('https://blog.cloudflare.com/rss/', 'Cloudflare'),
      rss('https://stripe.com/blog/feed.rss', 'Stripe'), rss('https://slack.engineering/feed/', 'Slack Engineering'),
      rss('https://dropbox.tech/feed', 'Dropbox Tech'), rss('https://discord.com/blog/rss.xml', 'Discord'),
      rss('https://engineering.atspotify.com/feed/', 'Spotify Engineering'), rss('https://github.blog/engineering/feed/', 'GitHub Engineering'),
      rss('https://medium.com/feed/airbnb-engineering', 'Airbnb Engineering'), rss('https://medium.com/feed/pinterest-engineering', 'Pinterest Engineering')] },
  { id: 'news', name: 'Dev News', icon: '📰', color: '#64748B', blurb: 'What’s new in software right now',
    src: [hn('', 150), rss('https://github.blog/feed/', 'GitHub Blog'), rss('https://www.infoq.com/feed/', 'InfoQ'),
      rss('https://stackoverflow.blog/feed/', 'Stack Overflow Blog'), rss('https://blog.pragmaticengineer.com/rss/', 'The Pragmatic Engineer')] },
  { id: 'career', name: 'Career', icon: '🎯', color: '#8B5CF6', blurb: 'Interviews, growth, senior & staff engineering',
    src: [devto('career'), devto('interview'), devto('softwareengineering'), hn('career interview "staff engineer" "senior engineer" promotion hiring', 25),
      rss('https://blog.pragmaticengineer.com/rss/', 'The Pragmatic Engineer'), rss('https://lethain.com/feeds/', 'Irrational Exuberance')] },
  { id: 'misc', name: 'Misc', icon: '🎲', color: '#78716C', blurb: 'Programming, open source, productivity',
    src: [devto('programming'), devto('opensource'), devto('productivity'), hn('programming "open source" developer tools git linux', 60),
      rss('https://jvns.ca/atom.xml', 'Julia Evans'), rss('https://danluu.com/atom.xml', 'Dan Luu'), rss('https://www.joelonsoftware.com/feed/', 'Joel on Software')] },
];
export const catById = Object.fromEntries(BLOG_CATS.map((c) => [c.id, c]));

/* ───────────────────────────── helpers ───────────────────────────── */
async function getJSON(url, { headers } = {}) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), T);
  try {
    const r = await fetch(url, { signal: ac.signal, headers });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return { data: await r.json(), res: r };
  } finally { clearTimeout(tm); }
}
async function getText(url) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), T);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(tm); }
}
const textOf = (html) => {
  if (!html) return '';
  const d = new DOMParser().parseFromString(String(html), 'text/html');
  return (d.body.textContent || '').replace(/\s+/g, ' ').trim();
};
const clip = (s, n = 220) => (s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s);
export function canon(u) {
  try {
    const x = new URL(u);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'source', 'ref'].forEach((k) => x.searchParams.delete(k));
    return (x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + (x.search || '')).toLowerCase();
  } catch { return String(u || '').toLowerCase(); }
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isoOf = (d) => { const t = new Date(d); return isNaN(t) ? '' : t.toISOString(); };
const readMins = (text) => Math.max(1, Math.round(text.split(/\s+/).length / 220));

/* ───────────────────────────── source adapters ───────────────────────────── */
// Each returns { items, more } and keeps its own paging state on `st`.

// Most-read first: DEV's top posts of the last 7 days, then of the last 30 days, then newest.
const DEVTO_PHASES = [{ top: 7, label: 'Top this week', pages: 2 }, { top: 30, label: 'Top this month', pages: 3 }, { top: 0, label: '', pages: 60 }];
async function fromDevto(s, st, per) {
  st.phase = st.phase || 0;
  const ph = DEVTO_PHASES[st.phase];
  st.page = (st.page || 0) + 1;
  const { data } = await getJSON(`https://dev.to/api/articles?tag=${encodeURIComponent(s.tag)}&per_page=${per}&page=${st.page}${ph.top ? `&top=${ph.top}` : ''}`);
  const moreHere = (data || []).length === per && st.page < ph.pages;
  if (!moreHere && st.phase < DEVTO_PHASES.length - 1) { st.phase++; st.page = 0; }
  const items = (data || []).filter((a) => (a.public_reactions_count || 0) >= 2 || (a.comments_count || 0) >= 2).map((a) => ({
    key: canon(a.url), kind: 'devto', devtoId: a.id, url: a.url, title: a.title,
    summary: clip(a.description || ''), cover: a.cover_image || '', date: isoOf(a.published_at),
    source: 'DEV Community', author: a.user?.name || '', mins: a.reading_time_minutes || 0,
    tags: (a.tag_list || []).slice(0, 4), score: a.public_reactions_count || 0, comments: a.comments_count || 0, badge: ph.label,
  }));
  if (ph.top) items.sort((x, y) => y.score - x.score);
  return { items, more: moreHere || st.phase < DEVTO_PHASES.length - 1 };
}

// Most-read first: the highest-voted stories of the last 30 days, then newest.
async function fromHN(s, st) {
  st.page = st.page || 0;
  const topPhase = !st.latest;
  const since = Math.floor(Date.now() / 1000) - 30 * 86400;
  const p = new URLSearchParams({ tags: 'story', hitsPerPage: '20', page: String(st.page),
    numericFilters: topPhase ? `points>${Math.max(s.minPoints, 40)},created_at_i>${since}` : `points>${s.minPoints}` });
  if (s.q) { p.set('query', s.q); p.set('optionalWords', s.q.replace(/"/g, '')); }
  const { data } = await getJSON(`https://hn.algolia.com/api/v1/${topPhase ? 'search' : 'search_by_date'}?${p}`);
  st.page++;
  if (topPhase && (st.page >= Math.min(data.nbPages || 0, 3))) { st.latest = true; st.page = 0; }
  const items = (data.hits || []).filter((x) => x.title).map((x) => {
    const url = x.url || `https://news.ycombinator.com/item?id=${x.objectID}`;
    return {
      key: canon(url), kind: 'hn', url, title: x.title, summary: '', cover: '', date: isoOf(x.created_at),
      source: hostOf(url) || 'Hacker News', author: x.author || '', mins: 0, tags: [],
      score: x.points || 0, comments: x.num_comments || 0, discuss: `https://news.ycombinator.com/item?id=${x.objectID}`,
      badge: topPhase ? 'Top this month' : '',
    };
  });
  if (topPhase) items.sort((a, b) => b.score - a.score);
  return { items, more: topPhase || st.page < Math.min(data.nbPages || 0, 40) };
}

async function fromGHA(s, st) {
  if (st.done) return { items: [], more: false };
  const url = st.next || `https://api.github.com/advisories?ecosystem=${s.eco}&per_page=20&sort=published&direction=desc`;
  const { data, res } = await getJSON(url, { headers: { Accept: 'application/vnd.github+json' } });
  const link = res.headers.get('Link') || '';
  const next = /<([^>]+)>;\s*rel="next"/.exec(link)?.[1];
  st.next = next; st.done = !next;
  const items = (data || []).map((a) => {
    const pkgs = (a.vulnerabilities || []).map((v) => v.package?.name).filter(Boolean);
    const fixed = (a.vulnerabilities || []).map((v) => v.first_patched_version && `${v.package?.name} ${v.first_patched_version}`).filter(Boolean);
    return {
      key: canon(a.html_url), kind: 'gha', url: a.html_url,
      title: `${a.cve_id ? a.cve_id + ': ' : ''}${a.summary}`, summary: clip(a.description ? a.description.replace(/[#*`>]/g, ' ') : ''),
      body: a.description || '', cover: '', date: isoOf(a.published_at), source: 'GitHub Advisory · Maven', author: '',
      mins: 0, tags: pkgs.slice(0, 3), severity: a.severity || '', fixed, score: 0, comments: 0,
    };
  });
  return { items, more: !st.done };
}

/** RSS/Atom → items. rss2json first (fast, already JSON); raw XML through public proxies as fallback. */
async function fromRSS(s) {
  try {
    const { data } = await getJSON(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(s.url)}`);
    if (data.status !== 'ok') throw new Error(data.message || 'feed error');
    return { items: (data.items || []).map((it) => rssItem(s, {
      title: it.title, link: it.link, date: (it.pubDate || '').replace(' ', 'T') + 'Z', author: it.author,
      html: it.content || it.description, summary: it.description, thumb: it.thumbnail || it.enclosure?.link, cats: it.categories,
    })), more: false };
  } catch {
    let xml = '';
    for (const proxy of [(u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`, (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}`]) {
      try { xml = await getText(proxy(s.url)); if (xml.includes('<')) break; } catch { /* next proxy */ }
    }
    if (!xml) throw new Error('feed unreachable');
    return { items: parseXML(xml).map((it) => rssItem(s, it)), more: false };
  }
}
function parseXML(xml) {
  const d = new DOMParser().parseFromString(xml, 'text/xml');
  const q = (el, sel) => el.getElementsByTagName(sel)[0];
  const tx = (el, ...names) => { for (const n of names) { const x = q(el, n); if (x?.textContent) return x.textContent; } return ''; };
  return [...d.querySelectorAll('item, entry')].map((el) => {
    const linkEl = [...el.getElementsByTagName('link')].find((l) => !l.getAttribute('rel') || l.getAttribute('rel') === 'alternate');
    const thumbEl = q(el, 'media:thumbnail') || q(el, 'media:content') || [...el.getElementsByTagName('enclosure')].find((e) => /^image/.test(e.getAttribute('type') || ''));
    return {
      title: tx(el, 'title'), link: linkEl?.getAttribute('href') || linkEl?.textContent || '',
      date: tx(el, 'pubDate', 'published', 'updated', 'dc:date'), author: tx(el, 'dc:creator', 'name', 'author'),
      html: tx(el, 'content:encoded', 'content', 'description', 'summary'), summary: tx(el, 'description', 'summary'),
      thumb: thumbEl?.getAttribute('url') || '', cats: [...el.getElementsByTagName('category')].map((c) => c.textContent || c.getAttribute('term')).filter(Boolean),
    };
  });
}
function rssItem(s, it) {
  const plain = textOf(it.html);
  const img = it.thumb || /<img[^>]+src=["']([^"']+)["']/i.exec(it.html || '')?.[1] || '';
  return {
    key: canon(it.link), kind: 'rss', url: it.link, title: textOf(it.title), summary: clip(textOf(it.summary) || plain),
    html: it.html || '', feed: s.url, cover: /^https:/.test(img) ? img : '', date: isoOf(it.date), source: s.name,
    author: textOf(it.author), mins: plain.length > 400 ? readMins(plain) : 0, tags: (it.cats || []).slice(0, 3).map(String), score: 0, comments: 0,
  };
}

/* ───────────────────────────── the feed ───────────────────────────── */
const MEM = new Map(); // key → full item (with article HTML) for the reader, this session only
export const remember = (it) => { if (it?.key) MEM.set(it.key, it); return it; };
export const recall = (key) => MEM.get(key);

/** Infinite feed for one category. next() → array of new items (newest first); `exhausted` when every source is done. */
export class BlogFeed {
  constructor(cat) {
    this.cat = cat;
    this.state = cat.src.map((s) => ({ s, st: {}, done: false, first: true }));
    this.seen = new Set();
    this.exhausted = false;
    this.errors = 0;
  }
  /** Start from a cached first batch: page 1 of paged sources and all RSS are already in hand. */
  prime(items) {
    items.forEach((it) => this.seen.add(it.key));
    this.state.forEach((x) => { if (x.s.t === 'rss') x.done = true; else if (x.s.t === 'devto') x.st.page = 1; else if (x.s.t === 'hn') x.st.page = 1; x.first = false; });
    // GitHub advisories use cursors: re-read page 1 (dupes are skipped by `seen`)
  }
  async next() {
    for (let round = 0; round < 4; round++) {
      const live = this.state.filter((x) => !x.done);
      if (!live.length) { this.exhausted = true; return []; }
      const devtoPer = Math.max(8, Math.round(30 / Math.max(1, this.cat.src.filter((s) => s.t === 'devto').length)));
      const results = await Promise.allSettled(live.map(async (x) => {
        const r = x.s.t === 'devto' ? await fromDevto(x.s, x.st, devtoPer)
          : x.s.t === 'hn' ? await fromHN(x.s, x.st)
            : x.s.t === 'gha' ? await fromGHA(x.s, x.st)
              : await fromRSS(x.s);
        x.first = false;
        if (!r.more) x.done = true;
        return r.items;
      }));
      results.forEach((r, i) => {
        if (r.status !== 'rejected') return;
        const x = live[i]; this.errors++;
        x.fails = (x.fails || 0) + 1;
        if (x.first || x.fails >= 2) x.done = true; // a feed that fails at once, or twice later, is skipped
        x.first = false;
      });
      // Each source is already ranked (most-read first; RSS newest first). Take ranked items first
      // (highest engagement), then interleave the rest round-robin so no single source floods the page.
      const lists = results.map((r) => (r.status === 'fulfilled' ? r.value.filter((it) => it.url && it.title && !this.seen.has(it.key)) : []));
      const fresh = [];
      const take = (it) => { if (this.seen.has(it.key)) return; this.seen.add(it.key); fresh.push(remember(it)); };
      const top = lists.map((l) => l.filter((it) => it.badge)); // each list is already best-first
      for (let i = 0; top.some((l) => i < l.length); i++) top.forEach((l) => { if (l[i]) take(l[i]); });
      const rest = lists.map((l) => l.filter((it) => !it.badge));
      for (let i = 0; rest.some((l) => i < l.length); i++) rest.forEach((l) => { if (l[i]) take(l[i]); });
      if (fresh.length) return fresh;
    }
    this.exhausted = this.state.every((x) => x.done);
    return [];
  }
}

/* first-batch cache: open instantly, refresh in the background */
const lite = (it) => { const { html, body, ...rest } = it; return rest; };
export const cachedFirst = (catId) => cache.get('blogs:' + catId);
export const saveFirst = (catId, items) => cache.set('blogs:' + catId, { at: Date.now(), items: items.slice(0, 40).map(lite) }, 3 * 864e5);

/** The full article for the reader (DEV body, or RSS content re-fetched if only the cached summary is known). */
export async function loadArticle(it) {
  if (it.kind === 'devto') {
    const { data } = await getJSON(`https://dev.to/api/articles/${it.devtoId}`);
    return data.body_html || '';
  }
  if (it.kind === 'rss') {
    if (it.html) return it.html;
    const r = await fromRSS({ url: it.feed, name: it.source });
    const hit = r.items.find((x) => x.key === it.key);
    return hit?.html || '';
  }
  return '';
}

/* ───────────────────────────── safe HTML for the reader ───────────────────────────── */
// Article HTML comes from third parties: keep a small allow-list of tags/attributes, drop everything else.
const KEEP = new Set(['P', 'BR', 'H2', 'H3', 'H4', 'H5', 'H6', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'DEL', 'INS', 'MARK', 'SMALL', 'SUB', 'SUP',
  'CODE', 'PRE', 'KBD', 'BLOCKQUOTE', 'UL', 'OL', 'LI', 'A', 'IMG', 'FIGURE', 'FIGCAPTION', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'HR', 'DL', 'DT', 'DD']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'SVG', 'MATH', 'NOSCRIPT', 'TEMPLATE', 'LINK', 'META', 'BASE', 'VIDEO', 'AUDIO', 'CANVAS', 'DIALOG']);
export function sanitize(html, baseUrl) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
  const abs = (u) => { try { const x = new URL(u, baseUrl); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
  const walk = (node) => {
    [...node.childNodes].forEach((el) => {
      if (el.nodeType === 8) return el.remove(); // comments
      if (el.nodeType !== 1) return;
      let tag = el.tagName;
      if (DROP.has(tag)) return el.remove();
      if (tag === 'H1') { const h2 = doc.createElement('h2'); h2.append(...el.childNodes); el.replaceWith(h2); el = h2; tag = 'H2'; }
      walk(el);
      if (!KEEP.has(tag)) { el.replaceWith(...el.childNodes); return; }
      const keep = {};
      if (tag === 'A') { const href = abs(el.getAttribute('href')); if (!href) { el.replaceWith(...el.childNodes); return; } keep.href = href; }
      if (tag === 'IMG') {
        const src = abs(el.getAttribute('src') || el.getAttribute('data-src'));
        if (!src || !src.startsWith('https:')) return el.remove();
        keep.src = src; keep.alt = el.getAttribute('alt') || ''; keep.loading = 'lazy'; keep.decoding = 'async'; keep.referrerpolicy = 'no-referrer';
      }
      if (tag === 'TD' || tag === 'TH') { const cs = el.getAttribute('colspan'); if (/^\d+$/.test(cs || '')) keep.colspan = cs; }
      [...el.attributes].forEach((a) => el.removeAttribute(a.name));
      Object.entries(keep).forEach(([k, v]) => el.setAttribute(k, v));
      if (tag === 'A' && keep.href) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

/* ───────────────────────────── saved & read ───────────────────────────── */
const NS = 'devtube:';
const rd = (k, d) => { try { const v = localStorage.getItem(NS + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const wr = (k, v) => { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* full */ } };
export const blogSaved = {
  all: () => rd('blogSaved', []),
  has: (key) => rd('blogSaved', []).some((x) => x.key === key),
  toggle(it) {
    const list = rd('blogSaved', []);
    const i = list.findIndex((x) => x.key === it.key);
    if (i >= 0) list.splice(i, 1); else list.unshift(lite(it));
    wr('blogSaved', list.slice(0, 300));
    return i < 0;
  },
};
export const blogRead = {
  has: (key) => rd('blogRead', []).includes(key),
  mark(key) { const l = rd('blogRead', []).filter((k) => k !== key); l.unshift(key); wr('blogRead', l.slice(0, 600)); },
};


/* ───────────────────────────── search ───────────────────────────── */
// Blog search = instant local matches (curated classics & papers, saved posts, every category's
// cached first batch, anything opened this session) + live results that never run out:
//   Hacker News (Algolia full-text over titles/URLs, best-voted first)  +  DEV articles tagged with the topic.

function localBlogPool() {
  const pool = new Map();
  const add = (it) => { if (it?.key && it.title && !pool.has(it.key)) pool.set(it.key, it); };
  [...CLASSICS, ...PAPERS].forEach(add);
  blogSaved.all().forEach(add);
  BLOG_CATS.forEach((c) => (cachedFirst(c.id)?.items || []).forEach((it) => add({ ...it, cat: it.cat || c.id })));
  MEM.forEach(add);
  return [...pool.values()];
}

export function localBlogSearch(q) {
  const terms = tokens(q);
  if (!terms.length) return [];
  const alts = terms.map((t) => ALIAS[t] || null);
  const phrase = norm(q);
  const out = [];
  for (const it of localBlogPool()) {
    const title = norm(it.title), tt = title.split(' ');
    const body = norm([it.summary, (it.tags || []).join(' '), it.source, it.group].filter(Boolean).join(' '));
    let score = 0, hit = 0;
    terms.forEach((t, i) => {
      let s = 0;
      if (tt.includes(t)) s = 10;
      else if (t.length >= 2 && tt.some((w) => w.startsWith(t))) s = 6;
      else if (alts[i] && alts[i].some((a) => title.includes(a))) s = 8;
      else if (t.length >= 3 && (body.split(' ').includes(t) || (alts[i] && alts[i].some((a) => body.includes(a))))) s = 3;
      if (s) { hit++; score += s; }
    });
    if (hit < terms.length) continue;
    if (terms.length > 1 && title.includes(phrase)) score += 8;
    if (it.kind === 'classic' || it.kind === 'paper') score += 4;   // hand-picked first
    score += Math.log10((it.score || 0) + 1);
    out.push([score, it]);
  }
  return out.sort((a, b) => b[0] - a[0]).map((x) => remember(x[1]));
}

// DEV tags are single lowercase words: "spring boot" → springboot, plus aliases (k8s → kubernetes)
function devtoTagsFor(q) {
  const terms = tokens(q).filter((t) => t.length > 1);
  const tags = new Set();
  const joined = terms.join('');
  if (joined && joined.length <= 30) tags.add(joined);
  terms.forEach((t) => (ALIAS[t] || []).forEach((a) => { const x = a.replace(/[^a-z0-9]/g, ''); if (x.length > 1 && x.length <= 30) tags.add(x); }));
  if (terms.length > 1 && terms.length <= 3) terms.forEach((t) => t.length >= 4 && tags.add(t));
  return [...tags].slice(0, 3);
}

async function hnSearch(q, st) {
  st.page = st.page || 0;
  const p = new URLSearchParams({ query: q, tags: 'story', hitsPerPage: '20', page: String(st.page), numericFilters: 'points>3' });
  const { data } = await getJSON(`https://hn.algolia.com/api/v1/search?${p}`);
  st.page++;
  const items = (data.hits || []).filter((x) => x.title).map((x) => {
    const url = x.url || `https://news.ycombinator.com/item?id=${x.objectID}`;
    return {
      key: canon(url), kind: 'hn', url, title: x.title, summary: '', cover: '', date: isoOf(x.created_at),
      source: hostOf(url) || 'Hacker News', author: x.author || '', mins: 0, tags: [],
      score: x.points || 0, comments: x.num_comments || 0, discuss: `https://news.ycombinator.com/item?id=${x.objectID}`,
    };
  });
  return { items, more: st.page < Math.min(data.nbPages || 0, 50) };
}

/** Infinite blog search: local first, then HN + DEV interleaved, de-duplicated. */
export class BlogSearchFeed {
  constructor(q) {
    this.q = q; this.local = null; this.pos = 0; this.pageSize = 20;
    this.seen = new Set(); this.errors = 0; this.localCount = 0;
    this.sources = [{ t: 'hn', st: {}, done: false }, ...devtoTagsFor(q).map((tag) => ({ t: 'devto', s: { tag }, st: {}, done: false }))];
  }
  get exhausted() { return this.local !== null && this.pos >= this.local.length && this.sources.every((x) => x.done); }
  async next() {
    if (this.local === null) { this.local = localBlogSearch(this.q); this.localCount = this.local.length; }
    if (this.pos < this.local.length) {
      const page = this.local.slice(this.pos, this.pos + this.pageSize);
      this.pos += page.length; page.forEach((it) => this.seen.add(it.key));
      return page;
    }
    for (let round = 0; round < 3; round++) {
      const live = this.sources.filter((x) => !x.done);
      if (!live.length) return [];
      const res = await Promise.allSettled(live.map((x) => (x.t === 'hn' ? hnSearch(this.q, x.st) : fromDevto(x.s, x.st, 15))));
      const lists = res.map((r, i) => {
        if (r.status === 'rejected') { this.errors++; live[i].done = true; return []; }
        if (!r.value.more) live[i].done = true;
        return r.value.items.filter((it) => it.url && it.title && !this.seen.has(it.key));
      });
      const fresh = [];
      for (let i = 0; lists.some((l) => i < l.length); i++) lists.forEach((l) => {
        const it = l[i]; if (it && !this.seen.has(it.key)) { this.seen.add(it.key); fresh.push(remember({ ...it, badge: '' })); }
      });
      if (fresh.length) return fresh;
    }
    return [];
  }
}
