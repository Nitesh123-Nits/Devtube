// DevTube — app shell, router and views.
import { TOPICS, PODCAST_SHELVES, REEL_QUERIES } from './catalog.js';
import { settings, saved, liked, history, progress, notes, stats, follows, searches, cache, exportData, importData, onChange } from './store.js';
import { provider, hasKey, thumb } from './api.js';
import { Feed, channelSource, activeChannels, channels, invalidateChannels, topicFeed, homeFeed, reelsFeed, podcastFeed, searchFeed, dailyPicks, dayKey, seeded } from './feed.js';
import { openPlayer, closePlayer, createPlayer } from './player.js';
import { CombinedSearchFeed, quickMatches, warmIndex } from './search.js';
import { h, esc, icon, videoCard, skeletons, infinite, toast, fmtTime, fmtMinutes, timeAgo } from './ui.js';
import { CLASSICS, PAPERS, CLASSIC_GROUPS, CLASSIC_MAP, CURATED_FOR } from './classics.js';
import { renderMd } from './md.js';
import { ACCENTS, DEFAULT_ACCENT, getAccent, applyAccent, resetAccent, restoreAccent } from './accent.js';
restoreAccent(); // saved theme colour, applied as soon as the app starts
import { BlogSearchFeed } from './blogs.js';
import { BLOG_CATS, catById as feedCats, BlogFeed, cachedFirst, saveFirst, loadArticle, sanitize, blogSaved, blogRead, recall, remember } from './blogs.js';

const main = document.getElementById('main');
let teardown = [];            // cleanup fns for the current view
let viewToken = 0;            // guards async work from stale views
const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

// ───────────────────────────── routing
const routes = [
  [/^\/home$/, viewHome],
  [/^\/explore$/, viewExplore],
  [/^\/topic\/([\w-]+)$/, viewTopic],
  [/^\/reels$/, viewReels],
  [/^\/blogs$/, viewBlogs],
  [/^\/read$/, viewRead],
  [/^\/podcasts$/, viewPodcasts],
  [/^\/channels$/, viewChannels],
  [/^\/channel\/(.+)$/, viewChannel],
  [/^\/search$/, viewSearch],
  [/^\/library$/, viewLibrary],
  [/^\/settings$/, viewSettings],
];

function parseHash() {
  const raw = (location.hash || '#/home').slice(1);
  const [path, qs = ''] = raw.split('?');
  const params = new URLSearchParams(qs); params.delete('v');
  return { path: path || '/home', params };
}

let lastKey = '';
function route() {
  const { path, params } = parseHash();
  const key = path + '?' + params;
  if (key === lastKey && main.childElementCount) return;  // only the ?v= player param changed
  lastKey = key;
  closePlayer({ nav: true });
  teardown.forEach((fn) => { try { fn(); } catch {} }); teardown = [];
  const token = ++viewToken;
  main.innerHTML = '';
  main.scrollTop = 0; window.scrollTo(0, 0);
  document.body.dataset.view = path.split('/')[1];
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', path.startsWith('/' + a.dataset.nav)
    || (a.dataset.nav === 'explore' && path.startsWith('/topic'))
    || (a.dataset.nav === 'blogs' && path.startsWith('/read'))));
  for (const [re, fn] of routes) {
    const m = re.exec(path);
    if (m) return fn({ token, params, args: m.slice(1).map(decodeURIComponent) });
  }
  location.hash = '#/home';
}
const alive = (token) => token === viewToken;

// ───────────────────────────── shared pieces
function noKeyBanner() {
  if (hasKey()) return '';
  return `<div class="banner">
    <div><b>No-key mode.</b> Feeds come from open Piped servers and can be slow or down.
    Add a free YouTube Data API key for fast, unlimited feeds, search and reels.</div>
    <a class="btn-accent" href="#/settings">Add key</a></div>`;
}

function errorBox(err) {
  const quota = err?.reason === 'quotaExceeded';
  const bad = err?.reason === 'keyInvalid' || err?.reason === 'badRequest' && /key/i.test(err.message);
  return `<div class="empty">
    <div class="empty-ic">${icon('x')}</div>
    <h3>${quota ? 'Daily YouTube quota used up' : bad ? 'API key rejected' : 'Couldn’t load content'}</h3>
    <p class="dim">${quota ? 'Cached feeds still work. Quota resets at midnight Pacific time.' : esc(err?.message || 'Network error')}</p>
    <a class="btn-ghost" href="#/settings">Open settings</a></div>`;
}

// Mounts an infinitely-scrolling grid fed by a Feed.
function mountGrid(container, feedPromise, { token, wide = false, emptyText = 'Nothing here yet.' } = {}) {
  container.classList.add('grid'); if (wide) container.classList.add('grid-wide');
  container.innerHTML = skeletons(wide ? 6 : 12);
  container._videos = [];
  const sentinel = h('<div class="sentinel"><span class="spinner"></span></div>');
  container.after(sentinel);
  let feed, first = true;
  const load = async () => {
    try { feed = feed || await feedPromise; } catch (e) { container.innerHTML = errorBox(e); return false; }
    if (!alive(token)) return false;
    const items = await feed.next();
    if (!alive(token)) return false;
    if (first) { container.innerHTML = ''; first = false; }
    container._videos.push(...items);
    container.insertAdjacentHTML('beforeend', items.map((v) => videoCard(v, { wide })).join(''));
    if (!container._videos.length && feed.exhausted) {
      container.innerHTML = feed.errors.length ? errorBox(feed.errors[0]) : `<div class="empty"><p class="dim">${emptyText}</p></div>`;
      return false;
    }
    if (feed.exhausted) { sentinel.innerHTML = '<span class="mono dim small">// end of feed</span>'; return false; }
    return true;
  };
  teardown.push(infinite(sentinel, load));
  teardown.push(() => sentinel.remove());
}

function row(title, videos, { href, wide } = {}) {
  if (!videos.length) return null;
  const el = h(`<section class="row">
    <div class="row-h"><h2>${title}</h2>${href ? `<a class="mono small" href="${href}">see all →</a>` : ''}</div>
    <div class="scroller"></div></section>`);
  const sc = el.querySelector('.scroller');
  sc._videos = videos;
  sc.innerHTML = videos.map((v) => videoCard(v, { wide })).join('');
  return el;
}

function continueWatching() {
  const p = progress.all();
  return history.all().filter((v) => { const x = p[v.id]; return x && x.d && x.t / x.d > 0.03 && x.t / x.d < 0.95; }).slice(0, 15);
}

// Global click → play (any [data-vid] inside a container that has _videos)
document.addEventListener('click', (e) => {
  const card = e.target.closest('[data-vid]');
  if (!card || card.closest('.reels')) return;
  const box = card.closest('.grid, .scroller');
  const list = box?._videos || [];
  const v = list.find((x) => x.id === card.dataset.vid);
  if (v) { e.preventDefault(); openPlayer(v, list.slice(list.indexOf(v) + 1).concat(list.slice(0, list.indexOf(v)))); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches?.('[data-vid]')) e.target.click();
});

