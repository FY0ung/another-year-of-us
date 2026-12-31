// Small shared helpers: math, tweening, event bus, local progress, session seam.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
};

/* Motion preference: the OS setting, overridable from the menu. */
const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const forced = new URLSearchParams(location.search).get('motion');
export const motion = {
  reduced: forced === 'reduced' ? true : forced === 'full' ? false : mq.matches,
};
if (mq.addEventListener && !forced) {
  mq.addEventListener('change', (e) => {
    if (localStorage.getItem('ats.motion') == null) { motion.reduced = e.matches; bus.emit('motion', motion.reduced); }
  });
}

/* Tweens are driven by the render loop so they pause with the tab. */
const tweens = new Set();
export function tween({ duration = 1, delay = 0, easing = ease.inOut, update, complete }) {
  let cancelled = false;
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  const t = {
    time: -delay, duration: Math.max(0.0001, duration), easing, update, complete,
    finish() { tweens.delete(t); if (!cancelled) { complete && complete(); } resolve(!cancelled); },
  };
  tweens.add(t);
  return {
    promise,
    then: (a, b) => promise.then(a, b),
    cancel() { cancelled = true; tweens.delete(t); resolve(false); },
  };
}
export function updateTweens(dt) {
  for (const t of [...tweens]) {
    t.time += dt;
    if (t.time < 0) continue;
    const k = clamp(t.time / t.duration, 0, 1);
    t.update && t.update(t.easing(k), k);
    if (k >= 1) t.finish();
  }
}
export const wait = (seconds) => tween({ duration: seconds, easing: ease.linear });

/* Event bus */
const listeners = new Map();
export const bus = {
  on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => listeners.get(type).delete(fn);
  },
  emit(type, data) {
    const set = listeners.get(type);
    if (set) for (const fn of [...set]) { try { fn(data); } catch (e) { console.error(e); } }
  },
};

/* Local progress. Kept on this device only. */
const KEY = 'ats.progress.v1';
const defaults = () => ({
  introSeen: false,
  discovered: {},            // { booth: true, scrapbook: true, ... }
  memoriesSeen: {},          // { 'memory-id': true }
  fireworks: 0,
  letterOpened: false,
  wishes: [],                // [{ text, style, at }]
  found: {},                 // hidden surprises
  countdownFollows: null,
});
export const store = {
  state: defaults(),
  load() {
    try { Object.assign(this.state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private mode: stay in memory */ }
    return this.state;
  },
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch { /* ignore */ }
  },
  reset() { this.state = defaults(); this.save(); },
};

/* Session seam.
   Everything that would one day be shared between two visitors goes through
   session.publish(). Today it only records locally and notifies this page.
   To add real-time sync later, give `transport` a send() that forwards the
   event, and call session.receive() for events arriving from the other side. */
export const session = {
  transport: null,                                   // e.g. { send(event) { socket.send(JSON.stringify(event)) } }
  publish(type, payload = {}) {
    const event = { type, payload, at: Date.now(), origin: 'local' };
    bus.emit('session:' + type, event);
    if (this.transport) { try { this.transport.send(event); } catch (e) { console.warn('sync transport failed', e); } }
    return event;
  },
  receive(event) { bus.emit('session:' + event.type, { ...event, origin: 'remote' }); },
};

/* DOM helpers */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'style') node.style.cssText = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of [].concat(children)) if (c != null) node.append(c);
  return node;
}

/* Time, with an optional ?now=2026-12-31T16:59:50Z override for testing midnight. */
const nowParam = new URLSearchParams(location.search).get('now');
const offset = nowParam && !Number.isNaN(Date.parse(nowParam)) ? Date.parse(nowParam) - Date.now() : 0;
export const nowMs = () => Date.now() + offset;
