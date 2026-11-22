// Accent (theme) colour: the one brand colour — orange by default — used for buttons, links,
// highlights and the logo. Light/dark mode are untouched; only the accent changes.
// Any colour works: shades for each mode are derived so text on and around it stays readable.

const KEY = 'devtube:accent';
const CSS_KEY = 'devtube:accentCss'; // pre-computed CSS, applied by index.html before first paint

export const DEFAULT_ACCENT = '#FFB224';
export const ACCENTS = [
  ['Amber', '#FFB224'], ['Orange', '#FF7A1A'], ['Red', '#F04438'], ['Rose', '#FF4D7D'],
  ['Pink', '#EC4899'], ['Violet', '#8B5CF6'], ['Indigo', '#6366F1'], ['Blue', '#3B82F6'],
  ['Sky', '#0EA5E9'], ['Teal', '#14B8A6'], ['Emerald', '#10B981'], ['Lime', '#84CC16'],
];

const hexToRgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = (rgb) => { const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Move a colour towards white/black in small steps until it reaches the wanted contrast.
function towards(rgb, target, bg, ratio) {
  let c = rgb;
  for (let t = 0; t <= 1 && contrast(c, bg) < ratio; t += 0.04) c = mix(rgb, target, t);
  return c;
}

const DARK_BG = hexToRgb('#0A0B0D');
const LIGHT_BG = hexToRgb('#F7F5F0');
const INKS = [hexToRgb('#1A1200'), hexToRgb('#FFFFFF')];
const bestInk = (...fills) => INKS.reduce((best, ink) => {
  const score = Math.min(...fills.map((f) => contrast(ink, f)));
  return score > best.score ? { ink, score } : best;
}, { ink: INKS[0], score: -1 }).ink;

/** CSS for both modes, derived from one colour. */
export function accentCss(hex) {
  const base = hexToRgb(/^#[0-9a-f]{6}$/i.test(hex) ? hex : DEFAULT_ACCENT);
  const dark = towards(base, [255, 255, 255], DARK_BG, 6);   // text accent on the dark background
  const light = towards(base, [0, 0, 0], LIGHT_BG, 3.2);     // deeper shade for text on the light background
  const rgba = (c, a) => `rgba(${c.map(Math.round).join(',')},${a})`;
  // "html:root" outranks the stylesheet's ":root" defaults no matter where this <style> sits,
  // so the saved colour always wins (also when injected before css/styles.css loads).
  return `html:root{--accent:${rgbToHex(dark)};--accent-solid:${rgbToHex(base)};--accent-ink:${rgbToHex(bestInk(dark))};--glow:${rgba(dark, 0.07)};--accent-a12:${rgba(base, 0.12)};--accent-a28:${rgba(base, 0.28)};--accent-a45:${rgba(base, 0.45)}}`
    + `html:root[data-theme="light"]{--accent:${rgbToHex(light)};--accent-ink:${rgbToHex(bestInk(base, light))};--glow:${rgba(light, 0.08)}}`;
}

export const getAccent = () => { try { return localStorage.getItem(KEY) || DEFAULT_ACCENT; } catch { return DEFAULT_ACCENT; } };

export function applyAccent(hex) {
  const css = accentCss(hex);
  let el = document.getElementById('accent-style');
  if (!el) { el = document.createElement('style'); el.id = 'accent-style'; }
  el.textContent = css;
  document.head.appendChild(el); // (re)move to the end of <head> so nothing later overrides it
  try { localStorage.setItem(KEY, hex); localStorage.setItem(CSS_KEY, css); } catch { /* storage full or disabled */ }
}

/** On startup: re-apply the saved colour with freshly generated CSS (fixes stale/old-format CSS). */
export function restoreAccent() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage disabled */ }
  if (saved && /^#[0-9a-f]{6}$/i.test(saved)) applyAccent(saved);
  else document.getElementById('accent-style')?.remove();
}

export function resetAccent() {
  document.getElementById('accent-style')?.remove();
  try { localStorage.removeItem(KEY); localStorage.removeItem(CSS_KEY); } catch { /* ignore */ }
}
