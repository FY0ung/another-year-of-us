// Chapter 04: the travel scrapbook. A CSS 3D book on desktop (two-page spreads
// with real page turns), one page at a time in squarish or very short windows, and on
// upright phones and tablets one tall page per memory that scrolls. All are built from the same pieces and the same data: js/memories.js for the
// timeline, config.js for the cover and closing words.
import { CONFIG } from './config.js';
import { MEMORIES } from './memories.js';
import { PHOTOS } from './photos.generated.js';
import { ART, drawing, desk, thread, route, starThread, STAR4, HEART, POPUP_FLAT } from './scrapbook-art.js';
import { createDioramas, DIORAMAS } from './dioramas.js';
import { createLoveBook } from './lovebook.js';
import { createMemoryDesk } from './memory-desk.js';
import { nowMs, zoneOffset } from './time.js';
import { $, el, motion, session, store } from './util.js';
import { audio } from './audio.js';

const SB = CONFIG.scrapbook;
const svg = (inner, vb = '0 0 64 64', cls = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true">${inner}</svg>`;

/* Small die-cut stickers, drawn rather than typed. */
const STICKERS = {
  mountain: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><circle cx="32" cy="32" r="25" fill="#dfe6f3"/><path d="M11 44 26 20l9 13 5-6 13 17z" fill="#7184A5"/><path d="m26 20 5 7.500-4.500 2.500-3-2.500-2.500 2z" fill="#fbf6ec"/><circle cx="44" cy="18" r="4" fill="#FFDDA3"/>'),
  star: svg('<path d="M32 4c2.400 14 9 21 28 28-19 7-25.600 14-28 28-2.400-14-9-21-28-28 19-7 25.600-14 28-28z" fill="#fbf6ec"/><path d="M32 13c1.800 9.500 6.400 14.500 19 19-12.600 4.500-17.200 9.500-19 19-1.800-9.500-6.400-14.500-19-19 12.600-4.500 17.200-9.500 19-19z" fill="#FFDDA3"/>'),
  plane: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><circle cx="32" cy="32" r="25" fill="#F6C6B6"/><path d="m14 34 34-15-9 29-7-10-12 1 10-8z" fill="#fbf6ec"/><path d="m32 38 16-19-23 12z" fill="#e6ddd0"/>'),
  wave: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><circle cx="32" cy="32" r="25" fill="#cfe0ee"/><path d="M9 34c6-7 11-7 16 0s10 7 15 0 9-6 15 0v10c-8 8-38 8-46 0z" fill="#7184A5"/><path d="M11 42c6-5 10-5 15 0s10 5 15 0 8-4 12 0" fill="none" stroke="#fbf6ec" stroke-width="2.400" stroke-linecap="round"/>'),
  shell: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><circle cx="32" cy="32" r="25" fill="#efe3f7"/><path d="M32 47c-13 0-19-10-17-19 2-8 9-12 17-12s15 4 17 12c2 9-4 19-17 19z" fill="#B5A3D9"/><path d="M32 47V17M32 47 20 22M32 47l12-25M32 47 16 31M32 47l16-16" stroke="#fbf6ec" stroke-width="1.800" stroke-linecap="round"/>'),
  sun: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><circle cx="32" cy="32" r="25" fill="#fde9c4"/><circle cx="32" cy="34" r="10" fill="#f2b077"/><path d="M32 14v6M17 21l4 4M47 21l-4 4M11 36h6M47 36h6" stroke="#f2b077" stroke-width="2.600" stroke-linecap="round"/><path d="M9 46h46" stroke="#7184A5" stroke-width="2.600" stroke-linecap="round"/>'),
  heart: svg('<path d="M32 57C-2 32 8 8 22 8c6 0 9 4 10 8 1-4 4-8 10-8 14 0 24 24-10 49z" fill="#fbf6ec"/><path d="M32 50C5 30 13 13 23 13c5 0 8 4 9 8 1-4 4-8 9-8 10 0 18 17-9 37z" fill="#f0a3b2"/>'),
  flower: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><g fill="#C9B9E9"><circle cx="32" cy="19" r="9"/><circle cx="44" cy="28" r="9"/><circle cx="40" cy="43" r="9"/><circle cx="24" cy="43" r="9"/><circle cx="20" cy="28" r="9"/></g><circle cx="32" cy="32" r="7" fill="#F5D58B"/>'),
  suitcase: svg('<circle cx="32" cy="32" r="29" fill="#fbf6ec"/><path d="M25 23v-5q0-3 3-3h8q3 0 3 3v5" fill="none" stroke="#3a3450" stroke-width="2.500"/><rect x="15" y="22" width="34" height="25" rx="5" fill="#F4B6C2"/><path d="M22 22v25M42 22v25" stroke="#e58fa2" stroke-width="3"/>'),
};
const PIN = svg('<path d="M12 21s6.500-6.200 6.500-11A6.500 6.500 0 0 0 5.500 10c0 4.800 6.500 11 6.500 11z" fill="none" stroke="currentColor" stroke-width="1.700"/><circle cx="12" cy="10" r="2.200" fill="currentColor"/>', '0 0 24 24', 'pin');
const PLANE = svg('<path d="M2 13.500 22 3l-7 18-4-7z" fill="currentColor"/><path d="m11 14 11-11-8 14z" fill="currentColor" opacity=".55"/>', '0 0 24 24', 'plane-icon');

const STAR = svg('<path d="M12 1.500c1.200 6.700 3.800 9.300 10.500 10.500-6.700 1.200-9.300 3.800-10.500 10.500-1.200-6.700-3.800-9.300-10.500-10.500 6.700-1.200 9.300-3.800 10.500-10.500z" fill="currentColor"/>', '0 0 24 24', 'plane-icon');

/* ── The timeline ─────────────────────────────────────────────────────────── */
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/* Dates are plain calendar days, so they are formatted from their parts and never pass through a time zone. */
const dateParts = (iso) => iso.split('-').map(Number);
export const dateText = (m) => { if (m.dateLabel) return m.dateLabel; const [y, mo, d] = dateParts(m.date); return `${MONTH[mo - 1]} ${d}, ${y}`; };
const stampDate = (m) => { const [y, mo, d] = dateParts(m.date); return [`${d} ${MONTH[mo - 1].slice(0, 3)}`, String(y)]; };

/* Real photos and videos: any written into memories.js by hand, then those found by
   scripts/sync-memories.mjs. They share one list, `photos`, and `type` says which is which.
   As soon as a memory has one real picture its placeholders bow out and the page lays itself out
   for the number there are; until then the placeholders stay. */
const TIMELINE = MEMORIES.map((m) => {
  const real = [...(m.photos || []).filter((p) => p.src), ...(PHOTOS[m.id] || [])].map((p, i) => ({ ...p, caption: p.caption || (m.photoCaptions || [])[i] || '' }));
  return real.length ? { ...m, photos: real, real: real.length } : { ...m, real: 0 };
}).sort((a, b) => a.date.localeCompare(b.date));
(function check() {
  const ids = new Set();
  for (const m of TIMELINE) {
    if (ids.has(m.id)) console.warn(`Two memories share the id "${m.id}". Each needs its own.`);
    ids.add(m.id);
    if (m.diorama && !DIORAMAS.includes(m.diorama)) { console.warn(`Unknown diorama "${m.diorama}" in ${m.id}; leaving it out.`); m.diorama = ''; }
    if (m.art && !ART[m.art]) console.warn(`Unknown drawing "${m.art}" in ${m.id}; leaving it out.`);
  }
})();

/* ── Page pieces ──────────────────────────────────────────────────────────── */
const tape = (cls) => el('span', { class: `tape ${cls}`, 'aria-hidden': 'true' });
const PHOTO_ICON = svg('<rect x="5" y="11" width="54" height="42" rx="7" fill="none" stroke="currentColor" stroke-width="2.600"/><circle cx="21" cy="25" r="5" fill="none" stroke="currentColor" stroke-width="2.600"/><path d="m9 47 15-14 9 8 9-11 13 14" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round"/>');

const EDGE = 1.9, LIP = 5.9;                                  // paper border and lower lip, as in timeline.css (cqw)
/* A frame that takes its photograph's own shape, as large as fits in `box` ([width, height] in
   hundredths of the page). Nothing is ever cropped to suit the page. */
function shape(fig, frame, w, h, [W, H]) {
  const wide = Math.min(W - EDGE * 2, (H * w) / h);
  fig.style.cssText += `width:${(wide + EDGE * 2).toFixed(2)}cqw;flex:none;--play:${Math.min(7.6, wide * 0.3).toFixed(2)}cqw;`;
  fig.classList.toggle('slim', wide < 19);                    // no room for a video's length beside its play button
  frame.style.aspectRatio = `${w} / ${h}`;
}
const isVideo = (p) => p.type === 'video';
const CAMERA = svg('<rect x="2" y="6" width="13.500" height="12" rx="3.200" fill="currentColor"/><path d="m17 10.600 4.200-2.700q.8-.4.8.5v7.200q0 .9-.8.5L17 13.400z" fill="currentColor"/>', '0 0 24 24');
const PLAY = svg('<path d="M8.500 5.800q0-1.700 1.500-.9l9.200 5.800q1.300.9 0 1.800L10 18.300q-1.500.8-1.500-.9z" fill="currentColor"/>', '0 0 24 23.200');
const clock = (s) => `${Math.floor(Math.max(1, Math.round(s)) / 60)}:${String(Math.max(1, Math.round(s)) % 60).padStart(2, '0')}`;
const describe = (m, p, i) => p.alt || p.caption || `${m.title} ${isVideo(p) ? 'Video' : 'Photo'} ${i + 1} of ${m.photos.length}, ${dateText(m)}`;
/* One photograph, or the still of a video with a play button on its paper edge.
   Until a real file loads it is an honest, labelled gap. */
function photo(m, i, { cls = '', tapes = ['t-c'], more = 0, box = null, style = '', wait = false } = {}) {
  const p = (m.photos && m.photos[i]) || {};
  const gap = el('div', { class: `ph hue-${i % 3}`, role: 'img', 'aria-label': `Photo placeholder ${i + 1} for ${m.title}` }, p.src ? [] : [el('span', { class: 'ph-icon', html: PHOTO_ICON }), el('span', { class: 'ph-label', text: 'photo placeholder' })]);
  const frame = el('div', { class: 'snap-img' }, gap);
  const fig = el('figure', { class: `snap ${cls}${p.src ? ' is-photo' : ''}${isVideo(p) ? ' is-video' : ''}`, style }, [frame, el('figcaption', { text: p.caption || '' })]);
  if (p.src) {
    if (box && p.w && p.h) shape(fig, frame, p.w, p.h, box);
    const img = new Image();
    img.decoding = 'async'; img.alt = describe(m, p, i);
    img.onload = () => {
      if (box && !p.w) shape(fig, frame, img.naturalWidth, img.naturalHeight, box);
      gap.replaceWith(img);
      Object.assign(fig.dataset, { real: '1', memory: m.id, index: String(i) });
      fig.tabIndex = 0; fig.setAttribute('role', 'button'); fig.setAttribute('aria-label', `${isVideo(p) ? 'Watch video' : 'Open photo'}: ${img.alt}`);
    };
    img.onerror = () => { gap.append(el('span', { class: 'ph-icon', html: PHOTO_ICON }), el('span', { class: 'ph-label', text: 'photo not found' })); console.warn(`Photo not found: ${p.src} (${m.id}). Showing the placeholder.`); };
    const load = () => { fig.load = null; img.src = p.small || p.poster || p.src; };  // the lighter copy on the page, the full one in the viewer
    if (wait) fig.load = load; else load();
    if (isVideo(p)) fig.append(el('span', { class: 'play', 'aria-hidden': 'true', html: PLAY }), p.caption ? '' : el('span', { class: 'reel', 'aria-hidden': 'true' }, [el('i', { html: CAMERA }), p.seconds ? el('b', { text: clock(p.seconds) }) : null]));
  }
  if (more > 0) fig.append(el('span', { class: 'more', text: `+${more}`, 'aria-label': `${more} more to see` }));
  tapes.forEach((t) => fig.append(tape(t)));
  return fig;
}
/* The first `n` photos of a memory from `from`; the last one
   carries a "+N" when the memory has more than the `shown` that its whole layout has room for. */
function photos(m, from, n, styles, shown = from + n) {
  const have = Math.max(1, (m.photos || []).length), extra = (m.photos || []).slice(shown).filter((p) => p.src).length, out = [];
  for (let k = 0; k < n && from + k < have; k++) out.push(photo(m, from + k, { ...styles[k % styles.length], more: k === n - 1 ? extra : 0 }));
  return out;
}
/* Two photographs laid one over the other. Only the paper borders overlap, never the pictures:
   upright pairs lean side by side, wide ones step down the page. */
function duo(m, [W, H], tapes = [['t-a'], ['t-c']]) {
  const [a, b] = m.photos, ra = a.w / a.h || 0.75, rb = b.w / b.h || 0.75, pad = EDGE * 2, frame = EDGE + LIP;
  let boxA, boxB, style;
  if (ra + rb < 2.2) {
    const drop = H * 0.12, h = Math.min(H - drop - frame, (W + 3 - pad * 2) / (ra + rb));
    boxA = [ra * h + pad, h]; boxB = [rb * h + pad, h]; style = `margin:${drop.toFixed(1)}cqw 0 0 -3cqw;`;
  } else {
    tapes = [tapes[0], ['t-b']];                             // the free corner; its middle lies over the first picture
    const w = Math.min(W * 0.72, (H - frame * 2 + 5) / (1 / ra + 1 / rb));
    boxA = [w + pad, w / ra]; boxB = [w + pad, w / rb]; style = `margin:${(w / ra + frame - 5).toFixed(1)}cqw 0 0 ${(-(w * 2 + pad * 2 - Math.min(W, w * 1.4))).toFixed(1)}cqw;`;
  }
  return el('div', { class: 'duo' }, [photo(m, 0, { cls: 'tilt-l', tapes: tapes[0], box: boxA }), photo(m, 1, { cls: 'tilt-r over', tapes: tapes[1], box: boxB, style })]);
}
/* The photographs that open a memory: a single featured one, or a pair when there are exactly two. */
const lead = (m, box, o = {}) => (m.real === 2 ? duo(m, box, o.pair) : photo(m, 0, { cls: 'hero', tapes: ['t-a', 't-b'], ...o, box }));
/* What follows it on the facing page, or nothing if everything is already shown. */
const rest = (m, cls, box, styles) => (m.real === 1 || m.real === 2 ? null : row(cls, photos(m, 1, 2, styles.map((o) => ({ ...o, box })))));

const heading = (m) => el('header', { class: 'm-head' }, [
  el('p', { class: 'm-date', text: dateText(m) }),
  el('h3', { text: m.title }),
  m.location ? el('p', { class: 'where' }, [el('span', { html: PIN }), el('span', { text: m.location })]) : null,
]);
const words = (m, cls = '') => el('p', { class: `hand m-cap ${cls}`, text: m.caption });
const art = (m) => (m.art && ART[m.art] ? el('div', { class: `m-art art-${m.art}`, html: drawing(m.art, m.artText) }) : null);
const popup = (m, name = m.diorama) => (DIORAMAS.includes(name) ? el('div', { class: `diorama-slot d-${name}`, 'data-diorama': name, role: 'img', 'aria-label': `A small pop-up scene for ${m.title}` }, [el('span', { class: 'pop-shadow' })]) : null);
const labels = (m) => (m.labels?.length ? el('p', { class: 'm-labels' }, m.labels.map((t) => el('span', { class: 'hand', text: t }))) : null);
const sticker = (m, cls = '') => (STICKERS[m.sticker] ? el('div', { class: `sticker ${cls}`, html: STICKERS[m.sticker] }) : null);
const postmark = (m) => { const [d, y] = stampDate(m); return el('div', { class: 'postmark', 'aria-hidden': 'true' }, [el('span', { text: (m.location || '').split(/,| to /)[0] }), el('b', { text: d }), el('i', { text: y })]); };
const ticket = (t, m, hue = 0) => el('div', { class: `pass hue-${hue % 3}` }, [
  el('span', { class: 'pass-stub', html: /flight|arrival|boarding/i.test(t.kind) ? PLANE : STAR }),
  el('span', { class: 'pass-main' }, [
    el('span', { class: 'pass-kind', text: t.who ? `${t.kind} · ${t.who}` : t.kind }),
    el('span', { class: 'pass-route' }, [t.from ? el('small', { text: `${t.from} to` }) : el('small', { text: 'to' }), el('b', { text: t.to })]),
    el('span', { class: 'pass-date', text: dateText(m) }),
  ]),
]);
const tickets = (m) => (m.tickets || []).map((t, i) => ticket(t, m, i));
const row = (cls, kids) => el('div', { class: `m-row ${cls}` }, kids);
const page = (m, cls, kids) => el('div', { class: `face-inner page tl ${cls}${m.real ? ' has-photos' : ''}`, 'data-memory': m.id }, kids);

/* The month a memory falls in, worked out from its date, with the day marked. */
function calendar(m, onpick) {
  const [y, mo, d] = dateParts(m.date), first = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return el('div', { class: 'cal' }, [
    el('p', { class: 'cal-month', text: `${MONTH[mo - 1]} ${y}` }),
    el('div', { class: 'cal-grid' }, [...'MTWTFSS'].map((c) => el('i', { text: c, 'aria-hidden': 'true' })).concat(Array.from({ length: first }, () => el('span')), Array.from({ length: days }, (_, i) => (i + 1 === d
      ? el('button', { type: 'button', class: 'cal-day', 'aria-label': dateText(m), onclick: onpick }, [el('span', { html: svg('<path d="M32 57C-2 32 8 8 22 8c6 0 9 4 10 8 1-4 4-8 10-8 14 0 24 24-10 49z" fill="currentColor"/>') }), el('b', { text: String(d) })])
      : el('span', { text: String(i + 1) }))))),
  ]);
}

/* A small secret: gold stars drift out from behind the photograph and a line appears beneath it. */
function sparkle(e, m) {
  const face = e.currentTarget.closest('.tl'), stage = face.closest('#book-stage');
  const near = [...stage.querySelectorAll(`.tl[data-memory="${m.id}"]`)].filter((n) => !n.closest('[inert]'));
  const target = near.map((n) => n.querySelector('.snap.hero')).find(Boolean) || face.querySelector('.snap');
  const line = (target || face).closest('.tl').querySelector('.secret');
  if (line) { line.textContent = m.secret; requestAnimationFrame(() => line.classList.add('on')); }
  if (target) {
    target.querySelector('.burst')?.remove();
    const N = 26, burst = el('span', { class: 'burst', 'aria-hidden': 'true' }, Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2 + (i % 2) * 0.09, x = 50 + Math.cos(a) * 50, y = 50 + Math.sin(a) * 50, far = 5 + ((i * 7) % 5) * 1.7;
      return el('i', { html: `<svg viewBox="0 0 24 24">${STAR4}</svg>`, style: `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--dx:${(Math.cos(a) * far).toFixed(1)}cqw;--dy:${(Math.sin(a) * far).toFixed(1)}cqw;--s:${(0.55 + ((i * 5) % 4) * 0.2).toFixed(2)};--d:${((i * 11) % 9) * 60}ms` });
    }));
    target.append(burst);
    setTimeout(() => burst.remove(), 6200);
  }
  const paper = target?.closest('.pocket');
  if (paper) { const a = target.getBoundingClientRect(), b = paper.getBoundingClientRect(); paper.scrollTo({ top: paper.scrollTop + a.top - b.top - 70, behavior: motion.reduced ? 'auto' : 'smooth' }); }      // on a phone it may have scrolled away
  audio.play('chime');
}

