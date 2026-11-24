// DevTube service worker: offline app shell + cached thumbnails & fonts.
importScripts('./js/engage-sw.js');   // daily-reminder notifications
const VERSION = 'devtube-v1.20.1';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './js/app.js', './js/api.js', './js/feed.js', './js/player.js', './js/store.js', './js/ui.js', './js/catalog.js', './js/memes.js', './js/facts.js', './js/meme-sources.js', './js/blogs.js', './js/classics.js', './js/md.js', './js/accent.js', './js/engage.js', './js/engage-sw.js', './inspire.js',
  './icons/icon-192.png', './icons/icon-512.png',
];
const RUNTIME = 'devtube-runtime';
const MAX_RUNTIME = 400;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k.startsWith('devtube-') && k !== VERSION && k !== RUNTIME).map((k) => caches.delete(k)),
  )).then(() => self.clients.claim()));
});

async function trim() {
  const c = await caches.open(RUNTIME); const keys = await c.keys();
  for (let i = 0; i < keys.length - MAX_RUNTIME; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // App shell: network-first for navigations (fresh deploys), cache fallback offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => {
      caches.open(VERSION).then((c) => c.put('./index.html', res.clone()));
      return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Same-origin files: network-first so code is never stale; cache only as offline fallback.
  if (url.origin === location.origin) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res.ok) c.put(req, res.clone());
        return res;
      } catch {
        return (await c.match(req)) || Response.error();
      }
    }));
    return;
  }
  // Thumbnails, avatars and fonts: cache-first.
  if (/(^|\.)ytimg\.com$|ggpht\.com$|googleusercontent\.com$|fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.open(RUNTIME).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); trim(); }
        return res;
      } catch { return hit || Response.error(); }
    }));
  }
  // Everything else (YouTube API, embeds) goes straight to network.
});
