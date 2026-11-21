// Content providers behind one interface:
//   resolveChannels(refs) → Map<key, {channelId, title, thumb, uploads}>
//   channelPage(resolved, token) → {items: Video[], next}
//   search(query, {token, duration}) → {items: Video[], next}
// YouTubeProvider (official Data API v3, needs a free key) is primary;
// PipedProvider (open-source YouTube front-end API, no key) is the fallback.
import { cache, settings } from './store.js';
import { ALLOW, BLOCK, OK_CATEGORIES } from './catalog.js';

export class ApiError extends Error {
  constructor(message, reason) { super(message); this.reason = reason; }
}

const HOUR = 36e5;
export const thumb = (id, q = 'mqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;

function isoDuration(iso) {
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || '');
  if (!m) return 0;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}
const SHORT_MAX = 180; // YouTube Shorts can be up to 3 minutes

async function fetchJson(url, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || `http_${res.status}`;
      throw new ApiError(body?.error?.message || `Request failed (${res.status})`, reason);
    }
    return body;
  } finally { clearTimeout(timer); }
}

// ───────────────────────────── YouTube Data API v3
class YouTubeProvider {
  constructor(key) { this.key = key; this.name = 'YouTube Data API'; }

  async get(path, params, ttl) {
    const qs = new URLSearchParams(params);
    const cacheKey = `yt:${path}?${qs}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;
    qs.set('key', this.key);
    const data = await fetchJson(`https://www.googleapis.com/youtube/v3/${path}?${qs}`);
    cache.set(cacheKey, data, ttl);
    return data;
  }

  async resolveChannels(refs) {
    const out = new Map();
    const toChannel = (c) => ({
      channelId: c.id,
      title: c.snippet?.title,
      thumb: c.snippet?.thumbnails?.default?.url,
      uploads: c.contentDetails?.relatedPlaylists?.uploads || ('UU' + c.id.slice(2)),
    });
    const withId = refs.filter((r) => r.id);
    for (let i = 0; i < withId.length; i += 50) {
      const batch = withId.slice(i, i + 50);
      try {
        const data = await this.get('channels', { part: 'snippet,contentDetails', id: batch.map((r) => r.id).join(','), maxResults: 50 }, 7 * 24 * HOUR);
        const byId = new Map((data.items || []).map((c) => [c.id, c]));
        batch.forEach((r) => { const c = byId.get(r.id); if (c) out.set(r.key, toChannel(c)); });
      } catch (e) { if (e.reason === 'quotaExceeded' || e.reason === 'keyInvalid') throw e; }
    }
    // Handles: one cheap (1 unit) call each, cached for a week. Also retry id-refs that failed.
    const pending = refs.filter((r) => !out.has(r.key) && r.handle);
    await Promise.all(pending.map(async (r) => {
      try {
        const data = await this.get('channels', { part: 'snippet,contentDetails', forHandle: r.handle }, 7 * 24 * HOUR);
        const c = data.items?.[0];
        if (c) out.set(r.key, toChannel(c));
      } catch { /* unresolved → skipped */ }
    }));
    return out;
  }

  async channelPage(ch, token) {
    const params = { part: 'contentDetails', playlistId: ch.uploads, maxResults: 30 };
    if (token) params.pageToken = token;
    const data = await this.get('playlistItems', params, 3 * HOUR);
    const ids = (data.items || []).map((it) => it.contentDetails?.videoId).filter(Boolean);
    return { items: await this.videos(ids), next: data.nextPageToken || null };
  }

  async search(q, { token, duration } = {}) {
    const params = {
      part: 'snippet', type: 'video', q, maxResults: 25, safeSearch: 'strict',
      relevanceLanguage: 'en', videoEmbeddable: 'true',
    };
    if (duration) params.videoDuration = duration; // short | medium | long
    if (token) params.pageToken = token;
    const data = await this.get('search', params, 12 * HOUR);
    const ids = (data.items || []).map((it) => it.id?.videoId).filter(Boolean);
    return { items: await this.videos(ids), next: data.nextPageToken || null };
  }

  // videos.list costs 1 unit per 50 ids and gives duration, category, views.
  async videos(ids) {
    if (!ids.length) return [];
    const data = await this.get('videos', { part: 'snippet,contentDetails,statistics', id: ids.join(','), maxResults: 50 }, 6 * HOUR);
    const byId = new Map((data.items || []).map((v) => [v.id, v]));
    return ids.map((id) => byId.get(id)).filter(Boolean).map((v) => {
      const duration = isoDuration(v.contentDetails?.duration);
      return {
        id: v.id,
        title: v.snippet.title,
        description: v.snippet.description || '',
        channelId: v.snippet.channelId,
        channelTitle: v.snippet.channelTitle,
        publishedAt: v.snippet.publishedAt,
        categoryId: v.snippet.categoryId,
        live: v.snippet.liveBroadcastContent !== 'none',
        views: +v.statistics?.viewCount || 0,
        duration,
        isShort: duration > 0 && duration <= SHORT_MAX,
        thumb: thumb(v.id),
      };
    }).filter((v) => v.duration > 0 && !v.live);
  }
}

