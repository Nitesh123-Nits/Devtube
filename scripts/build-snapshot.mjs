// Builds data/snapshot.json: resolved channel IDs + latest uploads of every curated
// creator. Run daily by GitHub Actions so the app paints instantly without API calls.
// Quota cost ≈ 1 unit per handle + 2 units per channel for uploads + 2–8 per channel for top videos (~400–700 units/day).
import { writeFile, mkdir } from 'node:fs/promises';
import { CHANNELS } from '../js/catalog.js';

const KEY = process.env.YT_API_KEY;
if (!KEY) { console.error('YT_API_KEY secret is missing'); process.exit(1); }
const API = 'https://www.googleapis.com/youtube/v3/';
const PER_CHANNEL = 50;

async function get(path, params) {
  const u = new URL(API + path);
  Object.entries({ ...params, key: KEY }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${path} ${r.status}: ${j?.error?.message || 'error'}`);
  return j;
}
const isoDur = (s) => {
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || '');
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
};
async function pool(items, n, fn) {
  const q = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); }));
}

const resolved = new Map();
const toCh = (c) => ({ channelId: c.id, title: c.snippet?.title, thumb: c.snippet?.thumbnails?.default?.url || null,
  uploads: c.contentDetails?.relatedPlaylists?.uploads || 'UU' + c.id.slice(2) });

const withId = CHANNELS.filter((c) => c.id);
for (let i = 0; i < withId.length; i += 50) {
  const batch = withId.slice(i, i + 50);
  const j = await get('channels', { part: 'snippet,contentDetails', id: batch.map((c) => c.id).join(','), maxResults: 50 });
  const byId = new Map((j.items || []).map((c) => [c.id, c]));
  batch.forEach((c) => byId.has(c.id) && resolved.set(c.key, toCh(byId.get(c.id))));
}
await pool(CHANNELS.filter((c) => !resolved.has(c.key) && c.handle), 6, async (c) => {
  try {
    const j = await get('channels', { part: 'snippet,contentDetails', forHandle: c.handle });
    if (j.items?.[0]) resolved.set(c.key, toCh(j.items[0]));
    else console.warn('unresolved', c.key, c.handle);
  } catch (e) { console.warn('handle failed', c.key, e.message); }
});

const channels = CHANNELS.filter((c) => resolved.has(c.key)).map((c) => {
  const r = resolved.get(c.key);
  return { key: c.key, name: c.name || r.title, channelId: r.channelId, thumb: r.thumb, uploads: r.uploads, topics: c.topics, kind: c.kind || 'video' };
});
if (channels.length < 10) { console.error(`Only ${channels.length} channels resolved — keeping old snapshot`); process.exit(1); }

const videos = {};
await pool(channels, 6, async (ch) => {
  try {
    const pl = await get('playlistItems', { part: 'contentDetails', playlistId: ch.uploads, maxResults: PER_CHANNEL });
    const ids = (pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
    if (!ids.length) return;
    const v = await get('videos', { part: 'snippet,contentDetails,statistics', id: ids.join(','), maxResults: 50 });
    videos[ch.channelId] = (v.items || []).map((x) => ({
      id: x.id, title: x.snippet.title, channelId: x.snippet.channelId, channelTitle: x.snippet.channelTitle,
      publishedAt: x.snippet.publishedAt, duration: isoDur(x.contentDetails?.duration), views: +x.statistics?.viewCount || 0,
      live: x.snippet.liveBroadcastContent !== 'none',
    })).filter((x) => x.duration > 0 && !x.live).map(({ live, ...rest }) => rest);
  } catch (e) { console.warn('uploads failed', ch.key, e.message); }
});

// ── Most-watched videos per creator (for "top first" ordering and daily picks).
// 1) YouTube's auto "popular uploads" playlist (UULP + channel suffix) — ~2 units.
// 2) Fallback: the last 200 uploads sorted by views — ~8 units. Either way: cheap.
const TOP_PER_CHANNEL = 25;
const mapVideo = (x) => ({
  id: x.id, title: x.snippet.title, channelId: x.snippet.channelId, channelTitle: x.snippet.channelTitle,
  publishedAt: x.snippet.publishedAt, duration: isoDur(x.contentDetails?.duration), views: +x.statistics?.viewCount || 0,
  live: x.snippet.liveBroadcastContent !== 'none',
});
async function detail(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) {
    const v = await get('videos', { part: 'snippet,contentDetails,statistics', id: ids.slice(i, i + 50).join(','), maxResults: 50 });
    out.push(...(v.items || []).map(mapVideo));
  }
  return out.filter((x) => x.duration > 0 && !x.live).map(({ live, ...rest }) => rest);
}
async function playlistIds(playlistId, pages) {
  const ids = []; let pageToken;
  for (let p = 0; p < pages; p++) {
    const pl = await get('playlistItems', { part: 'contentDetails', playlistId, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    ids.push(...(pl.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean));
    pageToken = pl.nextPageToken; if (!pageToken) break;
  }
  return ids;
}
const top = {};
let viaPopular = 0, viaUploads = 0;
await pool(channels, 6, async (ch) => {
  try {
    let list = [];
    try { list = await detail(await playlistIds('UULP' + ch.channelId.slice(2), 1)); if (list.length) viaPopular++; } catch { /* no popular playlist */ }
    if (list.length < 5) { list = await detail(await playlistIds(ch.uploads, 4)); viaUploads++; }
    top[ch.channelId] = list.sort((a, b) => b.views - a.views).slice(0, TOP_PER_CHANNEL);
  } catch (e) { console.warn('top failed', ch.key, e.message); }
});
console.log(`top lists: ${Object.keys(top).length} channels (${viaPopular} via popular playlist, ${viaUploads} via uploads)`);

await mkdir(new URL('../data/', import.meta.url), { recursive: true });
const out = { v: 2, generatedAt: new Date().toISOString(), channels, videos, top };
await writeFile(new URL('../data/snapshot.json', import.meta.url), JSON.stringify(out));
const total = Object.values(videos).reduce((n, l) => n + l.length, 0);
console.log(`snapshot: ${channels.length}/${CHANNELS.length} channels, ${total} videos`);