/* A little clock that keeps real time in its own zone. */
function liveClock(s, other) {
  return el('div', { class: 'live-clock', 'data-zone': s.timeZone, 'data-other': other ? other.timeZone : null }, [
    el('span', { class: 'lc-face', html: svg(`<circle cx="32" cy="32" r="30" fill="#efc987"/><circle cx="32" cy="32" r="25" fill="#fffaf0"/>${Array.from({ length: 12 }, (_, i) => `<path d="M32 10v${i % 3 ? 2.5 : 5}" transform="rotate(${i * 30} 32 32)" stroke="#3a3450" stroke-width="1.600"/>`).join('')}<path class="lc-h" d="M32 32V20" stroke="#3a3450" stroke-width="3.600" stroke-linecap="round"/><path class="lc-m" d="M32 32V13.500" stroke="#3a3450" stroke-width="2.400" stroke-linecap="round"/><circle cx="32" cy="32" r="2.600" fill="#e58fa2"/>`) }),
    el('span', { class: 'lc-text' }, [el('small', { text: s.clock }), el('b', { text: '--:--' }), el('em')]),
  ]);
}
function tickClocks(root) {
  for (const n of root.querySelectorAll('.live-clock')) {
    try {
      const now = nowMs(), t = new Date(now + zoneOffset(n.dataset.zone, now)), h = t.getUTCHours(), mi = t.getUTCMinutes();
      n.querySelector('b').textContent = `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
      n.querySelector('.lc-h').setAttribute('transform', `rotate(${(h % 12) * 30 + mi / 2} 32 32)`); n.querySelector('.lc-m').setAttribute('transform', `rotate(${mi * 6} 32 32)`);
      if (n.dataset.other) { const gap = Math.round((zoneOffset(n.dataset.zone, now) - zoneOffset(n.dataset.other, now)) / 6e4) / 60; n.querySelector('em').textContent = gap ? `${Math.abs(gap)} hour${Math.abs(gap) === 1 ? '' : 's'} ${gap > 0 ? 'ahead' : 'behind'}` : 'the same hour'; }
    } catch { n.hidden = true; console.warn(`Unknown time zone "${n.dataset.zone}" in js/memories.js`); }
  }
}

/* ── Page layouts ─────────────────────────────────────────────────────────────
   Each takes a memory and returns [left, right] for a spread, or one page.    */
const SPREAD = {
  reunion: (m) => [
    page(m, 'l-reunion left', [heading(m), lead(m, [76, 59]), row('foot', [...tickets(m), sticker(m)])]),
    page(m, `l-reunion right${m.real && m.real < 3 ? ' airy' : ''}`, [rest(m, 'pair', [40, 46], [{ cls: 'tilt-l', tapes: ['t-b'] }, { cls: 'tilt-r drop', tapes: ['t-c'] }]), words(m, 'big'), el('div', { class: 'scene' }, [labels(m), art(m)])]),
  ],
  adventure: (m) => [
    page(m, 'l-adventure left', [heading(m), lead(m, [76, 59]), row('foot', [...tickets(m), sticker(m)])]),
    page(m, 'l-adventure right', [popup(m) || art(m), words(m, 'big'), rest(m, 'pair low', [29, 31], [{ cls: 'tilt-l', tapes: ['t-c'] }, { cls: 'tilt-r', tapes: ['t-b'] }]), postmark(m)]),
  ],
  everyday: (m) => [
    page(m, 'l-everyday left', [heading(m), m.real === 1 || m.real === 2 ? lead(m, [76, 60]) : row('pair', photos(m, 0, 2, [{ cls: 'tilt-l tall', tapes: ['t-a'], box: [41, 48] }, { cls: 'tilt-r tall drop', tapes: ['t-c'], box: [41, 48] }], Infinity)), words(m, 'big note'), sticker(m, 'corner-br')]),
    page(m, 'l-everyday right', [art(m) || popup(m), labels(m), (m.photos || []).length > 2 ? row('pair single', photos(m, 2, 1, [{ cls: 'wide tilt-r', tapes: ['t-a', 't-b'], box: [60, 50] }])) : null, postmark(m)]),
  ],
  newyear: (m) => [
    page(m, 'l-newyear night left', [heading(m), lead(m, [76, 60], { tapes: ['t-gold'], pair: [['t-gold'], ['t-gold']] }), words(m, 'big'), sticker(m, 'corner-br')]),
    page(m, 'l-newyear night right', [popup(m) || art(m), labels(m), rest(m, 'pair low', [36, 34], [{ cls: 'tilt-l', tapes: ['t-gold'] }, { cls: 'tilt-r', tapes: ['t-gold'] }])]),
  ],
  goodbye: (m) => [
    page(m, 'l-goodbye left', [heading(m), el('div', { class: 'quiet' }), ...photos(m, 0, 1, [{ cls: 'small-one tilt-l', tapes: ['t-c'], box: [56, 58] }])]),
    page(m, 'l-goodbye right', [art(m), words(m, 'big'), el('div', { class: 'quiet' }), row('foot two', tickets(m))]),
  ],
  distance: (m) => {
    const tall = (p) => p?.w && p.w / p.h < 0.6;                                   // a phone-shaped picture may hang a little lower, beside the clock
    const [a, b] = m.sides, half = Math.ceil(m.months.length / 2);
    const months = (list) => el('ul', { class: 'months', 'aria-label': 'Months apart' }, list.map((t) => el('li', { text: t })));
    const side = (s, i, top, list) => page(m, `l-distance ${i ? 'right' : 'left'}`, [
      top, el('div', { class: 'line' }, [el('span', { class: 'thread-wrap', html: thread(!!i) }), ...(i && m.real === 1 ? [] : [photo(m, i, { cls: 'hung', tapes: [], box: [32, tall(m.photos[i]) ? 38 : 31], more: i ? (m.photos || []).slice(2).filter((p) => p.src).length : 0 }), el('span', { class: 'clip', 'aria-hidden': 'true' })])]),
      el('div', { class: 'm-desk', html: desk(s.clock, !!i) }), el('p', { class: 'side-name', text: s.place }), months(list)]);
    return [side(a, 0, heading(m), m.months.slice(0, half)), side(b, 1, words(m, 'big'), m.months.slice(half))];
  },
  journey: (m) => {
    const [a, b, c] = m.stops, stop = (s, cls) => (s ? el('span', { class: `stop hand ${cls}`, text: s.name }) : null);
    return [
      page(m, 'l-journey left', [heading(m), popup(m, a.diorama), el('div', { class: 'way' }, [el('span', { html: route(false) }), stop(a, 's1')]), row('pair', photos(m, 0, 1, [{ cls: 'wide tilt-l', tapes: ['t-a', 't-b'], box: [50, 31] }], Infinity))]),
      page(m, 'l-journey right', [popup(m, b.diorama), el('div', { class: 'way' }, [el('span', { html: route(true) }), stop(b, 's2'), stop(c, 's3')]), words(m, 'big'), m.real === 1 ? null : row('pair low', photos(m, 1, 2, [{ cls: 'tilt-r', tapes: ['t-c'], box: [34, 27] }, { cls: 'tilt-l', tapes: ['t-b'], box: [34, 27] }]))]),
    ];
  },
  stroll: (m) => [
    page(m, 'l-stroll left', [heading(m), popup(m) || art(m), words(m, 'big'), el('div', { class: 'zebra', 'aria-hidden': 'true' })]),
    page(m, 'l-stroll right', [el('div', { class: `steps n${m.real || 3}` }, m.real === 1 || m.real === 2 ? [lead(m, [78, 68])] : photos(m, 0, 3, [{ cls: 'st1 tilt-l', tapes: ['t-a'], box: [50, 42] }, { cls: 'st2 tilt-r', tapes: ['t-b'], box: [44, 40] }, { cls: 'st3 tilt-l', tapes: ['t-c'], box: [42, 32] }])), el('div', { class: 'zebra', 'aria-hidden': 'true' }), postmark(m)]),
  ],
  anniversary: (m) => {
    const go = (e) => sparkle(e, m), head = heading(m);
    head.querySelector('.m-date').replaceWith(el('button', { type: 'button', class: 'm-date date-btn', onclick: go }, [el('span', { text: dateText(m) }), el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` })]));
    const secret = () => el('p', { class: 'secret hand', 'aria-live': 'polite' });
    return [
      page(m, 'l-anniversary left', [head, photo(m, 0, { cls: 'hero', tapes: ['t-gold'], box: [76, 60] }), el('p', { class: 'milestone hand' }, [el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` }), el('span', { text: m.milestone }), el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` })]), secret()]),
      page(m, 'l-anniversary right', [popup(m) || art(m), words(m, 'big'), row('keep', [calendar(m, go), ...(m.real === 1 ? [] : photos(m, 1, 1, [{ cls: 'tilt-r', tapes: ['t-gold'], box: [35, 31] }]))]), secret()]),
    ];
  },
  horizon: (m) => {
    const side = (s, i, top) => page(m, `l-horizon ${i ? 'right' : 'left'}`, [
      top, el('div', { class: 'sky-line' }, [el('span', { class: 'thread-wrap', html: starThread(!!i) }), el('i', { class: 'end-star', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` }), m.photos?.[i]?.src ? photo(m, i, { cls: 'hung', tapes: [], box: [22, 20], more: i ? m.photos.length - 2 : 0 }) : null]),
      popup(m, s.diorama), row('here', [el('p', { class: 'side-name', text: s.place }), liveClock(s, i ? m.sides[0] : null)]),
      el('p', { class: 'last-line' }, [el('span', { class: 'half', text: m.footer[i] }), i ? el('span', { class: 'whole', text: m.footer.join(' ') }) : null])]);
    return [side(m.sides[0], 0, heading(m)), side(m.sides[1], 1, words(m))];
  },
};
const SINGLE = {
  arrival: (m) => page(m, 'one l-arrival', [heading(m), el('div', { class: 'with-tags' }, [popup(m) || art(m), labels(m)]), row('beside', [...photos(m, 0, 1, [{ cls: 'tilt-l', tapes: ['t-c'], box: [38, 33] }]), words(m)]), row('last', [...tickets(m)])]),
  homeward: (m) => page(m, 'one l-homeward', [heading(m), art(m) || popup(m), words(m), row('beside', [...photos(m, 0, 1, [{ cls: 'tilt-l', tapes: ['t-c'], box: [38, 38] }]), el('div', { class: 'passes' }, tickets(m))])]),
  adventure: (m) => page(m, `one l-adventure${m.tone === 'night' ? ' night' : ''}`, [heading(m), popup(m) || art(m), words(m), row('foot', photos(m, 0, 2, m.real === 1 ? [{ cls: 'mini tilt-l', tapes: ['t-c'], box: [50, 33] }] : [{ cls: 'mini tilt-l', tapes: ['t-c'], box: [38, 33] }, { cls: 'mini tilt-r', tapes: ['t-c'], box: [38, 33] }])), row('last', [...tickets(m)])]),
  everyday: (m) => page(m, 'one l-everyday', [heading(m), row('pair', photos(m, 0, 2, m.real === 1 ? [{ cls: 'tilt-l', tapes: ['t-c'], box: [56, 40] }] : [{ cls: 'tilt-l', tapes: ['t-a'], box: [38, 38] }, { cls: 'tilt-r', tapes: ['t-c'], box: [38, 38] }])), words(m), el('div', { class: 'scene' }, [labels(m), art(m) || popup(m)])]),
};

/* On a phone a memory is one tall page that scrolls: title, first photograph and words, then the
   rest of its photographs and keepsakes. Sizes for reading are in css/phone.css. */
const pocket = (m, cls, kids) => el('div', { class: `face-inner page tl pocket ${cls}${m.real ? ' has-photos' : ''}`, 'data-memory': m.id }, [el('div', { class: 'flow' }, kids)]);
function pic(m, i, gold) {
  const p = m.photos?.[i], r = p?.w && p.h ? p.w / p.h : 0.8;
  if (!p) return null;
  const box = i === 0 ? [80, r < 0.6 ? 106 : 96] : r > 1.15 ? [80, 62] : [64, r < 0.6 ? 96 : 78];
  return photo(m, i, { cls: i === 0 ? 'hero' : i % 2 ? 'zig tilt-r' : 'zag tilt-l', tapes: gold ? ['t-gold'] : i === 0 ? ['t-a', 't-b'] : [i % 2 ? 't-c' : 't-b'], box, wait: true });
}
const others = (m, gold, from = 1) => (m.photos || []).slice(from).map((_, i) => pic(m, i + from, gold));
const keepsakes = (m) => row('foot', [...tickets(m), m.tickets?.length ? null : m.location ? postmark(m) : null, sticker(m)]);
const PHONE = {
  plain: (m, cls = `l-${m.layout}`, gold = false) => pocket(m, `${cls}${m.tone === 'night' ? ' night' : ''}`, [heading(m), pic(m, 0, gold), words(m), ...others(m, gold), el('div', { class: 'scene' }, [labels(m), popup(m) || art(m)]), keepsakes(m)]),
  newyear: (m) => PHONE.plain(m, 'l-newyear night', true),
  distance: (m) => {
    const half = Math.ceil(m.months.length / 2);
    const side = (s, i, list) => el('section', { class: `side ${i ? 'right' : 'left'}` }, [
      el('span', { class: 'thread-wrap', html: thread(!!i) }),
      el('div', { class: 'hang' }, [el('span', { class: 'clip', 'aria-hidden': 'true' }), photo(m, i, { cls: 'hung', tapes: [], box: [47, 96], wait: true })]),
      el('div', { class: 'home' }, [el('p', { class: 'side-name', text: s.place }), el('ul', { class: 'months', 'aria-label': 'Months apart' }, list.map((t) => el('li', { text: t })))]),
      el('div', { class: 'm-desk', html: desk(s.clock, !!i) })]);
    return pocket(m, 'l-distance', [heading(m), words(m), side(m.sides[0], 0, m.months.slice(0, half)), side(m.sides[1], 1, m.months.slice(half)), ...others(m, false, 2)]);
  },
  journey: (m) => {
    const [a, b, c] = m.stops, stop = (s, cls) => (s ? el('span', { class: `stop hand ${cls}`, text: s.name }) : null);
    return pocket(m, 'l-journey', [heading(m), pic(m, 0), words(m), popup(m, a.diorama), el('div', { class: 'way' }, [el('span', { html: route(false) }), stop(a, 's1')]), pic(m, 1), popup(m, b.diorama), el('div', { class: 'way' }, [el('span', { html: route(true) }), stop(b, 's2'), stop(c, 's3')]), ...others(m, false, 2)]);
  },
  stroll: (m) => pocket(m, 'l-stroll', [heading(m), pic(m, 0), words(m), popup(m) || art(m), ...others(m), postmark(m), el('div', { class: 'zebra', 'aria-hidden': 'true' })]),
  anniversary: (m) => {
    const go = (e) => sparkle(e, m), star = () => el('i', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` }), head = heading(m);
    head.querySelector('.m-date').replaceWith(el('button', { type: 'button', class: 'm-date date-btn', onclick: go }, [el('span', { text: dateText(m) }), star()]));
    return pocket(m, 'l-anniversary', [head, pic(m, 0, true), el('p', { class: 'milestone hand' }, [star(), el('span', { text: m.milestone }), star()]), el('p', { class: 'secret hand', 'aria-live': 'polite' }), words(m), ...others(m, true), popup(m) || art(m), calendar(m, go)]);
  },
  horizon: (m) => {
    const home = (s, i) => el('section', { class: `side s${i}` }, [popup(m, s.diorama), row('here', [el('p', { class: 'side-name', text: s.place }), liveClock(s, i ? m.sides[0] : null)])]);
    return pocket(m, 'l-horizon', [heading(m), pic(m, 0), words(m), home(m.sides[0], 0), el('div', { class: 'sky-line' }, [el('span', { class: 'thread-wrap', html: starThread(false) }), el('i', { class: 'end-star', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` })]), home(m.sides[1], 1), ...others(m), el('p', { class: 'last-line' }, m.footer.map((t) => el('span', { text: `${t} ` })))]);
  },
};

const FIXED = {
  // With 3D available these two are only read aloud; the model in lovebook.js is what you see.
  cover: () => el('div', { class: 'face-inner cover' }, [
    el('div', { class: 'plate' }, [el('h3', { text: SB.cover.title }), el('p', { class: 'plate-sub', text: SB.cover.subtitle })]),
    el('div', { class: 'puffy-heart', html: `<svg viewBox="0 0 32 32" aria-hidden="true">${HEART}</svg>` }),
  ]),
  inside: () => el('div', { class: 'face-inner endpaper' }, [
    el('div', { class: 'bookplate' }, [el('p', { class: 'bp-label', text: 'this book belongs to' }), el('p', { class: 'bp-name', text: SB.belongsTo }), el('p', { class: 'bp-ded', text: SB.dedication })]),
  ]),
  title: () => el('div', { class: 'face-inner page title-page' }, [
    el('p', { class: 'kicker', text: SB.span }),
    el('h3', { text: SB.title }),
    el('div', { class: 'route-sketch', html: svg(
      '<path d="M22 70C70 8 190 8 238 70" fill="none" stroke="#7184A5" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>' +
      '<circle cx="22" cy="70" r="6" fill="#F6C6B6" stroke="#3a3450" stroke-width="1.500"/><circle cx="238" cy="70" r="6" fill="#FFDDA3" stroke="#3a3450" stroke-width="1.500"/>' +
      '<path d="m124 20 16 5-16 5 4-5z" fill="#3a3450"/>', '0 0 260 90') }),
    el('div', { class: 'route-labels' }, [el('span', { text: CONFIG.places.home.country }), el('span', { text: CONFIG.places.away.city })]),
    el('p', { class: 'hand big', text: SB.opening }),
  ]),
  blank: () => el('div', { class: 'face-inner page closing blank' }, [el('div', { class: 'sticker s3', html: STICKERS.star })]),
  closingLeft: () => el('div', { class: 'face-inner page closing last' }, [el('i', { class: 'tiny-star a', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` }), el('i', { class: 'tiny-star b', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${STAR4}</svg>` }), el('h3', { text: SB.closing.title }), el('p', { class: 'hand big', text: SB.closing.text }), el('p', { class: 'together', text: SB.closing.together })]),
  closingRight: () => el('div', { class: 'face-inner page closing last' }, [
    el('figure', { class: 'snap waiting' }, [el('div', { class: 'snap-img' }, [el('p', { class: 'hand', text: SB.closing.frame })]), el('figcaption'), tape('t-c')]),
    el('div', { class: 'pass blank-pass', 'aria-hidden': 'true' }, [el('span', { class: 'pass-stub', html: PLANE }), el('span', { class: 'pass-main' }, [el('u'), el('u'), el('u')])]),
    el('div', { class: 'glow-heart', 'aria-hidden': 'true', html: `<svg viewBox="0 0 32 32">${HEART}</svg>` }),
  ]),
  back: () => el('div', { class: 'face-inner cover back-cover' }, [el('p', { class: 'back-mark', text: SB.cover.back })]),
};

/* Every page of the book in reading order. Spreads always start on a left-hand page. */
function buildFaces(phone) {
  const list = [
    { key: 'cover', node: FIXED.cover(), label: 'Cover' },
    { key: 'inside', node: FIXED.inside(), label: 'Inside cover' },
    { key: 'title', node: FIXED.title(), label: SB.title },
  ];
  const onLeft = () => list.length % 2 === 1;
  const fill = () => { if (!onLeft()) list.push({ key: 'blank', node: FIXED.blank(), label: '' }); };
  for (const m of TIMELINE) {
    const face = (node) => ({ key: 'memory', memory: m, node, label: m.title });
    if (phone) list.push(face((PHONE[m.layout] || PHONE.plain)(m)));
    else if (m.size === 'page') list.push(face((SINGLE[m.layout] || SINGLE.adventure)(m)));
    else { fill(); (SPREAD[m.layout] || SPREAD.adventure)(m).forEach((n) => list.push(face(n))); }
  }
  if (!phone) fill();
  // which side of the binding each page falls on, so its margins can clear the rings
  list.forEach((f, i) => f.node.classList.add(i % 2 ? 'on-left' : 'on-right'));
  list.push({ key: 'closing', node: FIXED.closingLeft(), label: SB.closing.title }, { key: 'closing', node: FIXED.closingRight(), label: SB.closing.title }, { key: 'back', node: FIXED.back(), label: 'Back cover' });
  return list;
}

/* ── Photo and video viewer ───────────────────────────────────────────────── */
function createViewer(overlay) {
  let list = [], at = 0, from = null;
  const img = el('img', { alt: '' }), video = el('video', { controls: '', playsinline: '', preload: 'metadata', hidden: true }), cap = el('p', { class: 'hand' }), count = el('span', { class: 'v-count' });
  const node = el('div', { class: 'viewer', hidden: true, role: 'dialog', 'aria-label': 'Photos and videos' }, [
    el('figure', { class: 'v-frame' }, [img, video, cap]),
    el('div', { class: 'v-nav' }, [el('button', { class: 'btn ghost small', text: 'Previous', onclick: () => step(-1) }), count, el('button', { class: 'btn ghost small', text: 'Next', onclick: () => step(1) }), el('button', { class: 'btn ghost small v-close', text: 'Close', onclick: () => close() })]),
  ]);
  overlay.append(node);
  // Nothing plays until play is pressed. The site's own sound steps back while a video is running.
  video.addEventListener('play', () => audio.hush(true));
  ['pause', 'ended', 'emptied'].forEach((e) => video.addEventListener(e, () => audio.hush(false)));
  video.addEventListener('error', () => { if (video.hasAttribute('src')) cap.textContent = "This video couldn't be played here."; });
  const quiet = () => { video.pause(); if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); } audio.hush(false); };
  const show = () => {
    const p = list[at], film = isVideo(p);
    quiet();
    img.hidden = film; video.hidden = !film;
    if (film) {
      video.style.setProperty('--shape', p.w && p.h ? p.w / p.h : 16 / 9);
      if (p.poster || p.small) video.poster = p.poster || p.small; else video.removeAttribute('poster');
      video.setAttribute('aria-label', p.words); video.src = p.src;
    } else { img.src = p.src; img.alt = p.words; }
    cap.textContent = p.caption || ''; count.textContent = `${at + 1} of ${list.length}`; node.classList.toggle('alone', list.length < 2);
  };
  img.onerror = () => { if (node.hidden || img.hidden) return; list.splice(at, 1); if (!list.length) return close(); at %= list.length; show(); };      // skip files that aren't there
  const step = (d) => { at = (at + d + list.length) % list.length; show(); };
  function close() { quiet(); node.hidden = true; from && from.focus({ preventScroll: true }); }
  return {
    get isOpen() { return !node.hidden; }, step, close,
    open(fig) {
      const m = TIMELINE.find((q) => q.id === fig.dataset.memory), src = m.photos[+fig.dataset.index].src;
      from = fig; list = m.photos.map((p, i) => ({ ...p, words: describe(m, p, i) })).filter((p) => p.src); at = Math.max(0, list.findIndex((p) => p.src === src));
      show(); node.hidden = false; (video.hidden ? node.querySelector('.v-close') : video).focus({ preventScroll: true });      // so the space bar plays it
    },
  };
}

/* ── The book ─────────────────────────────────────────────────────────────── */
export function createScrapbook({ onProgress, onClose }) {
  const overlay = $('#book'), stage = $('#book-stage'), posEl = $('#book-pos');
  const prev = $('#book-prev'), next = $('#book-next'), bar = $('#book-progress');
  const viewer = createViewer(overlay), table = createMemoryDesk(overlay);
  let mode = null, list = [], leaves = [], sheets = [], p = 0, count = 0, built = false, turning = 0, popTimer = 0, clockTimer = 0, leafTimer = 0, closing = 0, kept = null;
  let body;                                                  // the physical book, made on first opening; null without WebGL
  const lastPage = () => (mode === 'spread' ? count : count - 1);
  const stateAt = (n) => (n === 0 ? 'front' : n === lastPage() ? 'back' : 'open');
  const pops = [];                                          // one small renderer per page side, made on first use

  const wantMode = () => {
    const w = window.innerWidth, shape = w / window.innerHeight;
    return shape < 0.85 || (w < 820 && shape < 1.05) ? 'phone' : w < 820 || shape < 1.05 ? 'single' : 'spread';
  };

  function build() {
    if (body === undefined) { body = createLoveBook(stage); stage.classList.toggle('flat', !body); }
    mode = wantMode();
    stage.innerHTML = '';
    stage.dataset.mode = overlay.dataset.layout = mode;
    delete stage.dataset.state;
    list = buildFaces(mode === 'phone');
    leaves = []; sheets = [];
    if (mode === 'spread') {
      const book = el('div', { class: 'book3d' });
      count = list.length / 2;
      for (let i = 0; i < count; i++) {
        const front = list[i * 2], backF = list[i * 2 + 1];
        const hard = i === 0 || i === count - 1;
        const leaf = el('div', { class: `leaf${hard ? ' hard' : ''}` }, [
          el('div', { class: 'face front' }, [front.node, el('span', { class: 'shade' })]),
          el('div', { class: 'face back' }, [backF.node, el('span', { class: 'shade' })]),
        ]);
        book.append(leaf); leaves.push(leaf);
      }
      stage.append(book);
      p = Math.min(p, count);
    } else {
      const pile = el('div', { class: 'pile' });
      count = list.length;
      list.forEach((f, i) => {
        const sheet = el('div', { class: `sheet${f.key === 'cover' || f.key === 'back' ? ' hard' : ''}`, style: `z-index:${count - i}` }, [f.node, el('span', { class: 'shade' })]);
        if (mode === 'phone' && f.memory) {                   // a small arrow while there is more of the page below
          sheet.append(el('span', { class: 'below', 'aria-hidden': 'true', html: svg('<path d="m5.500 9 6.500 6.500L18.500 9" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 24 24') }));
          f.node.addEventListener('scroll', () => foot(sheet), { passive: true });
        }
        pile.append(sheet); sheets.push(sheet);
      });
      stage.append(pile);
      p = Math.min(p, count - 1);
    }
    if (body) { stage.classList.remove('reading'); body.build(mode); }
    built = true;
    layout(false);
  }

  /* Phones: the arrow shows until the reader starts to scroll. */
  function foot(sheet) { const n = sheet.querySelector('.pocket'); if (n) sheet.classList.toggle('ended', n.scrollTop > 40 || n.scrollHeight - n.clientHeight < 28); }

  /* Only pages near the open one need drawing; the rest just hold their place in the pile. */
  function cull() {
    if (mode === 'spread') leaves.forEach((leaf, i) => { leaf.style.visibility = Math.abs(i - p + 0.5) < 2.6 ? '' : 'hidden'; });
    else sheets.forEach((s, i) => { s.style.visibility = Math.abs(i - p) < 2.5 ? '' : 'hidden'; });
    if (mode === 'phone') sheets.forEach((s, i) => {
      if (Math.abs(i - p) < 2) s.querySelectorAll('.snap').forEach((f) => f.load?.());      // pictures arrive one page ahead of the reader
      if (i !== p && !s.classList.contains('turning')) s.querySelector('.pocket')?.scrollTo(0, 0);
      foot(s);
    });
  }

  /* which faces are showing for the current position */
  function visibleFaces() {
    if (mode === 'spread') return [list[p * 2 - 1], list[p * 2]].filter(Boolean);
    return [list[p]];
  }

  function arrange(state) {
    if (mode === 'spread') {
      stage.querySelector('.book3d').dataset.state = state;
      leaves.forEach((leaf, i) => {
        const flipped = i < p;
        leaf.classList.toggle('flipped', flipped);
        if (!leaf.classList.contains('turning')) leaf.style.zIndex = flipped ? i + 1 : count - i;
        leaf.style.setProperty('--lift', `${(flipped ? i : count - i) * 0.3}px`);
        // only the visible faces should be reachable by keyboard or screen reader
        leaf.querySelector('.front').toggleAttribute('inert', i !== p);
        leaf.querySelector('.back').toggleAttribute('inert', i !== p - 1);
      });
    } else {
      sheets.forEach((s, i) => { s.classList.toggle('turned', i < p); s.toggleAttribute('inert', i !== p); });
    }
  }

  function layout(animate = true) {
    const state = stateAt(p), leaving = body && state !== 'open' && stage.classList.contains('reading');
    // when the book is about to close, let the words fade before the leaves underneath are rearranged
    clearTimeout(leafTimer);
    if (leaving && animate) leafTimer = setTimeout(() => arrange(state), 260); else arrange(state);
    if (body) {
      if (state !== 'open') stage.classList.remove('reading');
      if (state === stage.dataset.state && !body.busy) body.turn(p / lastPage());
      else if (state !== stage.dataset.state) body.show(state, p / lastPage(), { animate, then: () => { if (stateAt(p) === 'open') stage.classList.add('reading'); } });
      stage.dataset.state = state;
    }
    cull();
    const shown = visibleFaces(), last = mode === 'spread' ? count : count - 1;
    const here = [...new Set(shown.filter((f) => f.memory).map((f) => f.memory))];
    const label = here.length ? here.map((m) => m.title.replace(/\.$/, '')).join(' / ') : shown[shown.length - 1].label.replace(/\.$/, '');
    const nums = here.map((m) => TIMELINE.indexOf(m) + 1);
    posEl.replaceChildren(el('span', { class: 'pos-title', text: label }), el('span', { class: 'pos-count', text: nums.length ? `Memor${nums.length > 1 ? 'ies' : 'y'} ${nums.join(' and ')} of ${TIMELINE.length}` : `${TIMELINE.length} memories` }));
    prev.disabled = p === 0;
    next.disabled = p === last;

    // reading progress, saved by memory id
    here.forEach((m) => { store.state.memoriesSeen[m.id] = true; });
    store.save();
    bar.replaceChildren(...TIMELINE.map((m) => el('i', { class: (store.state.memoriesSeen[m.id] ? 'seen' : '') + (here.includes(m) ? ' here' : '') })));
    onProgress && onProgress();

    // let the open pages know they are open, for the few that have an entrance
    list.forEach((f) => f.node.classList.toggle('shown', shown.includes(f)));
    tickClocks(stage);

    // pop-ups: a spread may have one on each side
    clearTimeout(popTimer);
    const slots = shown.flatMap((f) => [...f.node.querySelectorAll('.diorama-slot')]);
    const start = () => slots.forEach((slot, i) => {
      if (pops[i] === undefined) pops[i] = createDioramas();
      if (pops[i]) { pops[i].open(slot, slot.dataset.diorama); slot.classList.add('up'); } else if (!slot.classList.contains('flat')) { slot.classList.add('flat'); slot.insertAdjacentHTML('afterbegin', POPUP_FLAT[slot.dataset.diorama] || ''); }
    });
    if (mode === 'phone') return watch(slots, start, animate);
    if (!slots.length || (animate && !motion.reduced)) closePopup();
    if (slots.length) { pops.slice(slots.length).forEach((d) => d && d.stop()); if (animate && !motion.reduced) popTimer = setTimeout(start, mode === 'spread' ? 650 : 380); else start(); }
  }
  /* On a phone's long page each scene unfolds as it scrolls into view and rests once it has gone. */
  let seen = null, watching = null;
  function watch(slots, start, animate) {
    if (seen && slots[0] === watching) return;                // already watching this page
    closePopup();
    if (!slots.length) return;
    watching = slots[0];
    popTimer = setTimeout(() => {
      seen = new IntersectionObserver((all) => all.forEach(({ target: slot, isIntersecting, intersectionRatio }) => {
        const i = slots.indexOf(slot), up = slot.classList.contains('up');
        if (!up && intersectionRatio > 0.3) {
          if (pops[i] === undefined) pops[i] = createDioramas();
          if (pops[i]) { pops[i].open(slot, slot.dataset.diorama); slot.classList.add('up'); } else start();
        } else if (up && !isIntersecting) { pops[i].stop(); slot.classList.remove('up'); }
      }), { root: slots[0].closest('.pocket'), threshold: [0, 0.35] });
      slots.forEach((s) => seen.observe(s));
    }, animate && !motion.reduced ? 380 : 0);
  }
  function closePopup() {
    clearTimeout(popTimer); seen?.disconnect(); seen = null;
    pops.forEach((d) => d && d.stop());
    stage.querySelectorAll('.diorama-slot.up').forEach((n) => n.classList.remove('up'));
  }

  function go(d) {
    const max = mode === 'spread' ? count : count - 1;
    const np = Math.max(0, Math.min(max, p + d));
    if (np === p) return;
    if (viewer.isOpen) viewer.close();
    if (body) body.finish();                                  // a second press skips ahead rather than queueing
    const moving = body && stateAt(np) !== stateAt(p);        // the cover itself is what turns
    const turningEl = moving ? null : mode === 'spread' ? leaves[d > 0 ? p : np] : sheets[d > 0 ? p : np];
    p = np;
    audio.play('page');
    if (turningEl) {
      turningEl.classList.add('turning');
      turningEl.style.zIndex = 200; turningEl.style.visibility = '';
      const id = ++turning;
      setTimeout(() => { turningEl.classList.remove('turning'); if (id === turning) layout(false); }, motion.reduced ? 50 : 1150);
    }
    layout();
    // keep the keys working after a click, or when the focused control was on the page just turned
    const f = document.activeElement;
    if (!overlay.contains(f) || f.disabled || f.closest('[inert]')) overlay.focus({ preventScroll: true });
    if (turningEl) turningEl.style.zIndex = 200;
    session.publish('scrapbook:page', { position: p });
  }

  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  $('#book-close').addEventListener('click', () => onClose && onClose());
  overlay.addEventListener('keydown', (e) => {
    if (viewer.isOpen) {                                    // the viewer takes the keys while it is up
      if (document.fullscreenElement || (e.target.tagName === 'VIDEO' && e.key !== 'Escape')) { e.stopPropagation(); return; }      // a video's own keys: play, seek, volume
      if (e.key === 'Escape') viewer.close(); else if (e.key === 'ArrowRight') viewer.step(1); else if (e.key === 'ArrowLeft') viewer.step(-1); else return;
      e.preventDefault(); e.stopPropagation(); return;
    }
    const fig = e.target.closest && e.target.closest('.snap[data-real]');
    if (fig && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); viewer.open(fig); return; }
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
  });
  // click a page to turn it; swipe on touch
  let sx = null, sy = 0;
  stage.addEventListener('pointerdown', (e) => { sx = e.isPrimary ? e.clientX : null; sy = e.clientY; });
  stage.addEventListener('pointercancel', () => { sx = null; });      // the page is being scrolled, not turned
  stage.addEventListener('pointerup', (e) => {
    if (sx == null || e.target.closest('.diorama-canvas, button')) { sx = null; return; }
    const dx = e.clientX - sx, dy = Math.abs(e.clientY - sy); sx = null;
    if (mode === 'phone' && dy > Math.max(10, Math.abs(dx) * 0.8)) return;
    if (Math.abs(dx) > 44) return go(dx < 0 ? 1 : -1);
    if (Math.abs(dx) < 8) {
      const fig = e.target.closest('.snap[data-real]');
      if (fig) return viewer.open(fig);
      if (mode === 'phone' && stateAt(p) === 'open') return;  // a tap while reading does nothing; swipe or use the buttons
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (p === 0) go(1); else if (p === lastPage()) go(-1); else if (mode === 'spread') go(x > 0.5 ? 1 : -1);
      else go(x > 0.35 ? 1 : -1);
    }
  });
  let rt;
  window.addEventListener('resize', () => {
    if (overlay.hidden || !built) return;
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (document.fullscreenElement) return;               // a video filling the screen; leaving it comes back here
      if (wantMode() !== mode) {
        // keep the reader on the same page across layouts
        const was = mode, shown = visibleFaces(), here = shown.find((f) => kept && f.memory === kept) || shown[0], shut = stateAt(p);
        kept = here?.memory;                                   // a spread can show two memories: remember which one it was
        p = mode === 'spread' ? Math.max(0, p * 2 - 1) : Math.ceil(p / 2);
        closePopup();
        build();
        if (was === 'phone' || mode === 'phone') {            // a phone has fewer pages, so find the same one again
          const i = shut === 'front' ? 0 : shut === 'back' ? list.length - 1 : Math.max(1, list.findIndex((f) => (here.memory ? f.memory === here.memory : f.key === here.key)));
          p = mode === 'spread' ? Math.ceil(i / 2) : i; layout(false);
        }
      } else { if (body) { body.finish(); body.resize(); body.show(stateAt(p), p / lastPage(), { animate: false }); } layout(false); }
      table.lay(mode, stage);
    }, 180);
  });

  return {
    open() {
      clearTimeout(closing); overlay.hidden = false; p = 0; kept = null;                       // the cover, every time
      clearInterval(clockTimer); clockTimer = setInterval(() => tickClocks(stage), 5000);
      if (!built || wantMode() !== mode) build(); else { if (body) { body.resize(); body.show(stateAt(p), p / lastPage(), { animate: false }); } layout(false); }
      requestAnimationFrame(() => overlay.classList.add('show'));
      setTimeout(() => { if (!overlay.hidden) table.lay(mode, stage); }, 60);
      setTimeout(() => next.focus({ preventScroll: true }), 300);
    },
    close() {
      overlay.classList.remove('show');
      closePopup(); clearInterval(clockTimer); if (viewer.isOpen) viewer.close();
      closing = setTimeout(() => { overlay.hidden = true; if (body) body.sleep(); }, 400);
    },
    go,
    get isOpen() { return !overlay.hidden; },
    get position() { return p; },
    get mode() { return mode; },
    get body() { return body; },
    get desk() { return table.placed; },
  };
}