// ───────────────────────────── blogs
const SHELVES = {
  classics: { id: 'classics', name: 'Must-Read Classics', icon: '🏛️', color: '#C084FC', blurb: 'The engineering posts and postmortems every backend developer should read — with the key lessons from each' },
  papers: { id: 'papers', name: 'Paper Summaries', icon: '📜', color: '#F472B6', blurb: 'The landmark papers behind scalable, distributed, resilient systems — summarised so you don’t have to read the PDFs' },
};
const catById = { ...feedCats, ...SHELVES };
// Stable for the whole day, different every day.
function dailyPick(list, salt, n = 1) {
  const a = [...list]; let x = seeded(dayKey() + ':' + salt);
  for (let i = a.length - 1; i > 0; i--) { x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
const favicon = (u) => { try { return `https://www.google.com/s2/favicons?domain=${new URL(u).hostname}&sz=64`; } catch { return ''; } };
function blogCard(it) {
  const c = catById[it.cat] || {};
  const meta = [
    it.badge ? `<span class="b-top">🔥 ${esc(it.badge)}</span>` : '',
    it.severity ? `<span class="sev sev-${esc(it.severity)}">${esc(it.severity)}</span>` : '',
    it.mins ? `${it.mins} min read` : '',
    it.score ? `▲ ${it.score}` : '', it.comments ? `💬 ${it.comments}` : '',
    ...(it.tags || []).slice(0, 3).map((t) => `#${esc(String(t).toLowerCase().replace(/\s+/g, ''))}`),
  ].filter(Boolean).join('<i>·</i>');
  return `<article class="bcard${blogRead.has(it.key) ? ' read' : ''}" data-bkey="${esc(it.key)}" tabindex="0" style="--c:${c.color || 'var(--accent)'}">
    <div class="b-main">
      <p class="b-src mono">${it.kind === 'paper' ? '<span class="b-paper">📜</span>' : `<img src="${esc(favicon(it.url))}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`}<span>${esc(it.source)}</span><i>·</i><span>${it.year || timeAgo(it.date)}</span></p>
      <h3>${esc(it.title)}</h3>
      ${it.summary ? `<p class="b-sum">${esc(it.summary)}</p>` : ''}
      ${meta ? `<p class="b-meta mono">${meta}</p>` : ''}
    </div>
    ${it.cover ? `<img class="b-cover" src="${esc(it.cover)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
  </article>`;
}
document.addEventListener('click', (e) => {
  const card = e.target.closest('[data-bkey]');
  if (!card) return;
  e.preventDefault();
  location.hash = '#/read?k=' + encodeURIComponent(card.dataset.bkey);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('[data-bkey]')) e.target.click(); });

function viewBlogs({ token, params }) {
  const want = params.get('c');
  const catId = catById[want] || want === 'saved' ? want : 'foryou';
  if (SHELVES[catId]) return viewShelf(catId);
  const cat = catById[catId];
  main.append(h(`<header class="page-h"><h1>${icon('blog')} Blogs</h1>
    <span class="b-upd mono dim small"></span>
    <button class="btn-ghost sm b-refresh" type="button">↻ Refresh</button>
    <p class="dim">${catId === 'saved' ? 'Articles you saved to read later.' : esc(cat.blurb) + ' — fresh posts keep coming as you scroll.'}</p></header>`));
  main.append(h(`<nav class="chips b-chips" aria-label="Blog categories">
    ${[BLOG_CATS[0], SHELVES.classics, SHELVES.papers, ...BLOG_CATS.slice(1)].map((c) => `<a class="chip${c.id === catId ? ' on' : ''}" href="#/blogs?c=${c.id}" style="--c:${c.color}"><span>${c.icon}</span>${c.name}</a>`).join('')}
    <a class="chip${catId === 'saved' ? ' on' : ''}" href="#/blogs?c=saved">${icon('bookmark')}Saved</a></nav>`));
  main.querySelector('.b-chips .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const pill = h('<button class="b-newpill" type="button" hidden></button>'); main.append(pill);
  const list = h('<div class="blist"></div>'); main.append(list);
  const upd = main.querySelector('.b-upd');
  main.querySelector('.b-refresh').addEventListener('click', () => { cacheBust(catId); lastKey = ''; route(); });

  if (catId === 'saved') {
    main.querySelector('.b-refresh').hidden = true;
    const all = blogSaved.all().map(remember);
    list.innerHTML = all.length ? all.map(blogCard).join('') : `<div class="empty"><div class="empty-ic">${icon('bookmark')}</div><h3>Nothing saved yet</h3><p class="dim">Tap “Save” on any article to keep it here.</p></div>`;
    return;
  }

  const picks = dailyPick(CURATED_FOR[catId] || [], 'blogs:' + catId, 3).map((k) => CLASSIC_MAP[k]).filter(Boolean);
  if (picks.length) {
    list.before(h(`<section class="b-must"><div class="row-h"><h2>⭐ Must-read ${catId === 'foryou' ? 'today' : 'in ' + esc(cat.name)}</h2><a class="mono small" href="#/blogs?c=classics">all classics →</a></div>
      <div class="blist">${picks.map(blogCard).join('')}</div></section>`));
    list.before(h(`<div class="row-h b-feedh"><h2>🔥 Most read right now</h2><span class="mono dim small">then the newest</span></div>`));
  }
  const tag = (items) => items.map((it) => ({ ...it, cat: it.cat || catId }));
  const shown = new Set();
  const append = (items) => { const fresh = items.filter((it) => !shown.has(it.key)); fresh.forEach((it) => shown.add(it.key)); list.insertAdjacentHTML('beforeend', fresh.map(blogCard).join('')); return fresh.length; };
  const setUpd = (at) => { upd.textContent = at ? `updated ${timeAgo(new Date(at).toISOString())}` : ''; };

  const feed = new BlogFeed(cat);
  const cached = cachedFirst(catId);
  let first = !cached;
  if (cached) { feed.prime(cached.items); append(tag(cached.items).map(remember)); setUpd(cached.at); }
  else list.innerHTML = blogSkeletons(6);

  // background refresh: new posts are added on top (or offered with a pill if you've scrolled down)
  let refreshing = false;
  async function refresh() {
    if (refreshing || !alive(token)) return; refreshing = true;
    try {
      const f = new BlogFeed(cat);
      const items = tag(await f.next());
      if (!alive(token) || !items.length) return;
      saveFirst(catId, items); setUpd(Date.now());
      const fresh = items.filter((it) => !shown.has(it.key));
      if (!fresh.length) return;
      const put = () => {
        fresh.forEach((it) => shown.add(it.key));
        list.insertAdjacentHTML('afterbegin', fresh.map(blogCard).join(''));
        [...list.children].slice(0, fresh.length).forEach((el) => el.classList.add('new'));
        pill.hidden = true;
      };
      if (window.scrollY < 300) put();
      else { pill.textContent = `↑ ${fresh.length} new post${fresh.length > 1 ? 's' : ''}`; pill.hidden = false; pill.onclick = () => { put(); window.scrollTo({ top: 0, behavior: 'smooth' }); }; }
    } catch { /* keep what's on screen */ } finally { refreshing = false; }
  }
  if (cached && Date.now() - cached.at > 10 * 60e3) refresh();
  const timer = setInterval(refresh, 10 * 60e3);
  teardown.push(() => clearInterval(timer));

  const sentinel = h('<div class="sentinel"><span class="spinner"></span></div>'); list.after(sentinel);
  teardown.push(() => sentinel.remove());
  teardown.push(infinite(sentinel, async () => {
    const items = tag(await feed.next());
    if (!alive(token)) return false;
    if (first) {
      list.innerHTML = ''; first = false;
      if (items.length) { saveFirst(catId, items); setUpd(Date.now()); }
    }
    append(items);
    if (!list.children.length && feed.exhausted) {
      list.innerHTML = `<div class="empty"><div class="empty-ic">${icon('x')}</div><h3>Couldn’t load articles</h3><p class="dim">Check your internet connection and tap Refresh.</p></div>`;
      return false;
    }
    if (feed.exhausted) { sentinel.innerHTML = '<span class="mono dim small">// you’ve read it all — check back soon</span>'; return false; }
    return true;
  }));
}
// The fixed shelves: curated classics (grouped) and DevTube's own paper summaries (oldest first).
function viewShelf(catId) {
  const shelf = SHELVES[catId];
  main.append(h(`<header class="page-h"><h1>${icon('blog')} Blogs</h1><p class="dim">${esc(shelf.blurb)}.</p></header>`));
  main.append(h(`<nav class="chips b-chips" aria-label="Blog categories">
    ${[BLOG_CATS[0], SHELVES.classics, SHELVES.papers, ...BLOG_CATS.slice(1)].map((c) => `<a class="chip${c.id === catId ? ' on' : ''}" href="#/blogs?c=${c.id}" style="--c:${c.color}"><span>${c.icon}</span>${c.name}</a>`).join('')}
    <a class="chip" href="#/blogs?c=saved">${icon('bookmark')}Saved</a></nav>`));
  main.querySelector('.b-chips .on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const done = (list) => list.filter((x) => blogRead.has(x.key)).length;
  if (catId === 'classics') {
    main.append(h(`<p class="b-progress mono dim small">${done(CLASSICS)} of ${CLASSICS.length} read</p>`));
    CLASSIC_GROUPS.forEach((g) => {
      const items = CLASSICS.filter((c) => c.group === g);
      main.append(h(`<section class="b-group"><h2 class="b-gh">${esc(g)} <span class="mono dim small">${items.length}</span></h2><div class="blist">${items.map(blogCard).join('')}</div></section>`));
    });
  } else {
    const items = [...PAPERS].sort((a, b) => a.year - b.year);
    main.append(h(`<p class="b-progress mono dim small">${done(items)} of ${items.length} read · each lesson is a 4–6 minute read</p>`));
    main.append(h(`<div class="blist">${items.map(blogCard).join('')}</div>`));
  }
}
const cacheBust = (catId) => { try { localStorage.removeItem('devtube:c:blogs:' + catId); } catch {} };
const blogSkeletons = (n) => Array.from({ length: n }, () => '<div class="bcard sk"><div class="b-main"><i></i><i></i><i></i></div></div>').join('');

async function viewRead({ token, params }) {
  const key = params.get('k') || '';
  const it = CLASSIC_MAP[key] || recall(key) || blogSaved.all().find((x) => x.key === key);
  const back = () => (window.history.length > 1 ? window.history.back() : (location.hash = '#/blogs'));
  if (!it) {
    main.append(h(`<div class="empty"><div class="empty-ic">${icon('blog')}</div><h3>This article isn’t loaded any more</h3><p class="dim">Open it again from the Blogs list.</p><a class="btn-ghost" href="#/blogs">Go to Blogs</a></div>`));
    return;
  }
  blogRead.mark(it.key);
  const c = catById[it.cat] || {};
  const art = h(`<article class="reader" style="--c:${c.color || 'var(--accent)'}">
    <div class="r-top"><button class="btn-ghost sm r-back" type="button">${icon('back')} Back</button>
      <span class="mono dim small">${c.icon || ''} ${esc(c.name || 'Blogs')}</span></div>
    <p class="b-src mono"><img src="${esc(favicon(it.url))}" alt="" referrerpolicy="no-referrer" onerror="this.remove()"><span>${esc(it.source)}</span><i>·</i><span>${it.year || timeAgo(it.date)}</span>${it.author ? `<i>·</i><span>${esc(it.author)}</span>` : ''}${it.mins ? `<i>·</i><span>${it.mins} min read</span>` : ''}</p>
    <h1>${esc(it.title)}</h1>
    <div class="r-actions">
      <a class="btn-accent" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.cta || 'Read on site')} ${icon('external')}</a>
      ${it.discuss ? `<a class="btn-ghost" href="${esc(it.discuss)}" target="_blank" rel="noopener noreferrer">💬 ${it.comments || ''} comments</a>` : ''}
      <button class="btn-ghost r-save" type="button">${icon('bookmark')} <span></span></button>
      <button class="btn-ghost r-share" type="button">${icon('share')} Share</button>
    </div>
    ${it.cover ? `<img class="r-cover" src="${esc(it.cover)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
    <div class="r-body"><div class="r-loading"><span class="spinner"></span></div></div>
  </article>`);
  main.append(art);
  art.querySelector('.r-back').addEventListener('click', back);
  const saveBtn = art.querySelector('.r-save');
  const paintSave = () => { const on = blogSaved.has(it.key); saveBtn.classList.toggle('on', on); saveBtn.querySelector('span').textContent = on ? 'Saved' : 'Save'; };
  paintSave();
  saveBtn.addEventListener('click', () => { toast(blogSaved.toggle(it) ? 'Saved for later' : 'Removed from saved'); paintSave(); });
  art.querySelector('.r-share').addEventListener('click', async () => {
    try { if (navigator.share) await navigator.share({ title: it.title, url: it.url }); else { await navigator.clipboard.writeText(it.url); toast('Link copied'); } } catch { /* cancelled */ }
  });

  const body = art.querySelector('.r-body');
  if (it.kind === 'classic' || it.kind === 'paper') {   // DevTube's own lessons (Markdown files in /lessons)
    try {
      const res = await fetch(it.md);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const md = await res.text();
      if (!alive(token)) return;
      body.innerHTML = `<p class="r-lede">${esc(it.summary)}</p>` + renderMd(md)
        + `<p class="r-src">${it.kind === 'paper' ? `Lesson written for DevTube from the original paper: “${esc(it.title)}” — ${esc(it.author)} (${esc(it.source)}, ${it.year}).` : `Lesson written for DevTube from the original post by ${esc(it.source)} (${it.year}).`}</p>`;
    } catch {
      if (alive(token)) body.innerHTML = `<div class="r-note"><p>${esc(it.summary)}</p><p class="dim">Couldn’t load the full lesson — check your connection and try again.</p></div>`;
    }
    return;
  }
  if (it.kind === 'gha') {
    body.innerHTML = `${it.severity ? `<p><span class="sev sev-${esc(it.severity)}">${esc(it.severity)} severity</span></p>` : ''}
      ${it.tags?.length ? `<p><b>Affected:</b> ${it.tags.map((t) => `<code>${esc(t)}</code>`).join(' ')}</p>` : ''}
      ${it.fixed?.length ? `<p><b>Patched in:</b> ${it.fixed.map((t) => `<code>${esc(t)}</code>`).join(' ')} — upgrade to this version or later.</p>` : '<p><b>No patched version listed yet.</b> Check the advisory for workarounds.</p>'}
      ${(it.body || it.summary || '').split(/\n{2,}/).map((p) => `<p>${esc(p.replace(/[#*`]/g, '').trim())}</p>`).join('')}`;
    return;
  }
  if (it.kind === 'hn') {
    body.innerHTML = `<div class="r-note"><p>This story was shared on Hacker News${it.score ? ` and has <b>${it.score} points</b>` : ''}${it.comments ? ` and <b>${it.comments} comments</b>` : ''}.</p>
      <p class="dim">It lives on <b>${esc(it.source)}</b> — open it with “Read on site”${it.discuss ? ', or read what engineers are saying in the comments' : ''}.</p></div>`;
    return;
  }
  try {
    const html = await loadArticle(it);
    if (!alive(token)) return;
    const safe = sanitize(html, it.url);
    body.innerHTML = safe && safe.replace(/<[^>]+>/g, '').trim().length > 80
      ? safe + `<p class="r-end"><a class="btn-ghost" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">Continue on ${esc(it.source)} ${icon('external')}</a></p>`
      : `<div class="r-note"><p>${esc(it.summary || 'The full text is on the original site.')}</p><p class="dim">This blog only shares a preview — tap “Read on site” for the full article.</p></div>`;
  } catch {
    if (!alive(token)) return;
    body.innerHTML = `<div class="r-note"><p>${esc(it.summary || '')}</p><p class="dim">Couldn’t load the full text here — tap “Read on site”.</p></div>`;
  }
}

// ───────────────────────────── views
function viewHome({ token }) {
  const s = settings.get();
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  main.append(h(`<section class="hero">
    <div>
      <p class="mono dim small">${greet}, engineer</p>
      <h1>Learn something <span class="accent">deep</span> today.</h1>
    </div>
    <div class="stats">
      <div><b>${fmtMinutes(stats.today())}</b><span class="mono dim">today</span></div>
      <div><b>${icon('flame')} ${stats.streak()}</b><span class="mono dim">day streak</span></div>
      <div><b>${fmtMinutes(stats.week())}</b><span class="mono dim">this week</span></div>
    </div></section>`));
  if (!hasKey()) main.append(h(noKeyBanner()));
  main.append(h(`<nav class="chips" aria-label="Topics">
    ${s.interests.map((id) => topicById[id]).filter(Boolean).map((t) => `<a class="chip" href="#/topic/${t.id}" style="--c:${t.color}"><span>${t.icon}</span>${t.name}</a>`).join('')}
    <a class="chip ghost" href="#/explore">all topics →</a></nav>`));
  const cw = row('Continue watching', continueWatching());
  if (cw) main.append(cw);
  const reelsTeaser = h(`<a class="reel-teaser" href="#/reels">
      <span class="rt-ic">${icon('reels')}</span>
      <span><b>Dev Reels</b><small class="dim">Quick concepts in under 3 minutes — swipe to learn</small></span>
      <span class="mono accent">open →</span></a>`);
  main.append(reelsTeaser);
  main.append(h(`<a class="reel-teaser blog-teaser" href="#/blogs">
      <span class="rt-ic">${icon('blog')}</span>
      <span><b>Dev Blogs</b><small class="dim">Fresh reads on Java, Spring, system design, AI and security — updated all day</small></span>
      <span class="mono accent">read →</span></a>`));
  // Today's picks: one must-watch per interest and one must-read per shelf — new every day.
  const todayV = h(`<section class="row today"><div class="row-h"><h2>🎯 Today’s must-watch</h2><span class="mono dim small">one top video per topic · new every day</span></div><div class="scroller"></div></section>`);
  main.append(todayV);
  dailyPicks(s.interests.map((id) => topicById[id]).filter(Boolean)).then((picks) => {
    if (!alive(token)) return;
    if (!picks.length) { todayV.remove(); return; }
    const sc = todayV.querySelector('.scroller');
    sc._videos = picks.map((p) => p.video);
    sc.innerHTML = picks.map((p) => `<div class="pick" style="--c:${p.topic.color}"><span class="pick-t mono">${p.topic.icon} ${esc(p.topic.name)}</span>${videoCard(p.video)}</div>`).join('');
  }).catch(() => todayV.remove());
  const readPicks = [...CLASSIC_GROUPS.map((g) => dailyPick(CLASSICS.filter((x) => x.group === g), 'home:' + g)[0]), dailyPick(PAPERS, 'home:papers')[0]].filter(Boolean);
  const todayR = h(`<section class="row today today-read"><div class="row-h"><h2>📚 Today’s must-read</h2><a class="mono small" href="#/blogs?c=classics">all →</a></div>
    <div class="scroller">${readPicks.map((it) => `<div class="pick" style="--c:var(--accent)"><span class="pick-t mono">${it.kind === 'paper' ? '📜 Paper' : esc(it.group)}</span>${blogCard(it)}</div>`).join('')}</div></section>`);
  main.querySelector('.hero').after(todayV, todayR); // daily picks come first on Home
  main.append(h(`<div class="row-h"><h2>🔥 Top picks from your creators</h2><span class="mono dim small">most watched first</span></div>`));
  const grid = h('<div></div>'); main.append(grid);
  mountGrid(grid, homeFeed(), { token, emptyText: 'Pick some interests in Settings to fill your feed.' });
}

async function viewExplore({ token }) {
  const s = settings.get();
  main.append(h(`<header class="page-h"><h1>Explore</h1><p class="dim">Every topic is curated for software engineers — nothing else gets in.</p></header>`));
  const grid = h(`<div class="topic-grid">${TOPICS.map((t) => `
    <a class="topic" href="#/topic/${t.id}" style="--c:${t.color}">
      <span class="t-ic">${t.icon}</span>
      <b>${t.name}</b>
      <span class="mono dim small" data-count="${t.id}">…</span>
      ${s.interests.includes(t.id) ? '<span class="pin mono">following</span>' : ''}
    </a>`).join('')}</div>`);
  main.append(grid);
  main.append(h(`<a class="link-card" href="#/channels">${icon('channels')}<span><b>Curated creators</b><small class="dim">Hide channels or add your own favourites</small></span><span class="mono accent">→</span></a>`));
  try {
    const all = await activeChannels();
    if (!alive(token)) return;
    TOPICS.forEach((t) => {
      const n = all.filter((c) => c.topics.includes(t.id)).length;
      const el = grid.querySelector(`[data-count="${t.id}"]`); if (el) el.textContent = `${n} creators`;
    });
  } catch { grid.querySelectorAll('[data-count]').forEach((el) => { el.textContent = ''; }); }
}

async function viewTopic({ token, args: [id], params }) {
  const t = topicById[id]; if (!t) return (location.hash = '#/explore');
  const mode = params.get('m') === 'shorts' ? 'shorts' : 'videos';
  const order = params.get('o') === 'latest' ? 'latest' : 'top';
  const q = (o) => { const p = new URLSearchParams(); if (mode === 'shorts') p.set('m', 'shorts'); if (o === 'latest') p.set('o', 'latest'); const s = p.toString(); return `#/topic/${id}${s ? '?' + s : ''}`; };
  main.append(h(`<header class="page-h topic-h" style="--c:${t.color}">
    <a class="icon-btn" href="#/explore" aria-label="Back">${icon('back')}</a>
    <div><p class="mono dim small">topic</p><h1>${t.icon} ${t.name}</h1></div></header>`));
  main.append(h(`<div class="tabs">
    <a class="${mode === 'videos' ? 'on' : ''}" href="#/topic/${id}">Videos</a>
    <a class="${mode === 'shorts' ? 'on' : ''}" href="#/topic/${id}?m=shorts">Shorts</a></div>`));
  main.append(h(`<nav class="chips sortchips" aria-label="Sort">
    <a class="chip${order === 'top' ? ' on' : ''}" href="${q('top')}">🔥 Most watched</a>
    <a class="chip${order === 'latest' ? ' on' : ''}" href="${q('latest')}">🆕 Latest</a></nav>`));
  const avatars = h('<div class="avatars"></div>'); main.append(avatars);
  const grid = h('<div></div>'); main.append(grid);
  mountGrid(grid, topicFeed(t, { mode, order }), { token });
  try {
    const chs = await activeChannels({ topics: [id] });
    if (!alive(token)) return;
    avatars.innerHTML = chs.map((c) => `<a href="#/channel/${encodeURIComponent(c.channelId)}" class="av" title="${esc(c.name)}">
      ${c.thumb ? `<img loading="lazy" src="${c.thumb}" alt="">` : `<span>${esc(c.name[0])}</span>`}<small>${esc(c.name)}</small></a>`).join('');
  } catch {}
}

// ── Reels: vertical snap feed, only the visible reel holds a live player
function viewReels({ token }) {
  const wrap = h(`<div class="reels" tabindex="0">
    <div class="reels-top"><span class="mono">dev<span class="accent">/</span>reels</span>
    <button class="icon-btn" data-mute aria-label="Toggle sound">${icon('sound')}</button></div></div>`);
  main.append(wrap);
  if (!hasKey()) wrap.append(h(`<div class="reel-note mono small">no-key mode · add an API key for many more reels</div>`));
  let feed, items = [], loading = false, muted = false, current = null;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting && en.intersectionRatio > 0.6) activate(en.target); });
  }, { root: wrap, threshold: [0.6] });
  teardown.push(() => io.disconnect());

  function reelEl(v) {
    const el = h(`<section class="reel" data-rid="${v.id}">
      <div class="reel-media"><img src="${thumb(v.id, 'hqdefault')}" alt="" class="reel-poster"><div class="reel-player"></div>
      <div class="reel-info">
        <a class="mono small" href="#/channel/${encodeURIComponent(v.channelId)}">@${esc(v.channelTitle || '')}</a>
        <p>${esc(v.title)}</p>
      </div>
      <div class="reel-actions">
        <button data-r="like" class="${liked.has(v.id) ? 'on' : ''}" aria-label="Like">${icon('heart')}<small>Like</small></button>
        <button data-r="save" class="${saved.has(v.id) ? 'on' : ''}" aria-label="Save">${icon('bookmark')}<small>Save</small></button>
        <button data-r="share" aria-label="Share">${icon('share')}<small>Share</small></button>
      </div></div></section>`);
    el._video = v;
    return el;
  }

  async function activate(el) {
    if (current === el) return;
    if (current) unmount(current);
    current = el;
    const v = el._video;
    history.push(v);
    const holder = el.querySelector('.reel-player');
    holder.innerHTML = '<div></div>';
    const p = await createPlayer(holder.firstChild, v.id, { loop: true, controls: 0,
      onReady: (pl) => { try { muted ? pl.mute() : pl.unMute(); pl.playVideo(); } catch {} },
      onState: (st) => { if (st === 1) el.classList.add('playing'); } });
    if (current !== el) { try { p?.destroy(); } catch {} return; }
    el._player = p;
    const idx = items.indexOf(v);
    if (idx > items.length - 4) loadMore();
  }
  function unmount(el) {
    try { el._player?.destroy(); } catch {}
    el._player = null; el.classList.remove('playing');
    el.querySelector('.reel-player').innerHTML = '';
  }

  async function loadMore() {
    if (loading || feed?.exhausted) return;
    loading = true;
    try {
      feed = feed || await reelsFeed(REEL_QUERIES);
      const batch = await feed.next();
      if (!alive(token)) return;
      batch.forEach((v) => { items.push(v); const el = reelEl(v); wrap.append(el); io.observe(el); });
      if (!items.length) wrap.append(h(feed.errors.length ? errorBox(feed.errors[0]) : '<div class="empty"><p class="dim">No reels found yet.</p></div>'));
    } catch (e) { if (!items.length) wrap.append(h(errorBox(e))); }
    finally { loading = false; }
  }

  wrap.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) {
      // tap on media toggles play/pause
      const reel = e.target.closest('.reel');
      if (reel?._player && e.target.closest('.reel-media')) {
        try { reel._player.getPlayerState() === 1 ? reel._player.pauseVideo() : reel._player.playVideo(); } catch {}
      }
      return;
    }
    if (b.hasAttribute('data-mute')) {
      muted = !muted; b.innerHTML = icon(muted ? 'mute' : 'sound');
      try { muted ? current?._player?.mute() : current?._player?.unMute(); } catch {}
      return;
    }
    const v = b.closest('.reel')?._video; if (!v) return;
    if (b.dataset.r === 'like') b.classList.toggle('on', liked.toggle(v));
    if (b.dataset.r === 'save') { const on = saved.toggle(v); b.classList.toggle('on', on); toast(on ? 'Saved' : 'Removed'); }
    if (b.dataset.r === 'share') {
      const url = `https://youtube.com/shorts/${v.id}`;
      try { navigator.share ? await navigator.share({ title: v.title, url }) : (await navigator.clipboard.writeText(url), toast('Link copied')); } catch {}
    }
  });
  const onKey = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'j', 'k'].includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === 'ArrowDown' || e.key === 'j' ? 1 : -1;
    wrap.scrollBy({ top: dir * wrap.clientHeight, behavior: 'smooth' });
  };
  document.addEventListener('keydown', onKey);
  teardown.push(() => { document.removeEventListener('keydown', onKey); if (current) unmount(current); });
  loadMore();
}

