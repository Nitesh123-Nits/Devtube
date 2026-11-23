// Programmer-meme sources + filters, shared by the browser (live feed) and the
// GitHub Action (scripts/build-memes.mjs). Pure functions only: no DOM here.

// Only programming/software humour communities.
export const SUBREDDITS = ['ProgrammerHumor', 'programmingmemes', 'codinghumor'];
export const LEMMY = [
  { base: 'https://programming.dev', community: 'programmer_humor' },
  { base: 'https://lemmy.ml', community: 'programmerhumor' },
];

// Keep it workplace-safe.
const BLOCK = /\b(nsfw|porn|sex|nude|onlyfans|rape|nazi|hitler|suicide|kill yourself|kys|slur)\b/i;
const IMG_EXT = /\.(jpe?g|png|gif|webp)(\?.*)?$/i;
const IMG_HOSTS = /(^|\.)((i|preview)\.redd\.it|i\.imgur\.com|programming\.dev|lemmy\.ml|lemmy\.world|i\.ibb\.co|media\.tenor\.com)$/i;

export function isImageUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:') return false;
    return IMG_EXT.test(x.pathname) || (IMG_HOSTS.test(x.hostname) && /pictrs|\/image|i\.redd\.it|i\.imgur/.test(x.hostname + x.pathname));
  } catch { return false; }
}
const unescape = (s) => String(s || '').replace(/&amp;/g, '&');

export function acceptable(m) {
  return m && m.img && m.title && !m.nsfw && !BLOCK.test(m.title) && isImageUrl(m.img);
}

// ── normalizers → { id, title, img, link, source, author, score, date }
export function fromReddit(child) {
  const d = child?.data || {};
  let img = '';
  if (d.post_hint === 'image' || IMG_EXT.test(d.url || '')) img = d.url;
  else if (d.preview?.images?.[0]?.source?.url && !d.is_video) img = unescape(d.preview.images[0].source.url);
  return {
    id: 'r_' + d.id, title: d.title, img: unescape(img), link: 'https://www.reddit.com' + (d.permalink || ''),
    source: 'r/' + (d.subreddit || ''), author: d.author || '', score: d.ups || 0,
    date: d.created_utc ? new Date(d.created_utc * 1000).toISOString() : null,
    nsfw: !!(d.over_18 || d.spoiler || d.is_video || d.is_gallery),
  };
}

export function fromMemeApi(m) {
  return {
    id: 'r_' + (String(m.postLink || '').split('/').pop() || m.url), title: m.title, img: m.url, link: m.postLink,
    source: 'r/' + (m.subreddit || ''), author: m.author || '', score: m.ups || 0, date: null,
    nsfw: !!(m.nsfw || m.spoiler),
  };
}

export function fromLemmy(p, base) {
  const post = p?.post || {};
  return {
    id: 'l_' + (post.ap_id || base + '/post/' + post.id), title: post.name, img: post.url || post.thumbnail_url || '',
    link: post.ap_id || `${base}/post/${post.id}`, source: (p.community?.name ? 'c/' + p.community.name : 'Lemmy'),
    author: p.creator?.name || '', score: p.counts?.score || 0, date: post.published || null, nsfw: !!post.nsfw,
  };
}

export const redditUrl = (sub, sort = 'hot', after = '') =>
  `https://www.reddit.com/r/${sub}/${sort}.json?limit=100&raw_json=1${sort === 'top' ? '&t=week' : ''}${after ? '&after=' + after : ''}`;
export const memeApiUrl = (sub, n = 50) => `https://meme-api.com/gimme/${sub}/${n}`;
export const lemmyUrl = (l, page = 1, sort = 'Hot') =>
  `${l.base}/api/v3/post/list?community_name=${l.community}&sort=${sort}&limit=50&page=${page}&type_=All`;
