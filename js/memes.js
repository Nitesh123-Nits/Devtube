// Programmer memes: daily server-built snapshot first (instant), then live sources forever.
import { SUBREDDITS, LEMMY, fromReddit, fromMemeApi, fromLemmy, acceptable, redditUrl, memeApiUrl, lemmyUrl } from './meme-sources.js';

let snapP = null;
export const loadMemeSnapshot = () =>
  (snapP ||= fetch('data/memes.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));

async function getJSON(url, ms = 9000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Seeded shuffle so the order changes every day but stays stable within a day.
function dailyShuffle(list) {
  let seed = Number(new Date().toISOString().slice(0, 10).replace(/-/g, ''));
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  return list.map((m, i) => [Math.log10((m.score || 0) + 10) + rnd() * 1.5 - i * 0.0005, m]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

export class MemeFeed {
  constructor() {
    this.seen = new Set(); this.snap = null; this.pos = 0; this.errors = 0;
    this.live = [
      ...LEMMY.map((l) => ({ name: l.base, page: 1, done: false, fetch: async (s) => {
        const data = await getJSON(lemmyUrl(l, s.page++, 'Hot'));
        if (!data.posts?.length) s.done = true;
        return data.posts.map((p) => fromLemmy(p, l.base));
      } })),
      ...SUBREDDITS.slice(0, 2).map((sub) => ({ name: 'meme-api ' + sub, stale: 0, done: false, fetch: async () =>
        (await getJSON(memeApiUrl(sub, 50))).memes.map(fromMemeApi) })),
      ...SUBREDDITS.slice(0, 1).map((sub) => ({ name: 'reddit ' + sub, after: '', done: false, fetch: async (s) => {
        const data = await getJSON(redditUrl(sub, 'hot', s.after));
        s.after = data.data?.after; if (!s.after) s.done = true;
        return data.data.children.map(fromReddit);
      } })),
    ];
  }
  get exhausted() { return this.snap && this.pos >= this.snap.length && this.live.every((s) => s.done); }
  take(list) {
    const out = [];
    for (const m of list) {
      const k = m.img.split('?')[0];
      if (!acceptable(m) || this.seen.has(m.id) || this.seen.has(k)) continue;
      this.seen.add(m.id); this.seen.add(k); out.push(m);
    }
    return out;
  }
  async next(n = 18) {
    if (!this.snap) this.snap = dailyShuffle((await loadMemeSnapshot())?.memes || []);
    if (this.pos < this.snap.length) {
      const page = this.take(this.snap.slice(this.pos, this.pos + n)); this.pos += n;
      if (page.length) return page;
    }
    for (let round = 0; round < 3; round++) {
      const active = this.live.filter((s) => !s.done);
      if (!active.length) return [];
      const res = await Promise.allSettled(active.map((s) => s.fetch(s)));
      const lists = res.map((r, i) => {
        if (r.status === 'rejected') { this.errors++; active[i].done = true; return []; }
        const fresh = this.take(r.value);
        if (active[i].stale !== undefined) { active[i].stale = fresh.length ? 0 : active[i].stale + 1; if (active[i].stale >= 3) active[i].done = true; }
        return fresh;
      });
      const out = [];
      for (let i = 0; lists.some((l) => i < l.length); i++) lists.forEach((l) => l[i] && out.push(l[i]));
      if (out.length) return out;
    }
    return [];
  }
}

// Saved memes (this device; included in backups)
const KEY = 'devtube:memesSaved';
const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const memeSaved = {
  all: readSaved,
  has: (id) => readSaved().some((m) => m.id === id),
  toggle(m) {
    let list = readSaved(); const on = !list.some((x) => x.id === m.id);
    list = on ? [{ ...m, at: Date.now() }, ...list].slice(0, 500) : list.filter((x) => x.id !== m.id);
    try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
    return on;
  },
};