function viewPodcasts({ token, params }) {
  const shelfId = params.get('s') || '';
  const shelf = PODCAST_SHELVES.find((x) => x.id === shelfId);
  main.append(h(`<header class="page-h"><h1>${icon('podcast')} Podcasts</h1>
    <p class="dim">Long-form conversations on Java, architecture, DevOps and AI — episodes 20 min+.</p></header>`));
  if (!hasKey()) main.append(h(noKeyBanner()));
  main.append(h(`<nav class="chips">
    <a class="chip ${!shelf ? 'on' : ''}" href="#/podcasts">🎙️ Podcast channels</a>
    ${PODCAST_SHELVES.map((x) => `<a class="chip ${shelf?.id === x.id ? 'on' : ''}" href="#/podcasts?s=${x.id}">${x.name}</a>`).join('')}</nav>`));
  if (shelf && !hasKey()) main.append(h('<p class="mono dim small pad">Shelves use search — best with an API key.</p>'));
  const grid = h('<div></div>'); main.append(grid);
  mountGrid(grid, podcastFeed(shelf), { token, wide: true, emptyText: 'No episodes found.' });
}

async function viewChannels({ token }) {
  main.append(h(`<header class="page-h"><h1>Creators</h1><p class="dim">The whitelist DevTube pulls from. Hide any you don't want; add your own.</p></header>`));
  const form = h(`<form class="add-ch">
    <input name="ref" placeholder="${hasKey() ? '@handle or UC… channel id' : 'UC… channel id (handles need an API key)'}" required>
    <select name="topic">${TOPICS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select>
    <button class="btn-accent">${icon('plus')} Add</button></form>`);
  main.append(form);
  const list = h(`<div class="ch-list">${skeletons(4)}</div>`); main.append(list);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ref = form.ref.value.trim();
    const isId = /^UC[\w-]{22}$/.test(ref);
    if (!isId && !hasKey()) return toast('Without an API key, use the UC… channel id');
    const handle = isId ? undefined : (ref.startsWith('@') ? ref : '@' + ref);
    const key = 'custom-' + (isId ? ref : handle.slice(1)).toLowerCase();
    try {
      const res = await provider().resolveChannels([{ key, id: isId ? ref : undefined, handle }]);
      if (!res.has(key)) return toast('Channel not found');
      follows.addCustom({ key, id: res.get(key).channelId, handle, name: res.get(key).title || ref, topics: [form.topic.value] });
      invalidateChannels(); toast('Added ' + (res.get(key).title || ref)); render();
      form.reset();
    } catch (err) { toast(err.message); }
  });
  async function render() {
    try {
      const all = await channels();
      if (!alive(token)) return;
      const hidden = new Set(follows.hidden());
      list.innerHTML = all.map((c) => `
        <div class="ch ${hidden.has(c.key) ? 'off' : ''}">
          <a href="#/channel/${encodeURIComponent(c.channelId)}" class="ch-main">
            ${c.thumb ? `<img loading="lazy" src="${c.thumb}" alt="">` : `<span class="ph">${esc(c.name[0])}</span>`}
            <span><b>${esc(c.name)}</b><small class="mono dim">${(c.kind === 'podcast' ? ['podcast'] : []).concat(c.topics.map((t) => topicById[t]?.name.split(' ')[0])).join(' · ')}</small></span></a>
          <button class="icon-btn" data-hide="${c.key}" aria-label="${hidden.has(c.key) ? 'Show' : 'Hide'}">${icon(hidden.has(c.key) ? 'eyeoff' : 'eye')}</button>
          ${c.custom ? `<button class="icon-btn" data-rm="${c.key}" aria-label="Remove">${icon('x')}</button>` : ''}
        </div>`).join('') || '<div class="empty"><p class="dim">No channels could be resolved. Check your connection or API key.</p></div>';
    } catch (e) { list.innerHTML = errorBox(e); }
  }
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.hide) { follows.toggleHidden(b.dataset.hide); render(); }
    if (b.dataset.rm) { follows.removeCustom(b.dataset.rm); invalidateChannels(); render(); }
  });
  render();
}

