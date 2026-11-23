// Tiny persistent store on localStorage. Every read/write is guarded:
// storage can be full, disabled (private mode) or cleared at any time.
import { DEFAULT_INTERESTS } from './catalog.js';

const NS = 'devtube:';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(NS + key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(NS + key, JSON.stringify(value)); return true; }
  catch { return false; }
}

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => listeners.forEach((fn) => { try { fn(what); } catch {} });

// ── Settings
const DEFAULT_SETTINGS = {
  apiKey: '',
  strict: true,
  discovery: true,          // also search beyond curated channels (API mode)
  pipedInstance: '',        // optional custom Piped API base
  interests: DEFAULT_INTERESTS,
  onboarded: false,
  speed: 1,
};
export const settings = {
  get() { return { ...DEFAULT_SETTINGS, ...read('settings', {}) }; },
  set(patch) { const s = { ...this.get(), ...patch }; write('settings', s); emit('settings'); return s; },
};

// ── Video library collections (saved, liked) keyed by video id → video snapshot
function collection(name) {
  return {
    all() { return read(name, []); },
    has(id) { return this.all().some((v) => v.id === id); },
    toggle(video) {
      let list = this.all();
      const exists = list.some((v) => v.id === video.id);
      list = exists ? list.filter((v) => v.id !== video.id) : [slim(video), ...list].slice(0, 500);
      write(name, list); emit(name);
      return !exists;
    },
    remove(id) { write(name, this.all().filter((v) => v.id !== id)); emit(name); },
  };
}
export const saved = collection('saved');
export const liked = collection('liked');

function slim(v) {
  const { id, title, channelId, channelTitle, thumb, duration, publishedAt, isShort } = v;
  return { id, title, channelId, channelTitle, thumb, duration, publishedAt, isShort, at: Date.now() };
}

// ── History + resume progress
export const history = {
  all() { return read('history', []); },
  push(video) {
    const list = this.all().filter((v) => v.id !== video.id);
    list.unshift(slim(video));
    write('history', list.slice(0, 300)); emit('history');
  },
  clear() { write('history', []); write('progress', {}); emit('history'); },
};

export const progress = {
  all() { return read('progress', {}); },
  get(id) { return this.all()[id] || null; },
  set(id, t, d) {
    const all = this.all();
    all[id] = { t: Math.floor(t), d: Math.floor(d), at: Date.now() };
    write('progress', all);
  },
  ratio(id) { const p = this.get(id); return p && p.d ? Math.min(1, p.t / p.d) : 0; },
};

// ── Timestamped notes per video
export const notes = {
  all() { return read('notes', {}); },               // { videoId: { video, items:[{t,text,at}] } }
  for(id) { return (this.all()[id] || { items: [] }).items; },
  add(video, t, text) {
    const all = this.all();
    const entry = all[video.id] || { video: slim(video), items: [] };
    entry.items.push({ t: Math.floor(t), text, at: Date.now() });
    entry.items.sort((a, b) => a.t - b.t);
    all[video.id] = entry; write('notes', all); emit('notes');
  },
  remove(id, at) {
    const all = this.all();
    if (!all[id]) return;
    all[id].items = all[id].items.filter((n) => n.at !== at);
    if (!all[id].items.length) delete all[id];
    write('notes', all); emit('notes');
  },
};

// ── Learning stats: seconds watched per day (YYYY-MM-DD)
export const stats = {
  all() { return read('stats', {}); },
  add(seconds) {
    const all = this.all(); const k = dayKey(new Date());
    all[k] = (all[k] || 0) + seconds; write('stats', all);
    window.Engage?.watch(seconds);
  },
  today() { return this.all()[dayKey(new Date())] || 0; },
  week() {
    const all = this.all(); let sum = 0;
    for (let i = 0; i < 7; i++) sum += all[dayKey(new Date(Date.now() - i * 864e5))] || 0;
    return sum;
  },
  streak() {
    const all = this.all(); let n = 0;
    for (let i = 0; ; i++) {
      const k = dayKey(new Date(Date.now() - i * 864e5));
      if ((all[k] || 0) >= 60) n++;
      else if (i === 0) continue;   // today not started yet doesn't break the streak
      else break;
    }
    return n;
  },
};
function dayKey(d) { return d.toISOString().slice(0, 10); }

// ── Followed / custom channels
export const follows = {
  hidden() { return read('hiddenChannels', []); },
  toggleHidden(key) {
    const h = new Set(this.hidden());
    h.has(key) ? h.delete(key) : h.add(key);
    write('hiddenChannels', [...h]); emit('channels');
  },
  custom() { return read('customChannels', []); },
  addCustom(ch) {
    const list = this.custom().filter((c) => c.key !== ch.key);
    list.push(ch); write('customChannels', list); emit('channels');
  },
  removeCustom(key) { write('customChannels', this.custom().filter((c) => c.key !== key)); emit('channels'); },
};

export const searches = {
  recent() { return read('recentSearches', []); },
  push(q) { write('recentSearches', [q, ...this.recent().filter((x) => x !== q)].slice(0, 12)); },
  clear() { write('recentSearches', []); },
};

// ── TTL cache for API responses (saves YouTube quota)
export const cache = {
  get(key) {
    const hit = read('c:' + key, null);
    if (!hit) return null;
    if (Date.now() > hit.exp) { try { localStorage.removeItem(NS + 'c:' + key); } catch {} return null; }
    return hit.v;
  },
  set(key, v, ttlMs) {
    if (!write('c:' + key, { v, exp: Date.now() + ttlMs })) {
      this.purge(); write('c:' + key, { v, exp: Date.now() + ttlMs });
    }
  },
  purge() {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(NS + 'c:')).forEach((k) => localStorage.removeItem(k));
    } catch {}
  },
};

// ── Export / import of personal data
const PERSONAL = ['settings', 'saved', 'liked', 'history', 'progress', 'notes', 'stats',
  'hiddenChannels', 'customChannels', 'recentSearches', 'memesSaved', 'factsSaved', 'engage'];
export function exportData() {
  const out = {}; PERSONAL.forEach((k) => { out[k] = read(k, null); });
  return { app: 'devtube', version: 1, exportedAt: new Date().toISOString(), data: out };
}
export function importData(json) {
  if (!json || json.app !== 'devtube' || !json.data) throw new Error('Not a DevTube backup file');
  PERSONAL.forEach((k) => { if (json.data[k] != null) write(k, json.data[k]); });
  emit('import');
}