// ───────────────────────────── Piped (no key, best-effort)
const PIPED_DEFAULTS = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.private.coffee',
  'https://pipedapi.reallyaweso.me',
  'https://pipedapi.leptons.xyz',
];

class PipedProvider {
  constructor(custom) {
    this.name = 'Piped (no key)';
    this.instances = [custom, ...PIPED_DEFAULTS].filter(Boolean);
    this.good = null;
  }

  // Fast path: the last server that worked gets 4 s; otherwise ALL servers are asked at
  // once and the first good answer wins (instead of waiting 8 s per dead server in turn).
  async get(path, ttl = 2 * HOUR) {
    const cacheKey = `pp:${path}`;
    const hit = cache.get(cacheKey);
    if (hit) return hit;
    const one = async (base, ms) => {
      const data = await fetchJson(base + path, ms);
      if (data?.error) throw new ApiError(data.message || data.error, 'piped');
      return { base, data };
    };
    let res = null;
    if (this.good) { try { res = await one(this.good, 4000); } catch { /* fall through to the race */ } }
    if (!res) {
      try { res = await Promise.any(this.instances.filter((b) => b !== this.good).map((b) => one(b, 8000))); }
      catch { throw new ApiError('No-key mode could not reach any Piped server. Add a free YouTube API key in Settings for reliable feeds.', 'pipedDown'); }
    }
    this.good = res.base;
    cache.set(cacheKey, res.data, ttl);
    return res.data;
  }

  async resolveChannels(refs) {
    const out = new Map();
    refs.filter((r) => r.id).forEach((r) => out.set(r.key, { channelId: r.id, title: r.name, thumb: null, uploads: 'UU' + r.id.slice(2) }));
    return out;
  }

  map(list) {
    return (list || []).filter((s) => s.url?.includes('/watch') && (s.type === undefined || s.type === 'stream')).map((s) => {
      const id = new URLSearchParams(s.url.split('?')[1]).get('v');
      return {
        id,
        title: s.title,
        description: s.shortDescription || '',
        channelId: (s.uploaderUrl || '').split('/channel/')[1] || '',
        channelTitle: s.uploaderName,
        publishedAt: s.uploaded > 0 ? new Date(s.uploaded).toISOString() : null,
        views: s.views || 0,
        duration: s.duration || 0,
        isShort: !!s.isShort || (s.duration > 0 && s.duration <= SHORT_MAX),
        thumb: thumb(id),
      };
    }).filter((v) => v.id && v.duration > 0);
  }

  async channelPage(ch, token) {
    const data = token
      ? await this.get(`/nextpage/channel/${ch.channelId}?nextpage=${encodeURIComponent(token)}`)
      : await this.get(`/channel/${ch.channelId}`);
    if (!ch.thumb && data.avatarUrl) ch.thumb = data.avatarUrl;
    return { items: this.map(data.relatedStreams), next: data.nextpage || null };
  }

  async search(q, { token, duration } = {}) {
    const data = token
      ? await this.get(`/nextpage/search?nextpage=${encodeURIComponent(token)}&q=${encodeURIComponent(q)}&filter=videos`)
      : await this.get(`/search?q=${encodeURIComponent(q)}&filter=videos`);
    let items = this.map(data.items);
    if (duration === 'short') items = items.filter((v) => v.isShort);
    if (duration === 'long') items = items.filter((v) => v.duration >= 20 * 60);
    return { items, next: data.nextpage || null };
  }
}

// ───────────────────────────── facade
let current = null, currentSig = '';
export function provider() {
  const s = settings.get();
  const sig = s.apiKey ? 'yt:' + s.apiKey : 'pp:' + s.pipedInstance;
  if (sig !== currentSig) {
    current = s.apiKey ? new YouTubeProvider(s.apiKey.trim()) : new PipedProvider(s.pipedInstance.trim());
    currentSig = sig;
  }
  return current;
}
export const hasKey = () => !!settings.get().apiKey;

// Strict "developer content only" gate for results that are NOT from curated channels.
export function isDevContent(video, curatedIds) {
  if (curatedIds.has(video.channelId)) return true;
  const text = `${video.title} ${video.channelTitle}`;
  if (BLOCK.test(text)) return false;
  if (!ALLOW.test(text + ' ' + (video.description || '').slice(0, 300))) return false;
  if (video.categoryId && !OK_CATEGORIES.has(video.categoryId)) return false;
  return true;
}
