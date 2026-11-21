# DevTube

🔗 **Live app:** [https://nitesh123-nits.github.io/Devtube/](https://nitesh123-nits.github.io/Devtube/) · installable as a PWA (open it on your phone → *Add to Home screen*)

A YouTube-style PWA for software engineers that shows developer content only: Java, Spring Boot, system design (HLD), LLD, distributed systems, microservices, Kafka, databases, DevOps, cloud, AI/ML, Python, DSA, plus video podcasts.

## Features
- **Home**: an infinite feed from about 65 curated creators, filtered to the fields you pick. Also shows learning stats (minutes today, streak, last 7 days) and a Continue watching row.
- **Explore**: 12 topic pages, each with Videos and Shorts tabs and infinite scroll.
- **Reels**: a vertical swipe feed of dev Shorts. Only the reel on screen has a live player. Keyboard: ↑ ↓ / j k.
- **Podcasts**: latest episodes from podcast channels, plus shelves (Java/Spring, Architecture, DevOps, AI, Career). Only episodes of 20 minutes or more are shown.
- **Search (instant + infinite)**:
  - Results appear **as you type**, in milliseconds, from an on-device index: about 3,000 snapshot uploads, plus every video seen this session, plus your Library.
  - Dev shorthands work (k8s, hld, lld, sb, dsa, rag, vt…), and one-typo matches are found ("kuberntes").
  - Matching topics and creators show as quick chips.
  - Keep scrolling and live YouTube results are appended forever, de-duplicated, with strict developer-only filtering and All / 4–20 min / 20 min+ / Shorts tabs.
  - Live search only fires once typing pauses or on Enter, so typing never burns API quota.
  - No-key mode asks all Piped servers at once and uses the first answer, instead of trying them one by one.
- **Player**: picks up where you stopped, speed control from 1× to 2×, timestamped notes (tap one to jump to that moment), Watch later, Like, Share, Up next with autoplay.
- **Library**: Continue watching, Watch later, Liked, all notes, history.
- **Creators**: hide any curated channel, or add your own by @handle or UC… id.
- **PWA**: installable and works offline (app shell, thumbnails and fonts are cached). You can export and import your data as a backup.

## How content is fetched
Videos are loaded through a provider interface (Strategy pattern, see `js/api.js`):

| Mode | Source | Notes |
|---|---|---|
| **API key (recommended)** | YouTube Data API v3 | Free quota of 10,000 units/day. Feeds read channel *uploads playlists*, which cost 1 unit per page. Search costs 100 units. Responses are cached in localStorage (channels for 7 days, feeds for 3 h, searches for 12 h). |
| No key | Piped (open-source YouTube API) | Works with zero setup, but public servers are often slow or down. Handles only work in API mode. |

Playback always goes through the official `youtube-nocookie.com` embed.

**Strict mode** lets curated channels through as they are. Any other result must match developer keywords, must not match the blocklist (gaming, pranks, music…), and must be in YouTube category Education, Science & Tech or People & Blogs. You can change all of this in `js/catalog.js`.

## Daily snapshot (instant loading)
`.github/workflows/snapshot.yml` runs every day (and on demand from the Actions tab). It runs `scripts/build-snapshot.mjs`, which writes `data/snapshot.json`: every creator's channel ID plus their latest 50 uploads. The app shows this snapshot first, so screens appear instantly with zero API calls. Your device's key is then only used when you scroll deep, search, or open discovery topics. This costs about 170 quota units a day.

Setup: create a key restricted to **YouTube Data API v3** only, with **no** website restriction (Actions servers send no referrer). Add it under repo **Settings → Secrets and variables → Actions → New repository secret**, named `YT_API_KEY`.

## Get a free API key
1. Go to Google Cloud Console, open **YouTube Data API v3** and click **Enable**.
2. Go to **Credentials → Create credentials → API key**.
3. Restrict the key to **Websites**, set to `https://nitesh123-nits.github.io/*`, and to the YouTube Data API only.
4. In the app, open **Settings**, paste the key and tap **Save & test**.

## Deploy (GitHub Pages)
```bash
git init && git add . && git commit -m "DevTube PWA"
git branch -M main
git remote add origin https://github.com/Nitesh123-Nits/Devtube.git
git push -u origin main
```
Then go to **Settings → Pages → Deploy from branch → main / root**. All paths are relative, so it works from any sub-path.

For local development, run `python3 -m http.server` and open `http://localhost:8000`. The service worker registers only over HTTPS.

## Project layout
```
index.html            app shell
css/styles.css        design system (dark, amber accent)
js/catalog.js         topics, curated channels, podcast shelves, filters  ← curate here
js/api.js             YouTubeProvider, PipedProvider, dev-content filter
js/feed.js            Feed engine: multi-source round-robin, dedupe, paging
js/search.js          instant on-device search index + combined infinite search feed
js/player.js          IFrame API player sheet: resume, speed, notes
js/store.js           localStorage store: settings, library, notes, stats, TTL cache
js/ui.js              DOM helpers, cards, infinite scroll
js/app.js             hash router + views
sw.js                 service worker
```

When you deploy changes, bump `VERSION` in `sw.js` so installed apps fetch the new files.
