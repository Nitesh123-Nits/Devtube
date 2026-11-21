// YouTube IFrame API wrapper + full-screen player sheet with resume,
// speed control, timestamped notes, save/like, and "up next".
import { saved, liked, history, progress, notes, stats, settings } from './store.js';
import { thumb } from './api.js';
import { h, esc, fmtTime, toast, icon, timeAgo } from './ui.js';

let apiReady;
export function loadYT() {
  if (apiReady) return apiReady;
  apiReady = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return apiReady;
}

export function createPlayer(el, videoId, { start = 0, autoplay = 1, loop = false, controls = 1, onState, onReady } = {}) {
  return loadYT().then((YT) => {
    if (!YT) {   // API blocked → plain iframe fallback still plays
      el.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=${autoplay}&start=${start}&playsinline=1&rel=0${loop ? `&loop=1&playlist=${videoId}` : ''}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      return null;
    }
    return new YT.Player(el, {
      host: 'https://www.youtube-nocookie.com',
      videoId,
      playerVars: {
        autoplay, start, playsinline: 1, rel: 0, modestbranding: 1, controls,
        iv_load_policy: 3, ...(loop ? { loop: 1, playlist: videoId } : {}),
      },
      events: {
        onReady: (e) => onReady?.(e.target),
        onStateChange: (e) => onState?.(e.data, e.target),
      },
    });
  });
}

// ── Player sheet
let active = null; // { player, timer, video }

export function closePlayer({ fromPop = false, nav = false } = {}) {
  if (!active) return;
  clearInterval(active.timer);
  saveProgress();
  try { active.player?.destroy?.(); } catch {}
  document.getElementById('player-sheet')?.remove();
  document.body.classList.remove('sheet-open');
  const pushed = active.pushed;
  active = null;
  if (fromPop || nav) return;
  if (pushed) window.history.back(); else if (location.hash.includes('v=')) history_back();
}
function history_back() {
  const url = location.hash.replace(/[?&]v=[^&]+/, '').replace(/\?$/, '');
  window.history.replaceState(null, '', url || '#/home');
}

function saveProgress() {
  const p = active?.player;
  if (!p?.getCurrentTime) return;
  try {
    const t = p.getCurrentTime(), d = p.getDuration();
    if (d > 0) progress.set(active.video.id, t > d - 15 ? d : t, d);
  } catch {}
}