async function viewChannel({ token, args: [channelId], params }) {
  const mode = params.get('m') === 'shorts' ? 'shorts' : 'videos';
  let ch = null;
  try { ch = (await channels()).find((c) => c.channelId === channelId); } catch {}
  if (!alive(token)) return;
  const fromHistory = history.all().find((v) => v.channelId === channelId);
  ch = ch || { key: channelId, channelId, uploads: 'UU' + channelId.slice(2), name: fromHistory?.channelTitle || 'Channel', topics: [] };
  main.append(h(`<header class="page-h ch-h">
    <a class="icon-btn" href="javascript:history.back()" aria-label="Back">${icon('back')}</a>
    ${ch.thumb ? `<img src="${ch.thumb}" alt="">` : `<span class="ph big">${esc(ch.name[0])}</span>`}
    <div><h1>${esc(ch.name)}</h1><p class="mono dim small">${ch.topics.map((t) => topicById[t]?.name).filter(Boolean).join(' · ') || 'creator'}</p></div>
    <a class="btn-ghost" target="_blank" rel="noopener" href="https://www.youtube.com/channel/${channelId}">${icon('external')}</a></header>`));
  main.append(h(`<div class="tabs">
    <a class="${mode === 'videos' ? 'on' : ''}" href="#/channel/${encodeURIComponent(channelId)}">Videos</a>
    <a class="${mode === 'shorts' ? 'on' : ''}" href="#/channel/${encodeURIComponent(channelId)}?m=shorts">Shorts</a></div>`));
  const grid = h('<div></div>'); main.append(grid);
  mountGrid(grid, Promise.resolve(new Feed([channelSource(ch)], { mode, strict: false })), { token });
}

