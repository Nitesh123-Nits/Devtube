// Instant search — runs entirely on the device, no network, results as you type.
//
// Index = daily snapshot (≈3,000 latest uploads from every curated creator)
//       + every video seen in feeds this session + Library (history, saved, liked).
// Ranking: whole-word title match > prefix > channel match > substring > 1-typo match,
// plus phrase, recency and popularity bonuses. Dev shorthands are expanded (k8s, hld, lld…).
//
// searchFeedCombined(): instant local results first, then live YouTube results
// (API key or Piped) appended forever as you scroll — one infinite list, de-duplicated.
import { loadSnapshot, channels, SEEN, searchFeed } from './feed.js';
import { history, saved, liked } from './store.js';
import { thumb } from './api.js';
import { TOPICS } from './catalog.js';

const SHORT_MAX = 180;

// Developer shorthands → what they mean (matched as phrases in titles)
export const ALIAS = {
  k8s: ['kubernetes'], kube: ['kubernetes'], sb: ['spring boot'], springboot: ['spring boot'], spring: ['spring'],
  hld: ['system design', 'high level design', 'hld'], lld: ['low level design', 'lld', 'object oriented design'],
  sd: ['system design'], ms: ['microservice', 'microservices'], msa: ['microservice'], ddd: ['domain driven design', 'ddd'],
  js: ['javascript'], ts: ['typescript'], py: ['python'], ml: ['machine learning', 'ml'], dl: ['deep learning'],
  ai: ['ai', 'artificial intelligence'], genai: ['generative ai', 'genai', 'gen ai'], llm: ['llm', 'large language model'],
  dsa: ['data structures', 'algorithms', 'dsa', 'leetcode'], db: ['database', 'db'], pg: ['postgres', 'postgresql'],
  sql: ['sql'], nosql: ['nosql', 'mongodb', 'cassandra', 'dynamodb'], gcp: ['google cloud', 'gcp'],
  aws: ['aws', 'amazon web services'], cicd: ['ci/cd', 'ci cd', 'continuous integration', 'github actions', 'jenkins'],
  ci: ['ci/cd', 'continuous integration'], oop: ['object oriented', 'oop'], jvm: ['jvm', 'java virtual machine'],
  gc: ['garbage collection', 'garbage collector', 'gc'], mq: ['message queue', 'rabbitmq', 'kafka'],
  rag: ['rag', 'retrieval augmented'], vt: ['virtual threads'], tdd: ['test driven', 'tdd'], api: ['api', 'rest'],
  rest: ['rest', 'restful'], grpc: ['grpc'], cap: ['cap theorem'], acid: ['acid', 'transactions'],
  docker: ['docker', 'container'], devops: ['devops', 'ci/cd', 'kubernetes', 'docker'], solid: ['solid principles', 'solid'],
};

export const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[’'`]/g, '').replace(/[^a-z0-9+#ऀ-ॿ]+/g, ' ').trim();
export const tokens = (s) => norm(s).split(' ').filter(Boolean);

// edit distance ≤ 1 (insert/delete/substitute/transpose), cheap early-exit
function near1(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (la === lb) {
      if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; continue; } // transpose
      i++; j++;
    } else if (la > lb) i++; else j++;
  }
  return edits + (la - i) + (lb - j) <= 1;
}

// ── index ──────────────────────────────────────────────────────
let index = [], indexSig = '';
async function buildIndex() {
  const snap = await loadSnapshot();
  const lib = [...history.all(), ...saved.all(), ...liked.all()];
  const sig = (snap?.generatedAt || '') + ':' + SEEN.size + ':' + lib.length;
  if (sig === indexSig) return index;
  const byId = new Map();
  const add = (v) => {
    if (!v || !v.id || !v.title || byId.has(v.id)) return;
    const d = v.duration || 0;
    byId.set(v.id, {
      v: { ...v, thumb: v.thumb || thumb(v.id), isShort: v.isShort ?? (d > 0 && d <= SHORT_MAX), description: v.description || '' },
      title: norm(v.title), tt: tokens(v.title), ct: tokens(v.channelTitle),
      t: v.publishedAt ? Date.parse(v.publishedAt) || 0 : 0, views: v.views || 0,
    });
  };
  Object.values(snap?.videos || {}).forEach((list) => list.forEach(add));
  SEEN.forEach(add);
  lib.forEach(add);
  index = [...byId.values()];
  indexSig = sig;
  return index;
}
export function warmIndex() { buildIndex().catch(() => {}); }

