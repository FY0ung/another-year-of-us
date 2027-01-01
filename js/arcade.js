// What connects Star Hop with the computer in the gaming room: the picture on the monitor, the keys and buttons of the game, and its cards. The game itself is js/star-hop.js.
// It has no renderer and no loop of its own: js/main.js calls screen() while the game is only on the monitor, and frame() while it is being played.
import * as THREE from 'three';
import { clamp, el } from './util.js';
import { createWalkKeys } from './walk-keys.js';
import { createStarHop } from './star-hop.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  out: '<path d="M12.500 4.500H8A2.500 2.500 0 0 0 5.500 7v10A2.500 2.500 0 0 0 8 19.500h4.500"/><path d="M10.500 12H20M16.500 8.500 20 12l-3.500 3.500"/>',
  pause: '<path d="M8.500 6v12M15.500 6v12"/>', jump: '<path d="M6 13.500 12 7.500l6 6"/><path d="M6 18.500l6-6 6 6"/>',
  star: '<path d="M12 3.200l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 16.800 6.700 19.700l1.100-6L3.400 9.500l6-.8z"/>',
};
const AWAY = 0.4;                                             // how far from the glass the view stops before it goes through
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* `spare()` resolves in a quiet moment, `monitor` is the one of js/gaming-room.js, `best` remembers the quickest game, `leave()` is called by the Exit buttons. */
export async function createArcade({ renderer, Q, environment, spare, monitor, figures, sound, calm, touch, best, leave }) {
  const sheet = el('link', { rel: 'stylesheet', href: 'css/star-hop.css' }), styled = new Promise((r) => { sheet.onload = sheet.onerror = r; }); document.head.append(sheet);
  const steps = createStarHop({ Q, environment, sound }); let step = null; while (!(step = steps.next()).done) await spare();
  const game = step.value, { scene, eye, run } = game, type = THREE.HalfFloatType;
  const glass = new THREE.WebGLRenderTarget(...(Q.mobile ? [768, 432] : [1280, 720]), { type, samples: Q.msaa });

  /* Shaders and shapes go to the graphics card a few at a time, so that neither the monitor nor the game begins with a stutter. The two of them are lit differently in there. */
  await spare(); {
    const shades = new Map(), meshes = [], made = [], drawn = (o) => o.isMesh || o.isPoints || o.isSprite;
    for (const root of [scene, ...figures]) root.traverse((o) => { if (!drawn(o)) return; if (root === scene) meshes.push(o); shades.set(o.material.uuid + o.receiveShadow + !!o.isInstancedMesh + !!o.geometry.morphAttributes.position, o); });
    const into = (work) => { const before = renderer.getRenderTarget(); renderer.setRenderTarget(glass); try { return work(); } finally { renderer.setRenderTarget(before); } };
    for (const o of shades.values()) { const kept = o.children; o.children = []; made.push(into(() => renderer.compileAsync(o, eye, scene))); o.children = kept; await spare(); }
    await Promise.race([Promise.all(made), new Promise((r) => setTimeout(r, 8000))]).catch(() => {});
    const was = meshes.map((o) => [o.layers.mask, o.frustumCulled]);
    for (let i = 0; i < meshes.length; i += 5) { meshes.forEach((o, n) => { o.layers.mask = n >= i && n < i + 5 ? 1 : 0; o.frustumCulled = false; }); into(() => renderer.render(scene, eye)); meshes.forEach((o, n) => { [o.layers.mask, o.frustumCulled] = was[n]; }); await spare(); }
  }
  await styled;

  /* ── Buttons and cards ──────────────────────────────────────────────────── */
  const exit = el('button', { class: 'btn g-exit', html: svg(ICON.out) + '<span>Exit Game</span>' }), halt = el('button', { class: 'round g-pause', 'aria-label': 'Pause', html: svg(ICON.pause) });
  const count = el('span', { class: 'g-count' }), tile = el('div', { class: 'g-stars', role: 'status' }, [el('span', { class: 'g-star', html: svg(ICON.star) }), count]);
  const word = el('p', { class: 'g-say', role: 'status' }), nub = el('i'), stick = el('div', { class: 'g-stick', 'aria-hidden': 'true' }, [nub]), hop = el('button', { class: 'g-jump', 'aria-label': 'Jump', html: svg(ICON.jump) });
  const title = el('h2', { id: 'g-title' }), text = el('p', { class: 'g-text' }), note = el('p', { class: 'g-note' }), go = el('button', { class: 'btn primary' }), again = el('button', { class: 'btn', text: 'Start Again' }), out = el('button', { class: 'btn', text: 'Exit Game' });
  const card = el('div', { class: 'paper g-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-title', hidden: true }, [el('p', { class: 'eyebrow g-eyebrow', text: 'Star Hop' }), title, text, note, el('div', { class: 'g-row' }, [go, again, out])]);
  const ui = el('div', { id: 'game', class: touch ? 'touch' : '', hidden: true }, [exit, tile, halt, word, stick, hop, card]), glow = el('div', { id: 'portal', 'aria-hidden': 'true' }); document.body.append(ui, glow);

  let on = false, sayTimer = 0, cardTimer = 0;
  const say = (html, seconds = 3) => { clearTimeout(sayTimer); word.innerHTML = html; word.classList.add('show'); sayTimer = setTimeout(() => word.classList.remove('show'), seconds * 1000); };
  const tally = () => { count.textContent = `${run.count} / ${run.total}`; tile.setAttribute('aria-label', `${run.count} of ${run.total} stars`); tile.classList.toggle('all', run.ready); };
  function show(kind) {
    const won = kind === 'won', time = run.time; title.textContent = won ? 'You caught every star!' : 'A little rest'; text.textContent = won ? `${clock(time)} on the clock, ${run.falls === 0 ? 'and not one tumble' : run.falls === 1 ? 'with one little tumble' : `with ${run.falls} little tumbles`}.` : `${run.count} of ${run.total} stars so far. They will wait for you.`;
    const before = best.get(); if (won && (!before || time < before)) best.set(time); note.textContent = won ? (before && time >= before ? `Your quickest so far: ${clock(before)}` : 'Your quickest game yet.') : touch ? 'Drag on the left to move, tap the arrow to jump.' : 'W A S D or the arrow keys to move, Space to jump.';
    go.textContent = won ? 'Play Again' : 'Keep Playing'; again.hidden = won; out.textContent = won ? 'Back to Our Room' : 'Exit Game'; card.hidden = false; card.classList.toggle('won', won); ui.classList.add('resting'); for (const b of [exit, halt]) b.tabIndex = -1; go.focus({ preventScroll: true });
  }
  function close() { clearTimeout(cardTimer); card.hidden = true; ui.classList.remove('resting'); for (const b of [exit, halt]) b.tabIndex = 0; if (ui.contains(document.activeElement)) document.activeElement.blur(); }
  const pause = () => { if (!on || game.mode !== 'playing') return; letGo(); game.pause(true); show('paused'); };
  const welcome = () => { tally(); say(touch ? `Catch all <b>${run.total} stars</b>, then hop to the big one` : `<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to move, <kbd>Space</kbd> to jump. Catch all <b>${run.total} stars</b>`, 6); };
  const restart = () => { close(); letGo(); game.restart(); welcome(); };
  game.on((what, more) => {
    if (!on) return; if (what === 'star') { tally(); tile.classList.remove('pop'); void tile.offsetWidth; tile.classList.add('pop'); }
    if (what === 'ready') say('Every star is yours. Now hop to the <b>big star</b> at the end', 5); if (what === 'nearly') say(`The big star is still asleep: <b>${more} more</b> to find`, 3.5); if (what === 'check' && !run.ready) say('You will come back here if you fall', 2.4);
    if (what === 'win') { letGo(); word.classList.remove('show'); cardTimer = setTimeout(() => on && show('won'), 2900); }
  });
  go.addEventListener('click', () => { if (game.mode === 'won') restart(); else { close(); game.pause(false); } });
  again.addEventListener('click', restart); out.addEventListener('click', () => on && leave()); exit.addEventListener('click', () => on && leave()); halt.addEventListener('click', pause);

  /* ── Keys, and fingers ──────────────────────────────────────────────────── */
  const ways = createWalkKeys(() => on && game.mode === 'playing'), finger = { id: null, side: 0, near: 0 };
  const push = (e) => { const r = stick.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.36), l = Math.max(1, Math.hypot(x, y)); finger.side = x / l; finger.near = y / l; if (Math.hypot(x, y) < 0.18) finger.side = finger.near = 0; nub.style.translate = `${finger.side * r.width * 0.27}px ${finger.near * r.height * 0.27}px`; };
  const lift = () => { Object.assign(finger, { id: null, side: 0, near: 0 }); nub.style.translate = ''; };
  function letGo() { ways.clear(); lift(); game.jump(false); }
  stick.addEventListener('pointerdown', (e) => { finger.id = e.pointerId; stick.setPointerCapture(e.pointerId); push(e); }); stick.addEventListener('pointermove', (e) => { if (e.pointerId === finger.id) push(e); }); for (const end of ['pointerup', 'pointercancel']) stick.addEventListener(end, (e) => { if (e.pointerId === finger.id) lift(); });
  hop.addEventListener('pointerdown', (e) => { e.preventDefault(); game.jump(true); }); for (const end of ['pointerup', 'pointercancel', 'pointerleave']) hop.addEventListener(end, () => game.jump(false));
  // these come before everything else on the page, so that no key of the game does something in the house as well
  const mine = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('keydown', (e) => {
    if (!on || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!card.hidden) {
      if (e.key === 'Escape' || e.code === 'KeyP') { mine(e); if (game.mode === 'paused' && !e.repeat) go.click(); }
      else if (e.key === 'Tab') { const all = [go, again, out].filter((b) => !b.hidden), i = all.indexOf(document.activeElement); mine(e); all[(i + (e.shiftKey ? all.length - 1 : 1)) % all.length].focus(); }
      return;
    }
    if (e.code === 'Space') { mine(e); if (!e.repeat) game.jump(true); } else if (e.key === 'Escape' || e.code === 'KeyP') { mine(e); pause(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (on && e.code === 'Space' && card.hidden) { mine(e); game.jump(false); } }, true);
  window.addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  /* ── The picture ────────────────────────────────────────────────────────── */
  const half = (fov) => Math.tan(fov * Math.PI / 360), fovOf = (k) => Math.atan(k) * 360 / Math.PI, away = (lens) => Math.min(AWAY, 0.94 * monitor.w / 2 / (half(lens.fov) * lens.aspect));
  let waited = 0, lit = 0;
  const arcade = {
    scene, eye, game, get on() { return on; },
    /* The place right in front of the monitor: from there its picture is exactly the one the game begins with. */
    front(lens) { const at = (z) => monitor.at.localToWorld(new THREE.Vector3(0, 0, z)); monitor.at.updateWorldMatrix(true, false); return { pos: at(away(lens)), target: at(0), shift: [0, 0] }; },
    /* The game on the monitor, with nobody in it. `near`: 0 in the room, 1 right in front of it. */
    screen(dt, lens, near = 0) {
      waited += dt; lit = Math.min(1, lit + dt * 2.2); monitor.live.visible = true; monitor.live.material.color.setScalar(lit * lit * (1 + near * 0.35)); if (!near && waited < 1 / 22) return;
      game.update(Math.min(waited, 0.1), null, calm()); waited = 0;
      eye.aspect = monitor.w / monitor.h; eye.fov = fovOf(half(game.fovFor(lens.aspect)) * monitor.h / (2 * away(lens) * half(lens.fov))); eye.updateProjectionMatrix(); monitor.live.material.map = glass.texture;
      const before = renderer.getRenderTarget(); renderer.setRenderTarget(glass); renderer.render(scene, eye); renderer.setRenderTarget(before);
    },
    dark() { if (!lit) return; lit = 0; monitor.live.visible = false; },
    glow(k) { glow.style.opacity = k.toFixed(3); },
    resize(aspect) { eye.aspect = aspect; eye.fov = game.fovFor(aspect); eye.updateProjectionMatrix(); game.upright(aspect < 0.85); },
    start(id, fig, nature) { on = true; ui.hidden = false; close(); game.enter(id, fig, nature); welcome(); requestAnimationFrame(() => ui.classList.add('show')); },
    stop() { on = false; clearTimeout(sayTimer); word.classList.remove('show'); letGo(); close(); game.leave(); ui.classList.remove('show'); setTimeout(() => { if (!on) ui.hidden = true; }, 350); },
    frame(dt) { const w = ways.way(); game.update(dt, finger.id !== null ? finger : w, calm()); },
    pause, restart,
  };
  return arcade;
}