// Search: instant results as you type (on-device index), then live YouTube results
// appended forever as you scroll. Live search waits until typing pauses (saves quota).
function viewSearch({ token, params }) {
  let q = (params.get('q') || '').trim();
  const t = ['videos', 'blogs'].includes(params.get('t')) ? params.get('t') : '';   // '' = All
  const d = t === 'blogs' ? '' : (params.get('d') || '');
  main.append(h(`<form class="search-big" role="search">
    ${icon('search')}<input name="q" value="${esc(q)}" placeholder="Search videos & blogs: Kafka, LLD, Kubernetes…" autocomplete="off" enterkeyhint="search" spellcheck="false">
    <button type="button" class="icon-btn sb-clear" aria-label="Clear" ${q ? '' : 'hidden'}>${icon('x')}</button></form>`));
  const form = main.querySelector('.search-big');
  const input = form.q, clearBtn = form.querySelector('.sb-clear');
  const tabsEl = h('<div class="tabs"></div>');
  const durEl = h('<nav class="chips dur-chips"></nav>');
  const blogPrev = h('<section class="s-blogs"></section>');
  const quickEl = h('<div class="quick"></div>');
  const infoEl = h('<p class="mono dim small pad search-info"></p>');
  const results = h('<div></div>');
  const ideasEl = h('<section class="pad"></section>');
  main.append(tabsEl, durEl, quickEl, infoEl, blogPrev, results, ideasEl);

  let resTeardown = [], commit = null, commitTimer = null, pushTimer = null, typeTimer = null, gen = 0;
  teardown.push(() => { resTeardown.forEach((fn) => { try { fn(); } catch {} }); clearTimeout(commitTimer); clearTimeout(pushTimer); clearTimeout(typeTimer); });

  const ideas = ['Spring Boot 3 microservices', 'Kafka exactly-once', 'design rate limiter', 'LLD parking lot', 'Kubernetes operators', 'virtual threads Java 21', 'RAG with Spring AI', 'consistent hashing'];
  function showIdeas() {
    const recent = searches.recent();
    ideasEl.innerHTML = `${recent.length ? `<div class="row-h"><h2>Recent</h2><button class="mono small link" data-clear>clear</button></div>
      <div class="chips wrap">${recent.map((r) => `<button class="chip" data-q="${esc(r)}">${icon('clock')} ${esc(r)}</button>`).join('')}</div>` : ''}
      <div class="row-h"><h2>Try</h2></div>
      <div class="chips wrap">${ideas.map((r) => `<button class="chip" data-q="${esc(r)}">${esc(r)}</button>`).join('')}</div>`;
  }
  ideasEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-clear]')) { searches.clear(); showIdeas(); return; }
    const c = e.target.closest('[data-q]'); if (c) { input.value = c.dataset.q; run(true); }
  });

  function render(live) {
    const my = ++gen;
    resTeardown.forEach((fn) => { try { fn(); } catch {} }); resTeardown = [];
    clearTimeout(commitTimer);
    const base = `#/search?q=${encodeURIComponent(q)}`;
    const qp = {}; if (q) { qp.q = q; if (t) qp.t = t; if (d) qp.d = d; }
    const qs = new URLSearchParams(qp).toString();
    window.history.replaceState(null, '', q ? '#/search?' + qs : '#/search');
    lastKey = '/search?' + qs; // keep router from re-mounting
    clearBtn.hidden = !q;
    blogPrev.innerHTML = '';
    if (!q) { tabsEl.innerHTML = ''; durEl.innerHTML = ''; quickEl.innerHTML = ''; infoEl.textContent = ''; results.innerHTML = ''; showIdeas(); return; }
    ideasEl.innerHTML = '';
    tabsEl.innerHTML = [['', 'All'], ['videos', 'Videos'], ['blogs', 'Blogs']]
      .map(([k, n]) => `<a class="${t === k ? 'on' : ''}" href="${base}${k ? '&t=' + k : ''}">${n}</a>`).join('');
    const tq = t ? '&t=' + t : '';
    durEl.innerHTML = t === 'blogs' ? '' : [['', 'Any length'], ['medium', '4–20 min'], ['long', 'Deep dives 20m+'], ['short', 'Shorts']]
      .map(([k, n]) => `<a class="chip${d === k ? ' on' : ''}" href="${base}${tq}${k ? '&d=' + k : ''}">${n}</a>`).join('');
    if (t === 'blogs') return renderBlogs(my, live);
    // live search starts when typing pauses (or right away on Enter / chip tap)
    commit = new Promise((res) => { commitTimer = setTimeout(res, live ? 0 : 900); render.go = res; });
    const feed = new CombinedSearchFeed(q, d, commit);
    if (t === '' && !d) renderBlogPreview(my);
    results.innerHTML = "";
    const before = teardown.length;
    mountGrid(results, Promise.resolve(feed), { token, emptyText: 'No developer videos matched. Try different keywords.' });
    resTeardown = teardown.splice(before);
    // quick chips: matching creators & topics
    quickMatches(q).then(({ creators, topics }) => {
      if (my !== gen) return;
      quickEl.innerHTML = (topics.length || creators.length) ? `<div class="chips scroll">${
        topics.map((t) => `<a class="chip" href="#/topic/${t.id}" style="--c:${t.color}">${t.icon} ${esc(t.name)}</a>`).join('')}${
        creators.map((c) => `<a class="chip" href="#/channel/${encodeURIComponent(c.channelId)}">${c.thumb ? `<img src="${c.thumb}" alt="">` : '👤'} ${esc(c.name)}</a>`).join('')}</div>` : '';
    });
    // status line once local results are counted
    const t0 = performance.now();
    const tick = setInterval(() => {
      if (my !== gen) return clearInterval(tick);
      if (feed.local !== null) {
        clearInterval(tick);
        const ms = Math.max(1, Math.round(performance.now() - t0));
        infoEl.textContent = `${feed.localCount} instant video results · ${ms} ms${hasKey() ? '' : ' · live results via no-key mode'} · keep scrolling for more from YouTube`;
      }
    }, 30);
    resTeardown.push(() => clearInterval(tick));
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { if (q.length >= 2) searches.push(q); }, live ? 0 : 2000);
  }
  // ── Blogs tab: one infinite article list (curated + saved first, then Hacker News + DEV)
  function renderBlogs(my, live) {
    const feed = new BlogSearchFeed(q);
    const list = h('<div class="blist"></div>');
    results.innerHTML = ''; results.append(list);
    const sentinel = h('<div class="sentinel"><span class="spinner"></span></div>');
    results.append(sentinel);
    let shown = 0;
    const start = new Promise((res) => { commitTimer = setTimeout(res, live ? 0 : 500); render.go = res; });
    const load = async () => {
      if (my !== gen) return false;
      if (feed.local !== null && feed.pos >= feed.local.length) await start;   // live calls wait for typing to pause
      const items = await feed.next();
      if (my !== gen) return false;
      list.insertAdjacentHTML('beforeend', items.map(blogCard).join(''));
      shown += items.length;
      infoEl.textContent = `${feed.localCount} curated & saved matches · then Hacker News + DEV articles as you scroll`;
      if (feed.exhausted || (!items.length && feed.local !== null && feed.pos >= feed.local.length && feed.sources.every((x) => x.done))) {
        sentinel.innerHTML = shown ? '<span class="mono dim small">// end of results</span>'
          : `<div class="empty"><p class="dim">${feed.errors ? 'Couldn’t reach the blog sources. Check your connection.' : 'No articles matched. Try different keywords.'}</p></div>`;
        return false;
      }
      return true;
    };
    resTeardown.push(infinite(sentinel, load));
    pushTimer = setTimeout(() => { if (q.length >= 2) searches.push(q); }, live ? 0 : 2000);
  }

  // ── All tab: top articles strip above the video results
  async function renderBlogPreview(my) {
    const feed = new BlogSearchFeed(q);
    let items = await feed.next();
    if (items.length < 4) { await commit; if (my !== gen) return; items = items.concat(await feed.next().catch(() => [])); }
    if (my !== gen || !items.length) return;
    blogPrev.innerHTML = `<div class="row-h"><h2>${icon('blog')} Articles</h2><a class="mono small" href="#/search?q=${encodeURIComponent(q)}&t=blogs">all articles →</a></div>
      <div class="blist">${items.slice(0, 4).map(blogCard).join('')}</div>
      <div class="row-h s-vh"><h2>${icon('play')} Videos</h2></div>`;
  }

  function run(live) { q = input.value.trim(); render(live); }

  input.addEventListener('input', () => { clearTimeout(typeTimer); typeTimer = setTimeout(() => run(false), 90); });
  form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(typeTimer); input.blur(); if (input.value.trim() === q && render.go) render.go(); else run(true); });
  clearBtn.addEventListener('click', () => { input.value = ''; run(false); input.focus(); });

  warmIndex();
  render(!!q);
  if (!q) setTimeout(() => input.focus(), 50);
}

