// Feed engine: merges many sources (channel uploads, searches) into one
// de-duplicated, round-robin, infinitely pageable stream.
import { provider, isDevContent, hasKey, thumb } from './api.js';
import { CHANNELS } from './catalog.js';
import { follows, settings, history } from './store.js';

// ── Daily snapshot (data/snapshot.json, built by a GitHub Action): resolved
// channels + latest uploads, so first paint needs zero API calls.
let snapP = null;
export function loadSnapshot() {
  return snapP ||= fetch('data/snapshot.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
}
const SHORT_MAX = 180;
function snapshotVideos(snap, channelId) {
  return (snap?.videos?.[channelId] || []).map((v) => ({
    ...v, description: '', isShort: v.duration > 0 && v.duration <= SHORT_MAX, thumb: thumb(v.id),
  }));
}

// Most-watched videos of a creator: the snapshot's `top` list (popular uploads), or — on
// older snapshots — their recent uploads sorted by views.
function snapshotTop(snap, channelId) {
  const list = snap?.top?.[channelId] || [...(snap?.videos?.[channelId] || [])].sort((a, b) => (b.views || 0) - (a.views || 0));
  return list.map((v) => ({ ...v, description: '', isShort: v.duration > 0 && v.duration <= SHORT_MAX, thumb: thumb(v.id) }));
}

// Every video any feed has shown this session — instant search indexes these too.
export const SEEN = new Map();
function remember(list) {
  list.forEach((v) => SEEN.set(v.id, v));
  if (SEEN.size > 8000) [...SEEN.keys()].slice(0, SEEN.size - 8000).forEach((k) => SEEN.delete(k));
}

// ── Channel registry: catalog + custom − hidden. Snapshot first, API only for the rest.
let registry = null, registrySig = '';
export async function channels() {
  const p = provider();
  const snap = await loadSnapshot();
  const custom = follows.custom();
  const sig = p.name + ':' + settings.get().apiKey + ':' + custom.map((c) => c.key).join(',') + ':' + (snap?.generatedAt || '');
  if (registry && registrySig === sig) return registry;
  const refs = [...CHANNELS, ...custom.map((c) => ({ ...c, custom: true }))];
  const fromSnap = new Map((snap?.channels || []).map((c) => [c.key, c]));
  const missing = refs.filter((r) => !fromSnap.has(r.key));
  let resolved = new Map();
  if (missing.length) {
    try { resolved = await p.resolveChannels(missing); } catch (e) { if (!fromSnap.size) throw e; }
  }
  registry = refs.map((r) => {
    const s = fromSnap.get(r.key);
    if (s) return { ...r, channelId: s.channelId, thumb: s.thumb, uploads: s.uploads, name: r.name || s.name };
    const x = resolved.get(r.key);
    return x ? { ...r, ...x, name: r.name || x.title } : null;
  }).filter(Boolean);
  registrySig = sig;
  return registry;
}
export const invalidateChannels = () => { registry = null; };

export async function activeChannels({ topics, kind } = {}) {
  const hidden = new Set(follows.hidden());
  return (await channels()).filter((c) => !hidden.has(c.key)
    && (kind ? (c.kind || 'video') === kind : true)
    && (!topics || c.custom || c.topics.some((t) => topics.includes(t))));
}
export async function curatedIds() {
  return new Set((await channels()).map((c) => c.channelId));
}

// ── Sources
class ChannelSource {
  constructor(ch) { this.ch = ch; this.token = undefined; this.done = false; this.buf = []; this.label = ch.name; this.snapUsed = false; }
  async fetch() {
    if (!this.snapUsed) {             // instant: serve the daily snapshot first
      this.snapUsed = true;
      const list = snapshotVideos(await loadSnapshot(), this.ch.channelId);
      if (list.length) return list;
    }
    const { items, next } = await provider().channelPage(this.ch, this.token);
    this.token = next; if (!next) this.done = true;
    return items;
  }
}
class SearchSource {
  constructor(query, opts = {}) { this.query = query; this.opts = opts; this.token = undefined; this.done = false; this.buf = []; this.label = query; }
  async fetch() {
    const { items, next } = await provider().search(this.query, { ...this.opts, token: this.token });
    this.token = next; if (!next) this.done = true;
    return items;
  }
}
// ── Quality filters for "top" lists: popular isn't enough — it must be real learning content
// about the topic, not a course launch, giveaway or channel update.
const PROMO = /\b(announcement|announcing|course launch|live course|launching|giveaway|trailer|enrol+(ment)?|admissions?|discount|sale|offer|webinar|bootcamp|cohort|join (us|now|my)|channel update|q ?& ?a|ama|live stream|livestream|reaction|vlog|unboxing|setup tour|day in the life|merch)\b/i;
const TOPIC_WORDS = {
  java: /\b(java|jvm|jdk|spring|hibernate|jpa|maven|gradle|kotlin|junit|virtual threads?|concurrency|multithreading|streams?)\b/i,
  hld: /\b(system design|design (a|an|the)|architecture|scal(e|able|ability|ing)|distributed|load balanc|cach(e|ing)|high level|hld)\b/i,
  lld: /\b(lld|low level|design patterns?|oop|object oriented|solid|class diagram|machine coding|clean code|refactor)/i,
  dist: /\b(distributed|consensus|raft|paxos|replication|partition|sharding|cap theorem|consistency|kafka|clocks?|fault toleran)/i,
  micro: /\b(microservices?|architecture|api|event[- ]driven|domain[- ]driven|ddd|monolith|saga|cqrs|grpc|rest)\b/i,
  data: /\b(database|sql|postgres|mysql|mongo|kafka|redis|cach(e|ing)|index(es|ing)?|transactions?|nosql|cassandra|dynamo|elasticsearch|storage)/i,
  devops: /\b(docker|kubernetes|k8s|devops|ci ?\/ ?cd|terraform|helm|jenkins|github actions|ansible|observability|prometheus|grafana|linux)\b/i,
  cloud: /\b(aws|azure|gcp|google cloud|cloud|serverless|lambda|s3|ec2)\b/i,
  ai: /\b(ai|llms?|gpt|machine learning|ml|rag|agents?|agentic|neural|deep learning|transformers?|langchain|prompt|embeddings?|genai|mcp)\b/i,
  python: /\b(python|django|fastapi|flask|pandas|numpy|asyncio|pytest)\b/i,
  dsa: /\b(leetcode|dsa|algorithms?|data structures?|arrays?|graphs?|trees?|dynamic programming|dp|recursion|binary search|coding interview|sliding window)\b/i,
  career: /\b(career|engineers?|interview|jobs?|senior|staff|principal|promotion|talk|keynote|productivity|lessons?)\b/i,
};
const goodTop = (v, topicIds) => !PROMO.test(v.title || '') && (!topicIds?.length || topicIds.some((t) => !TOPIC_WORDS[t] || TOPIC_WORDS[t].test(v.title || '')));

// All-time most-watched videos of a set of creators, best first, filtered for quality and topic.
// Leads every "Top" feed.
class TopSource {
  constructor(chs, topicIds) { this.chs = chs; this.topicIds = topicIds; this.done = false; this.buf = []; this.label = 'Top'; }
  async fetch() {
    this.done = true;
    const snap = await loadSnapshot();
    return this.chs.flatMap((c) => snapshotTop(snap, c.channelId)).filter((v) => goodTop(v, this.topicIds))
      .sort((a, b) => (b.views || 0) - (a.views || 0));
  }
}
export const channelSource = (ch) => new ChannelSource(ch);
export const searchSource = (q, opts) => new SearchSource(q, opts);

// mode: 'videos' (no shorts) | 'shorts' | 'all' | 'long' (podcast-length ≥ 20 min)
export class Feed {
  // lead: a source served first, in its own order (the most-watched list); order 'top' also sorts
  // every later page by views, so the best videos always come first.
  constructor(sources, { mode = 'videos', pageSize = 24, strict = true, lead = null, order = 'latest' } = {}) {
    this.sources = sources; this.mode = mode; this.pageSize = pageSize; this.strict = strict;
    this.lead = lead; this.order = order;
    this.seen = new Set(); this.errors = []; this.rr = 0; this.fc = 0; this.curated = null;
  }
  get exhausted() { return (!this.lead || (this.lead.done && !this.lead.buf.length)) && this.sources.every((s) => s.done && !s.buf.length); }

  accept(v) {
    if (this.seen.has(v.id)) return false;
    if (this.mode === 'videos' && v.isShort) return false;
    if (this.mode === 'shorts' && !v.isShort) return false;
    if (this.mode === 'long' && v.duration < 20 * 60) return false;
    if (this.strict && !isDevContent(v, this.curated)) return false;
    return true;
  }

  async next() {
    if (!this.curated) this.curated = await curatedIds().catch(() => new Set());
    const out = [];
    if (this.lead && !(this.lead.done && !this.lead.buf.length)) {
      if (!this.lead.done) { try { this.lead.buf = (await this.lead.fetch()).filter((v) => this.accept(v)); } catch { this.lead.buf = []; } }
      while (out.length < this.pageSize && this.lead.buf.length) {
        const v = this.lead.buf.shift();
        if (!this.seen.has(v.id)) { this.seen.add(v.id); v.fromLead = true; out.push(v); }
      }
      if (out.length >= this.pageSize || this.sources.every((x) => x.done && !x.buf.length)) { remember(out); return out; }
    }
    for (let round = 0; round < 5 && out.length < this.pageSize && !this.exhausted; round++) {
      // fetch a rotating window of sources, not all at once (quota + speed)
      const n = this.sources.length, need = [];
      for (let i = 0; i < n && need.length < 10; i++) {
        const s = this.sources[(this.fc + i) % n];
        if (!s.done && s.buf.length < 3) need.push(s);
      }
      this.fc = (this.fc + Math.max(1, need.length)) % Math.max(1, n);
      await pool(need, 6, async (s) => {
        try { s.buf.push(...(await s.fetch()).filter((v) => this.accept(v))); }
        catch (e) { s.done = true; this.errors.push(e); }
      });
      // round-robin take for variety across creators
      let progressed = true;
      while (out.length < this.pageSize && progressed) {
        progressed = false;
        for (let i = 0; i < this.sources.length && out.length < this.pageSize; i++) {
          const s = this.sources[(this.rr + i) % this.sources.length];
          const v = s.buf.shift();
          if (v && !this.seen.has(v.id)) { this.seen.add(v.id); out.push(v); progressed = true; }
        }
        this.rr = (this.rr + 1) % Math.max(1, this.sources.length);
      }
    }
    if (this.order === 'top') {
      const head = out.filter((v) => v.fromLead), rest = out.filter((v) => !v.fromLead);
      out.length = 0; out.push(...head, ...rest.sort((a, b) => (b.views || 0) - (a.views || 0)));
    }
    remember(out);
    return out;
  }
}

async function pool(items, limit, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

// ── Feed factories used by views
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// order 'top' (default): creators' most-watched videos first, then everything else ranked by views.
// order 'latest': newest uploads first (the old behaviour).
export async function topicFeed(topic, { mode = 'videos', order = 'top' } = {}) {
  const chs = await activeChannels({ topics: [topic.id], kind: 'video' });
  const sources = chs.map(channelSource);
  if (hasKey() && settings.get().discovery) topic.queries.forEach((q) => sources.push(searchSource(q, mode === 'shorts' ? { duration: 'short' } : {})));
  const lead = order === 'top' ? new TopSource(chs, [topic.id]) : null;
  return new Feed(sources, { mode, strict: settings.get().strict, lead, order });
}

export async function homeFeed({ order = 'top' } = {}) {
  const s = settings.get();
  const chs = await activeChannels({ topics: s.interests, kind: 'video' });
  const lead = order === 'top' ? new TopSource(chs, s.interests) : null;
  return new Feed(shuffle(chs.map(channelSource)), { mode: 'videos', strict: s.strict, pageSize: 24, lead, order });
}

// ── Daily picks: one must-watch per topic, chosen from that topic's most-watched videos.
// Seeded by the date, so it's stable all day and different every day.
export const dayKey = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function seeded(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Local calendar day number (changes at local midnight).
export const dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);

// Today's must-watch: one per topic. Stable all day, new every day, never repeats a recent
// pick and skips videos you have already watched.
const PICK_KEY = 'devtube:dailyPicks';
function readPickLog() { try { return JSON.parse(localStorage.getItem(PICK_KEY)) || {}; } catch { return {}; } }
export async function dailyPicks(topics) {
  const snap = await loadSnapshot();
  const today = dayNum();
  const log = readPickLog();                              // { days: { [dayNum]: { [topicId]: videoId } } }
  const days = log.days || {};
  const todays = days[today] || {};
  const recent = new Set(Object.entries(days).filter(([d]) => +d < today && +d >= today - 30).flatMap(([, m]) => Object.values(m)));
  const watched = new Set(history.all().map((v) => v.id));
  const used = new Set(), picks = [];
  for (const t of topics) {
    const chs = await activeChannels({ topics: [t.id], kind: 'video' });
    const all = chs.flatMap((c) => snapshotTop(snap, c.channelId)).filter((v) => !v.isShort && v.duration >= 4 * 60 && !used.has(v.id));
    let pool = all.filter((v) => goodTop(v, [t.id]));
    if (pool.length < 3) pool = all.filter((v) => goodTop(v)); // too strict for this topic: drop only promos
    pool = pool.sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 40);
    if (!pool.length) continue;
    let v = pool.find((x) => x.id === todays[t.id]);       // keep today's pick stable all day
    if (!v) {
      const fresh = pool.filter((x) => !recent.has(x.id) && !watched.has(x.id));
      const cand = fresh.length ? fresh : pool.filter((x) => !recent.has(x.id)).length ? pool.filter((x) => !recent.has(x.id)) : pool;
      v = cand[(today + seeded(t.id)) % cand.length];
      todays[t.id] = v.id;
    }
    used.add(v.id); picks.push({ topic: t, video: v });
  }
  days[today] = todays;
  Object.keys(days).forEach((d) => { if (+d < today - 45) delete days[d]; });
  try { localStorage.setItem(PICK_KEY, JSON.stringify({ days })); } catch {}
  return picks;
}

export async function reelsFeed(REEL_QUERIES) {
  const s = settings.get();
  const chs = await activeChannels({ topics: s.interests });
  const sources = shuffle(chs.map(channelSource));
  if (hasKey() && s.discovery) {
    s.interests.flatMap((t) => REEL_QUERIES[t] || []).forEach((q) => sources.push(searchSource(q, { duration: 'short' })));
  }
  return new Feed(sources, { mode: 'shorts', strict: s.strict, pageSize: 10 });
}

export async function podcastFeed(shelf) {
  const s = settings.get();
  const sources = [];
  if (!shelf) (await activeChannels({ kind: 'podcast' })).forEach((c) => sources.push(channelSource(c)));
  else shelf.queries.forEach((q) => sources.push(searchSource(q, { duration: 'long' })));
  return new Feed(sources, { mode: 'long', strict: s.strict, pageSize: 18 });
}

export async function searchFeed(q, duration) {
  const s = settings.get();
  return new Feed([searchSource(q, duration ? { duration } : {})], { mode: duration === 'short' ? 'shorts' : 'all', strict: s.strict, pageSize: 20 });
}