function termScore(e, term, alts) {
  let best = 0;
  for (const tok of e.tt) {
    if (tok === term) { best = Math.max(best, 10); break; }
    if (term.length >= 2 && tok.startsWith(term)) best = Math.max(best, 6);
    else if (term.length >= 5 && tok.length >= 4 && near1(tok, term)) best = Math.max(best, 2.5);
  }
  if (best < 10) for (const tok of e.ct) {
    if (tok === term || (term.length >= 2 && tok.startsWith(term))) { best = Math.max(best, 4); break; }
  }
  if (best < 3 && term.length >= 3 && e.title.includes(term)) best = Math.max(best, 3);
  if (alts) for (const a of alts) if (e.title.includes(a)) { best = Math.max(best, 8); break; }
  return best;
}

const DUR = {
  '': () => true,
  medium: (v) => !v.isShort && v.duration >= 240 && v.duration <= 1200,
  long: (v) => v.duration >= 1200,
  short: (v) => v.isShort,
};

/** Instant, ranked local results for q. */
export async function localSearch(q, d = '') {
  const idx = await buildIndex();
  const terms = tokens(q);
  if (!terms.length) return [];
  const alts = terms.map((t) => ALIAS[t] || null);
  const phrase = norm(q);
  const now = Date.now();
  const strict = [], loose = [];
  const durOk = DUR[d] || DUR[''];
  for (const e of idx) {
    if (!durOk(e.v)) continue;
    let total = 0, hit = 0;
    for (let i = 0; i < terms.length; i++) {
      const s = termScore(e, terms[i], alts[i]);
      if (s > 0) { hit++; total += s; }
    }
    if (!hit) continue;
    if (terms.length > 1 && e.title.includes(phrase)) total += 8;
    const ageDays = e.t ? (now - e.t) / 864e5 : 9999;
    total += ageDays < 30 ? 2 : ageDays < 365 ? 1 : 0;
    total += Math.log10(e.views + 1) * 0.4;
    if (hit === terms.length) strict.push([total, e.v]);
    else if (terms.length > 1 && hit >= Math.ceil(terms.length / 2)) loose.push([total - 10, e.v]);
  }
  strict.sort((a, b) => b[0] - a[0]);
  const out = strict.map((x) => x[1]);
  if (out.length < 12) { loose.sort((a, b) => b[0] - a[0]); out.push(...loose.map((x) => x[1])); }
  return out;
}

/** Creators and topics whose names match q (for quick chips). */
export async function quickMatches(q) {
  const terms = tokens(q); if (!terms.length) return { creators: [], topics: [] };
  const ok = (name) => { const nt = tokens(name); return terms.every((t) => nt.some((x) => x.startsWith(t)) || (ALIAS[t] || []).some((a) => norm(name).includes(a))); };
  let chs = [];
  try { chs = (await channels()).filter((c) => ok(c.name)).slice(0, 8); } catch {}
  const topics = TOPICS.filter((t) => ok(t.name + ' ' + t.id)).slice(0, 6);
  return { creators: chs, topics };
}

/**
 * One infinite list: local matches first (instant), then live YouTube results forever.
 * `gate` is a promise that resolves when the user has stopped typing (so live search,
 * which costs API quota, never fires on every keystroke).
 */
export class CombinedSearchFeed {
  constructor(q, d, gate) {
    this.q = q; this.d = d; this.gate = gate;
    this.local = null; this.pos = 0; this.pageSize = 24;
    this.remote = null; this.remoteFailed = false; this.ids = new Set();
    this.localCount = 0;
  }
  get errors() { return this.remote ? this.remote.errors : []; }
  get exhausted() { return this.local !== null && this.pos >= this.local.length && (this.remoteFailed || (this.remote && this.remote.exhausted)); }
  async next() {
    if (this.local === null) { this.local = await localSearch(this.q, this.d); this.localCount = this.local.length; }
    if (this.pos < this.local.length) {
      const page = this.local.slice(this.pos, this.pos + this.pageSize);
      this.pos += page.length;
      page.forEach((v) => this.ids.add(v.id));
      return page;
    }
    if (!this.remote) {
      await this.gate;
      try { this.remote = await searchFeed(this.q, this.d); } catch { this.remoteFailed = true; return []; }
    }
    const items = (await this.remote.next()).filter((v) => !this.ids.has(v.id));
    items.forEach((v) => this.ids.add(v.id));
    return items;
  }
}