function viewLibrary() {
  main.append(h(`<header class="page-h"><h1>Library</h1></header>`));
  main.append(h(`<section class="stat-cards">
    <div><span class="mono dim small">today</span><b>${fmtMinutes(stats.today())}</b></div>
    <div><span class="mono dim small">streak</span><b>${icon('flame')} ${stats.streak()}d</b></div>
    <div><span class="mono dim small">7 days</span><b>${fmtMinutes(stats.week())}</b></div>
    <div><span class="mono dim small">notes</span><b>${Object.values(notes.all()).reduce((n, e) => n + e.items.length, 0)}</b></div></section>`));
  const sections = [
    ['Continue watching', continueWatching()],
    ['Watch later', saved.all()],
    ['Liked', liked.all()],
  ];
  let any = false;
  sections.forEach(([t, list]) => { const r = row(t, list); if (r) { main.append(r); any = true; } });
  const allNotes = Object.values(notes.all());
  if (allNotes.length) {
    any = true;
    const box = h(`<section class="row"><div class="row-h"><h2>${icon('note')} Notes</h2></div><div class="notes-all"></div></section>`);
    const wrap = box.querySelector('.notes-all');
    wrap.innerHTML = allNotes.sort((a, b) => b.items.at(-1).at - a.items.at(-1).at).map((e) => `
      <div class="note-card"><div class="nc-h" data-vid="${e.video.id}">
        <img src="${thumb(e.video.id)}" alt=""><b>${esc(e.video.title)}</b></div>
        <ul>${e.items.map((n) => `<li><span class="ts mono">${fmtTime(n.t)}</span>${esc(n.text)}</li>`).join('')}</ul></div>`).join('');
    wrap._videos = allNotes.map((e) => e.video);
    wrap.classList.add('scroller-less');
    box.addEventListener('click', (ev) => {
      const c = ev.target.closest('[data-vid]'); if (!c) return;
      const v = wrap._videos.find((x) => x.id === c.dataset.vid); if (v) openPlayer(v, []);
    });
    main.append(box);
  }
  const hist = history.all().slice(0, 60);
  if (hist.length) {
    any = true;
    const r = h(`<section class="row"><div class="row-h"><h2>History</h2><button class="mono small link" data-clear>clear</button></div><div class="grid"></div></section>`);
    const g = r.querySelector('.grid'); g._videos = hist;
    g.innerHTML = hist.map((v) => videoCard(v)).join('');
    r.querySelector('[data-clear]').addEventListener('click', () => { if (confirm('Clear watch history and resume points?')) { history.clear(); lastKey = ''; route(); } });
    main.append(r);
  }
  if (!any) main.append(h(`<div class="empty"><div class="empty-ic">${icon('library')}</div><h3>Your library is empty</h3><p class="dim">Saved videos, notes and history show up here.</p><a class="btn-accent" href="#/home">Start learning</a></div>`));
}