export function openPlayer(video, upNext = []) {
  let pushed = false;
  if (active) { pushed = active.pushed; closePlayer({ nav: true }); }
  history.push(video);
  if (location.hash.includes('v=')) {
    window.history.replaceState(null, '', location.hash.replace(/v=[^&]+/, 'v=' + video.id));
  } else {
    pushed = true;
    const sep = location.hash.includes('?') ? '&' : '?';
    window.history.pushState(null, '', (location.hash || '#/home') + sep + 'v=' + video.id);
  }
  const prev = progress.get(video.id);
  const start = prev && prev.d && prev.t < prev.d - 20 && prev.t > 10 ? prev.t : 0;

  const sheet = h(`
    <div id="player-sheet" class="sheet" role="dialog" aria-label="Video player">
      <div class="sheet-bar">
        <button class="icon-btn" data-close aria-label="Close">${icon('down')}</button>
        <span class="mono dim">now playing</span>
        <a class="icon-btn" href="https://www.youtube.com/watch?v=${video.id}" target="_blank" rel="noopener" aria-label="Open on YouTube">${icon('external')}</a>
      </div>
      <div class="sheet-body">
        <div class="stage"><div class="frame"><div id="yt-main"></div></div></div>
        <div class="sheet-cols">
          <section class="meta">
            <h1 class="v-title">${esc(video.title)}</h1>
            <div class="v-sub mono">
              <a href="#/channel/${encodeURIComponent(video.channelId)}" data-close-nav>${esc(video.channelTitle || '')}</a>
              ${video.publishedAt ? `<span>· ${timeAgo(video.publishedAt)}</span>` : ''}
              ${video.duration ? `<span>· ${fmtTime(video.duration)}</span>` : ''}
            </div>
            ${start ? `<div class="resume-note mono">↺ resumed at ${fmtTime(start)}</div>` : ''}
            <div class="actions">
              <button class="chip-btn ${saved.has(video.id) ? 'on' : ''}" data-act="save">${icon('bookmark')}<span>Watch later</span></button>
              <button class="chip-btn ${liked.has(video.id) ? 'on' : ''}" data-act="like">${icon('heart')}<span>Like</span></button>
              <button class="chip-btn" data-act="share">${icon('share')}<span>Share</span></button>
              <div class="speed" role="group" aria-label="Playback speed">
                ${[1, 1.25, 1.5, 1.75, 2].map((r) => `<button data-speed="${r}" class="${settings.get().speed === r ? 'on' : ''}">${r}×</button>`).join('')}
              </div>
            </div>
            <div class="notes-box">
              <div class="notes-head"><span class="mono">${icon('note')} notes</span><span class="dim mono small">saved on this device</span></div>
              <form class="note-form">
                <input name="note" placeholder="Write a note at the current timestamp…" autocomplete="off" maxlength="500" />
                <button class="btn-accent" type="submit">Add</button>
              </form>
              <ul class="note-list"></ul>
            </div>
          </section>
          <aside class="upnext">
            <div class="mono dim small upnext-h">up next</div>
            <div class="upnext-list"></div>
          </aside>
        </div>
      </div>
    </div>`);
  document.body.appendChild(sheet);
  document.body.classList.add('sheet-open');

  active = { video, player: null, timer: null, pushed };
  const me = active;
  let lastTick = Date.now(), playing = false;

  createPlayer(sheet.querySelector('#yt-main'), video.id, {
    start,
    onReady: (p) => { try { p.setPlaybackRate(settings.get().speed); } catch {} },
    onState: (st, p) => {
      playing = st === 1; lastTick = Date.now();
      if (st === 0) { progress.set(video.id, p.getDuration(), p.getDuration()); autoNext(); }
    },
  }).then((p) => { if (active === me) me.player = p; else try { p?.destroy(); } catch {} });

  me.timer = setInterval(() => {
    if (playing) { const s = Math.round((Date.now() - lastTick) / 1000); stats.add(s); }
    lastTick = Date.now();
    saveProgress();
  }, 5000);

  // up next
  const list = upNext.filter((v) => v.id !== video.id).slice(0, 12);
  const upEl = sheet.querySelector('.upnext-list');
  upEl.innerHTML = list.map((v) => `
    <button class="un-item" data-id="${v.id}">
      <img loading="lazy" src="${thumb(v.id)}" alt="">
      <span><b>${esc(v.title)}</b><small class="mono dim">${esc(v.channelTitle || '')}${v.duration ? ' · ' + fmtTime(v.duration) : ''}</small></span>
    </button>`).join('') || '<p class="dim small">Open a video from a feed to get suggestions here.</p>';
  upEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    const v = list.find((x) => x.id === b.dataset.id);
    if (v) openPlayer(v, upNext);
  });
  function autoNext() { if (list[0]) setTimeout(() => active === me && openPlayer(list[0], upNext), 1200); }

  // notes
  const renderNotes = () => {
    const items = notes.for(video.id);
    sheet.querySelector('.note-list').innerHTML = items.map((n) => `
      <li><button class="ts mono" data-seek="${n.t}">${fmtTime(n.t)}</button><span>${esc(n.text)}</span>
      <button class="icon-btn sm" data-del="${n.at}" aria-label="Delete note">${icon('x')}</button></li>`).join('')
      || '<li class="dim small">No notes yet — capture key ideas as you learn.</li>';
  };
  renderNotes();
  sheet.querySelector('.note-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.note; const text = input.value.trim(); if (!text) return;
    let t = 0; try { t = me.player?.getCurrentTime?.() || 0; } catch {}
    notes.add(video, t, text); input.value = ''; renderNotes();
  });

  sheet.addEventListener('click', async (e) => {
    const t = e.target.closest('button, a'); if (!t) return;
    if (t.hasAttribute('data-close')) return closePlayer();
    if (t.hasAttribute('data-close-nav')) { closePlayer({ nav: true }); return; }
    if (t.dataset.seek) { try { me.player?.seekTo(+t.dataset.seek, true); me.player?.playVideo(); } catch {} }
    if (t.dataset.del) { notes.remove(video.id, +t.dataset.del); renderNotes(); }
    if (t.dataset.speed) {
      const r = +t.dataset.speed; settings.set({ speed: r });
      try { me.player?.setPlaybackRate(r); } catch {}
      sheet.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', b === t));
    }
    if (t.dataset.act === 'save') { const on = saved.toggle(video); t.classList.toggle('on', on); toast(on ? 'Added to Watch later' : 'Removed from Watch later'); }
    if (t.dataset.act === 'like') { const on = liked.toggle(video); t.classList.toggle('on', on); }
    if (t.dataset.act === 'share') {
      const url = `https://www.youtube.com/watch?v=${video.id}`;
      try { if (navigator.share) await navigator.share({ title: video.title, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {}
    }
  });
}

window.addEventListener('popstate', () => { if (active && !location.hash.includes('v=')) closePlayer({ fromPop: true }); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && active) closePlayer(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveProgress(); });
