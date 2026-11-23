// Builds data/memes.json (programmer memes) server-side, so the app shows memes instantly
// and does not depend on browser CORS. Each source is optional: a failing one is skipped.
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { SUBREDDITS, LEMMY, fromReddit, fromMemeApi, fromLemmy, acceptable, redditUrl, memeApiUrl, lemmyUrl } from '../js/meme-sources.js';

const UA = { 'User-Agent': 'DevTube-memes/1.0 (github.com/Nitesh123-Nits/Devtube)', Accept: 'application/json' };
async function getJSON(url) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}

const all = []; const report = [];
async function source(name, fn) {
  try { const list = await fn(); const ok = list.filter(acceptable); all.push(...ok); report.push(`${name}: ${ok.length}/${list.length}`); }
  catch (e) { report.push(`${name}: FAILED (${e.message})`); }
}

for (const sub of SUBREDDITS) {
  await source(`reddit ${sub} hot`, async () => (await getJSON(redditUrl(sub, 'hot'))).data.children.map(fromReddit));
  await source(`reddit ${sub} top-week`, async () => (await getJSON(redditUrl(sub, 'top'))).data.children.map(fromReddit));
  await source(`meme-api ${sub}`, async () => (await getJSON(memeApiUrl(sub, 50))).memes.map(fromMemeApi));
}
for (const l of LEMMY) {
  for (const sort of ['Hot', 'TopWeek']) {
    await source(`lemmy ${l.base} ${sort}`, async () => {
      const out = [];
      for (let page = 1; page <= 3; page++) out.push(...(await getJSON(lemmyUrl(l, page, sort))).posts.map((p) => fromLemmy(p, l.base)));
      return out;
    });
  }
}
console.log(report.join('\n'));

const seen = new Set();
const memes = all.filter((m) => { const k = m.img.split('?')[0]; if (seen.has(k) || seen.has(m.id)) return false; seen.add(k); seen.add(m.id); return true; })
  .sort((a, b) => b.score - a.score).slice(0, 400).map(({ nsfw, ...m }) => m);

if (memes.length < 20) {
  console.error(`Only ${memes.length} memes collected — keeping the previous file`);
  try { await readFile(new URL('../data/memes.json', import.meta.url)); process.exit(0); } catch { if (!memes.length) process.exit(1); }
}
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(new URL('../data/memes.json', import.meta.url), JSON.stringify({ v: 1, generatedAt: new Date().toISOString(), memes }));
console.log(`memes.json: ${memes.length} memes`);