function viewSettings() {
  const s = settings.get();
  main.append(h(`<header class="page-h"><h1>Settings</h1></header>`));
  const el = h(`<div class="settings">
    <section class="set">
      <h2>Content source</h2>
      <p class="dim small">Current: <b class="mono">${esc(provider().name)}</b></p>
      <label class="field"><span>YouTube Data API key <em class="dim">(free · stored only on this device)</em></span>
        <div class="key-row"><input name="apiKey" type="password" value="${esc(s.apiKey)}" placeholder="AIza…" autocomplete="off" spellcheck="false">
        <button class="btn-ghost" data-act="toggle-key" type="button">${icon('eye')}</button>
        <button class="btn-accent" data-act="save-key" type="button">Save & test</button></div></label>
      <details class="howto"><summary class="mono small">How to get a free key (2 minutes)</summary>
        <ol class="small">
          <li>Open <a href="https://console.cloud.google.com/apis/library/youtube.googleapis.com" target="_blank" rel="noopener">Google Cloud Console → YouTube Data API v3</a> and click <b>Enable</b> (create a project if asked).</li>
          <li>Go to <b>APIs & Services → Credentials → Create credentials → API key</b>.</li>
          <li>Recommended: restrict it to <b>Websites</b> = your GitHub Pages URL (e.g. <span class="mono">https://nitesh123-nits.github.io/*</span>) and to the YouTube Data API.</li>
          <li>Paste it above. The free quota (10,000 units/day) covers normal daily use; DevTube caches responses to stretch it.</li>
        </ol></details>
      <label class="field"><span>Custom Piped API server <em class="dim">(no-key mode, optional)</em></span>
        <input name="piped" value="${esc(s.pipedInstance)}" placeholder="https://pipedapi.example.com"></label>
    </section>
    <section class="set">
      <h2>Theme colour</h2><p class="dim small">Changes the accent colour (buttons, links, highlights, logo). Light and dark mode stay as they are.</p>
      <div class="accents" role="radiogroup" aria-label="Theme colour">
        ${ACCENTS.map(([name, hex]) => `<button type="button" class="sw" role="radio" data-accent="${hex}" title="${name}" aria-label="${name}" style="--sw:${hex}"></button>`).join('')}
        <label class="custom" title="Pick any colour" aria-label="Pick any colour"><input type="color" name="accentCustom" value="${getAccent()}"></label>
      </div>
      <div class="accent-preview"><button type="button" class="btn-accent">Preview button</button><span class="chip on">Selected chip</span><span class="mono accent">link →</span>
        <button type="button" class="btn-ghost sm" data-act="reset-accent">Reset to default</button></div>
    </section>
    <section class="set">
      <h2>Your field</h2><p class="dim small">Home feed and reels only show these topics.</p>
      <div class="chips wrap">${TOPICS.map((t) => `<button type="button" class="chip ${s.interests.includes(t.id) ? 'on' : ''}" data-int="${t.id}" style="--c:${t.color}">${t.icon} ${t.name}</button>`).join('')}</div>
    </section>
    <section class="set">
      <h2>Filters</h2>
      <label class="toggle"><input type="checkbox" name="strict" ${s.strict ? 'checked' : ''}><span></span><div><b>Strict developer-only mode</b><small class="dim">Anything not from a curated creator must look like software content.</small></div></label>
      <label class="toggle"><input type="checkbox" name="discovery" ${s.discovery ? 'checked' : ''}><span></span><div><b>Discover beyond curated creators</b><small class="dim">Topic pages and reels also search YouTube (uses more API quota).</small></div></label>
    </section>
    <section class="set">
      <h2>Data</h2>
      <div class="btn-row">
        <button class="btn-ghost" data-act="export" type="button">Export backup</button>
        <label class="btn-ghost">Import backup<input type="file" accept="application/json" hidden data-act="import"></label>
        <button class="btn-ghost" data-act="cache" type="button">Clear content cache</button>
      </div>
      <p class="dim small">Notes, history, saved videos and settings live in this browser only. Export to move them to another device.</p>
    </section>
    <p class="mono dim small center">DevTube · developer content only · v1.0</p></div>`);
  main.append(el);

  // Theme colour: presets, any custom colour, and reset.
  const paintAccent = () => {
    const cur = getAccent().toUpperCase();
    const preset = ACCENTS.some(([, hex]) => hex === cur);
    el.querySelectorAll('[data-accent]').forEach((x) => { const on = x.dataset.accent === cur; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
    el.querySelector('.accents .custom').classList.toggle('on', !preset);
    el.querySelector('[name="accentCustom"]').value = cur.toLowerCase();
  };
  paintAccent();
  el.querySelector('.accents').addEventListener('click', (e) => {
    const sw = e.target.closest('[data-accent]'); if (!sw) return;
    if (sw.dataset.accent === DEFAULT_ACCENT) resetAccent(); else applyAccent(sw.dataset.accent);
    paintAccent();
  });
  el.querySelector('[name="accentCustom"]').addEventListener('input', (e) => { applyAccent(e.target.value.toUpperCase()); paintAccent(); });

  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="reset-accent"]')) { resetAccent(); paintAccent(); toast('Theme colour reset'); return; }
    const b = e.target.closest('[data-act], [data-int]'); if (!b) return;
    if (b.dataset.int) {
      const cur = new Set(settings.get().interests);
      cur.has(b.dataset.int) ? cur.delete(b.dataset.int) : cur.add(b.dataset.int);
      if (!cur.size) return toast('Keep at least one topic');
      settings.set({ interests: TOPICS.map((t) => t.id).filter((id) => cur.has(id)) });
      b.classList.toggle('on');
    }
    if (b.dataset.act === 'toggle-key') { const i = el.querySelector('[name=apiKey]'); i.type = i.type === 'password' ? 'text' : 'password'; }
    if (b.dataset.act === 'save-key') {
      const key = el.querySelector('[name=apiKey]').value.trim();
      settings.set({ apiKey: key }); invalidateChannels();
      if (!key) { toast('Key removed — using no-key mode'); return refresh(); }
      b.disabled = true; b.textContent = 'Testing…';
      try {
        const res = await provider().resolveChannels([{ key: 't', id: 'UCZgt6AzoyjslHTC9dz0UoTw' }]);
        toast(res.size ? 'Key works ✓' : 'Key saved, but test returned nothing');
      } catch (err) { toast('Key error: ' + err.message); }
      refresh();
    }
    if (b.dataset.act === 'export') {
      const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
      a.download = `devtube-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (b.dataset.act === 'cache') { cache.purge(); invalidateChannels(); toast('Cache cleared'); }
  });
  el.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.name === 'strict' || t.name === 'discovery') settings.set({ [t.name]: t.checked });
    if (t.name === 'piped') { settings.set({ pipedInstance: t.value.trim() }); invalidateChannels(); toast('Saved'); }
    if (t.dataset.act === 'import' && t.files[0]) {
      try { importData(JSON.parse(await t.files[0].text())); invalidateChannels(); toast('Backup restored'); refresh(); }
      catch (err) { toast(err.message); }
    }
  });
  function refresh() { lastKey = ''; route(); }
}

// ───────────────────────────── onboarding
function onboarding() {
  if (settings.get().onboarded) return;
  const picked = new Set(settings.get().interests);
  const el = h(`<div class="modal" role="dialog" aria-label="Welcome">
    <div class="modal-card">
      <div class="logo big"><span class="lg-mark">&lt;/&gt;</span> DevTube</div>
      <p class="dim">A distraction-free tube for software engineers. Only Java, backend, system design, DevOps, cloud, AI and podcasts — nothing else.</p>
      <h3 class="mono small">pick your field</h3>
      <div class="chips wrap">${TOPICS.map((t) => `<button class="chip ${picked.has(t.id) ? 'on' : ''}" data-int="${t.id}" style="--c:${t.color}">${t.icon} ${t.name}</button>`).join('')}</div>
      <button class="btn-accent block" data-go>Start learning →</button>
      <p class="dim small center">Tip: add a free YouTube API key in Settings for unlimited feeds.</p>
    </div></div>`);
  document.body.append(el);
  el.addEventListener('click', (e) => {
    const c = e.target.closest('[data-int]');
    if (c) { picked.has(c.dataset.int) ? picked.delete(c.dataset.int) : picked.add(c.dataset.int); c.classList.toggle('on'); }
    if (e.target.closest('[data-go]')) {
      if (!picked.size) return toast('Pick at least one topic');
      settings.set({ onboarded: true, interests: TOPICS.map((t) => t.id).filter((id) => picked.has(id)) });
      el.remove(); lastKey = ''; route();
    }
  });
}

// ───────────────────────────── boot
// Top bar: typing jumps straight into the instant search page (focus carried over).
const topSearch = document.getElementById('top-search');
topSearch?.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = e.target.q.value.trim();
  if (q) location.hash = `#/search?q=${encodeURIComponent(q)}`;
  e.target.q.value = '';
});
topSearch?.q?.addEventListener('input', (e) => {
  const v = e.target.value;
  if (!v.trim()) return;
  e.target.value = '';
  location.hash = `#/search?q=${encodeURIComponent(v)}`;
  setTimeout(() => { const inp = document.querySelector('.search-big input'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }, 30);
});
warmIndex();
window.addEventListener('hashchange', route);
onChange((what) => { if (what === 'import') invalidateChannels(); });

if (location.hash.includes('v=')) window.history.replaceState(null, '', location.hash.replace(/[?&]v=[^&]+/, ''));
route();
onboarding();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  // when a new version takes over, reload once so HTML, CSS and JS always match
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded || !navigator.serviceWorker.controller) return;
    reloaded = true; location.reload();
  });
}

// light / dark theme toggle (persisted)
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#F7F5F0' : '#0A0B0D');
  const b = document.getElementById('theme-btn');
  if (b) b.setAttribute('aria-label', t === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
}
applyTheme(document.documentElement.dataset.theme || 'dark');
document.getElementById('theme-btn')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  try { localStorage.setItem('devtube:theme', next); } catch {}
  applyTheme(next);
  toast(next === 'light' ? 'Light mode' : 'Dark mode');
});

// install prompt
let deferred;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); deferred = e;
  const btn = document.getElementById('install-btn');
  if (btn) { btn.hidden = false; btn.onclick = async () => { btn.hidden = true; deferred.prompt(); deferred = null; }; }
});
