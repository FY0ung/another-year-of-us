// Across the Stars — bootstrap, camera rig, interactions and chapter flow.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from './config.js';
import { $, el, clamp, lerp, rand, ease, tween, updateTweens, wait, motion, bus, store, session } from './util.js';
import * as TX from './textures.js';
import { buildWorld } from './world.js';
import { buildProps } from './props.js';
import { buildCharacters } from './characters.js';
import { PAIR } from './character-looks.js';
import { gardenPlaces, roomPlaces } from './life-places.js';
import { createLife } from './life.js';
import { createWalkKeys, typing } from './walk-keys.js';
import { createDoorways } from './doorways.js';
import { Fireworks, STYLE_NAMES } from './fireworks.js';
import { audio } from './audio.js';
import { createScrapbook } from './scrapbook.js';
import { createLetter } from './letter.js';
import { createClocks } from './clocks.js';
import { createDaylight } from './daylight.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const params = new URLSearchParams(location.search);

/* ── Quality ──────────────────────────────────────────────────────────────── */
const coarse = window.matchMedia('(pointer: coarse)').matches;
const mobile = (coarse && Math.min(innerWidth, innerHeight) < 820) || params.get('quality') === 'low';
const DPR = window.devicePixelRatio || 1;
const Q = mobile
  ? { mobile: true, dpr: Math.min(DPR, 1.5), shadow: 1024, stars: 1500, clouds: 7, grass: 240, fireflies: 14, particles: 10000, density: 0.7, msaa: 0 }
  : { mobile: false, dpr: Math.min(DPR, 1.75), shadow: 2048, stars: 3000, clouds: 11, grass: 560, fireflies: 26, particles: 26000, density: 1, msaa: DPR >= 2 ? 2 : 4 };                     // a Retina pixel grid already does half the smoothing

/* ── DOM ──────────────────────────────────────────────────────────────────── */
const dom = {
  canvas: $('#scene'), veil: $('#veil'), hud: $('#hud'),
  back: $('#back'), dock: $('#dock'), hotspots: $('#hotspots'), hint: $('#hint'), ask: $('#ask'),
  caption: $('#caption'), whisper: $('#whisper'), sky: $('#sky-wishes'), wish: $('#wish'), wishForm: $('#wish-form'),
  wishInput: $('#wish-input'), starWrap: $('#wish-star-wrap'), star: $('#wish-star'), finale: $('#finale'), wishCount: $('#wish-count'),
  sound: $('#sound'), calm: $('#calm'),
};

store.load();
if (params.has('reset')) store.reset();                       // ?reset starts the journey from the beginning
const saved = (() => { try { return localStorage.getItem('ats.motion'); } catch { return null; } })();
if (!params.get('motion') && saved) motion.reduced = saved === 'reduced';

// paper and wood for the CSS surfaces come from the same generators as the 3D world
document.documentElement.style.setProperty('--paper', `url(${TX.paperCanvas(256, { base: '#f8eedf' }).toDataURL('image/jpeg', 0.9)})`);
document.documentElement.style.setProperty('--wood', `url(${TX.woodTexture({ base: '#6f4a33', dark: '#4a3022', light: '#8a6044', planks: 4, seed: 40 }).image.toDataURL('image/jpeg', 0.85)})`);

/* ── Small UI helpers ─────────────────────────────────────────────────────── */
// `wanted` settles races: something hidden before its entrance began must not then appear
const wanted = new WeakMap();
function show(node) { wanted.set(node, true); node.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => { if (wanted.get(node)) node.classList.add('show'); })); }
function hide(node, ms = 400) { wanted.set(node, false); node.classList.remove('show'); setTimeout(() => { if (!node.classList.contains('show')) node.hidden = true; }, ms); }

let capTimer, capShow;
function caption(text, { hold = 0, sub = '' } = {}) {
  clearTimeout(capTimer); clearTimeout(capShow);
  dom.caption.classList.remove('show');
  if (!text) return;
  capShow = setTimeout(() => {
    dom.caption.innerHTML = '';
    dom.caption.append(el('p', { text }));
    if (sub) dom.caption.append(el('p', { class: 'sub', text: sub }));
    dom.caption.classList.add('show');
    if (hold) capTimer = setTimeout(() => dom.caption.classList.remove('show'), hold * 1000);
  }, 350);
}
let whisperTimer;
function whisper(text, seconds = 6.5) {
  clearTimeout(whisperTimer);
  dom.whisper.textContent = text;
  dom.whisper.classList.add('show');
  whisperTimer = setTimeout(() => dom.whisper.classList.remove('show'), seconds * 1000);
}
function veil(on, ms = 220) {
  dom.veil.style.transitionDuration = ms + 'ms';
  dom.veil.classList.toggle('on', on);
  return new Promise((r) => setTimeout(r, ms));
}

// One family: 24px grid, round caps, a single stroke weight set in ui.css.
const ICON = {
  world: '<path d="M3.500 11.500 12 4l8.500 7.500"/><path d="M6 9.800V20h12V9.800"/><path d="M10 20v-4.500a2 2 0 0 1 4 0V20"/>',
  scrapbook: '<rect x="6" y="3.500" width="14.500" height="17" rx="3.200"/><path d="M3.500 8h4.500M3.500 12h4.500M3.500 16h4.500"/><path d="M14.200 15.200c-4.200-2.600-3.200-5.700-1.300-5.700.8 0 1.200.6 1.300 1.200.1-.6.500-1.200 1.300-1.200 1.900 0 2.900 3.100-1.300 5.700z"/>',
  wish: '<path d="M10.500 5.500c1 5 2.800 6.800 7.800 7.800-5 1-6.800 2.800-7.800 7.800-1-5-2.800-6.800-7.800-7.800 5-1 6.800-2.800 7.800-7.800z"/><path d="M18.500 3v4.500M16.200 5.200h4.600"/>',
  letter: '<rect x="3.500" y="5.500" width="17" height="13.500" rx="3.200"/><path d="m4.700 7.500 5.900 5.200a2.100 2.100 0 0 0 2.800 0l5.900-5.200"/>',
};
const CHAPTERS = [
  { id: 'world', label: 'Home' },
  { id: 'scrapbook', label: 'Memory Book' },
  { id: 'wish', label: 'Fireworks and Wishes' },
  { id: 'letter', label: 'Love Letter' },
];

/* ── State ────────────────────────────────────────────────────────────────── */
const state = { mode: 'boot', busy: false, webgl: true, hovered: null };
let renderer, scene, camera, composer, bloom, controls, world, props, couple, life, fw;
let scrapbook, letterUI, clocks, daylight, stage;              // stage: the pass that draws the garden, or the rooms while someone is indoors

/* ── Dock ─────────────────────────────────────────────────────────────────── */
/* The tray is made once and then repainted, so the highlight can slide and focus stays put. */
function buildDock() {
  if (!dom.dock.children.length) {
    dom.dock.append(el('span', { class: 'dock-well', 'aria-hidden': 'true' }));
    for (const ch of CHAPTERS) {
      const btn = el('button', { class: 'dock-btn', 'data-id': ch.id, html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[ch.id]}</svg><span class="tip" aria-hidden="true"></span>` });
      btn.setAttribute('aria-label', ch.label); btn.lastChild.textContent = ch.label;
      btn.addEventListener('click', () => handle(ch.id));
      dom.dock.append(btn);
    }
  }
  const here = currentChapter();
  dom.dock.style.setProperty('--at', CHAPTERS.findIndex((c) => c.id === here));
  for (const btn of dom.dock.querySelectorAll('.dock-btn')) {
    const current = btn.dataset.id === here;
    btn.classList.toggle('current', current);
    if (current) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  }
}
function currentChapter() {
  return { scrapbook: 'scrapbook', wish: 'wish', letter: 'letter' }[state.mode] || 'world';
}

/* ── Boot ─────────────────────────────────────────────────────────────────── */
const loader = window.loader;                                 // the little house on the loading screen, in index.html
loader.step(0.62);
boot().catch((e) => { console.error(e); fallbackMode(e); });

/* Lets the page draw between two heavy steps. The timer keeps a background tab moving. */
const breathe = () => new Promise((r) => { const t = setTimeout(r, 80); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); })); });

async function boot() {
  await Promise.race([
    Promise.all(['600 40px "Caveat"', '500 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"', '600 16px "Nunito Sans"'].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 2500)),
  ]).catch(() => {});

  loader.step(0.66); await breathe();
  clocks = createClocks({ onMidnight });
  scrapbook = createScrapbook({ onProgress: () => {}, onClose: () => goWorld() });
  letterUI = createLetter({ onOpened: onLetterOpened, onClose: () => goWorld() });

  let ok = params.get('webgl') !== 'off';
  if (ok) {
    try { await init3D(); } catch (e) { console.warn('WebGL unavailable:', e); ok = false; }
  }
  if (!ok) return fallbackMode();

  bindUI();
  addThings([...props.interactables, ...people]);
  resize();
  standAtHome();
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]).catch(() => {});
  loader.step(0.95); await breathe();
  renderer.setAnimationLoop(tick);
  await breathe(); await breathe();                           // the first real frame is on screen, behind the loader

  document.body.classList.remove('booting');
  enterWorld();
  if (loader.ready(cottageOnScreen)) daylight.repage();
}

/* The camera's place in front of the cottage, with no flight to get there. */
function standAtHome() {
  stand(view('overview'));
}

/* The little world is ready to be touched before the loading screen has finished fading off it. */
function enterWorld() {
  state.mode = 'world'; document.body.dataset.mode = 'world';
  if (state.webgl) {
    standAtHome();                                            // again, in case the window was turned while things loaded
    camera.position.copy(rig.pos); controls.target.copy(rig.target); controls.enabled = true; controls.update();
    hint(coarse ? 'Drag to look around. Tap the glowing dots, or one of us.' : 'Drag to look around. Click the glowing dots, or one of us.', 7);
  }
  dom.hud.hidden = false; dom.hud.classList.add('show');
  buildDock();
  if (state.webgl) setTimeout(() => readyHouse().catch(() => {}), 600);      // have the rooms ready before someone knocks
}

/* Where the cottage stands in the window, so the loader's little one can settle onto it. */
function cottageOnScreen() {
  updateCamera(0); camera.updateMatrixWorld();
  const [l, r] = [[-2.55, 1.75], [2.55, 0]].map(([x, z]) => { const v = world.cottage.group.localToWorld(V3(x, 0, z)).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
  return { x: (l[0] + r[0]) / 2, y: (l[1] + r[1]) / 2, width: r[0] - l[0] };
}

/* ── No WebGL ─────────────────────────────────────────────────────────────── */
function fallbackMode() {
  state.webgl = false;
  document.body.classList.remove('booting');
  document.body.classList.add('no-webgl');
  loader.ready();
  dom.canvas.hidden = true;
  if (!clocks) clocks = createClocks({ onMidnight });
  if (!scrapbook) scrapbook = createScrapbook({ onClose: () => goWorld() });
  if (!letterUI) letterUI = createLetter({ onOpened: onLetterOpened, onClose: () => goWorld() });
  let last = performance.now();
  const loop = (now) => { updateTweens(Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  bindUI();
  enterWorld();
  show($('#fallback'));
  $('#fallback-ok').addEventListener('click', () => hide($('#fallback')));
}

/* ── 3D setup ─────────────────────────────────────────────────────────────── */
async function init3D() {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('no webgl');
  renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Q.dpr);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 2400);

  // a tiny dim environment so brass and glass have something to reflect
  {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 p; void main(){ float h = normalize(p).y; vec3 c = mix(vec3(0.10,0.13,0.26), vec3(0.02,0.03,0.09), smoothstep(-0.1,0.8,h)); c = mix(c, vec3(0.05,0.07,0.10), smoothstep(0.0,-0.5,h)); gl_FragColor = vec4(c,1.0); }',
    })));
    const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd08a).multiplyScalar(5) });
    [[8, 3, 6, 5], [-9, 2, 4, 4], [2, 7, -8, 3]].forEach(([x, y, z, s]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), warm); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); });
    const cool = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfd0ff).multiplyScalar(3) }));
    cool.position.set(-6, 9, -7); cool.lookAt(0, 0, 0); env.add(cool);
    scene.environment = pmrem.fromScene(env, 0.03).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
  }

  loader.step(0.72); await breathe();
  world = buildWorld(scene, Q);
  loader.step(0.82); await breathe();
  props = buildProps(scene, world, Q);
  couple = buildCharacters(scene);
  props.scenery.objects.push(couple.pair);
  bringToLife();
  loader.step(0.88); await breathe();
  fw = new Fireworks(scene, camera, { max: Q.particles, density: Q.density, lights: 2 });
  fw.onLaunch = (job) => { if (!job.quiet) audio.play('whoosh', { pan: clamp(job.to.x / 10, -0.8, 0.8) }); };
  fw.onBurst = (r) => audio.play('firework', { pan: clamp(r.to.x / 10, -0.8, 0.8), style: r.style });

  const rt = new THREE.WebGLRenderTarget(innerWidth * Q.dpr, innerHeight * Q.dpr, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Q.dpr);
  composer.addPass(stage = new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.48, 0.6, 0.93);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  daylight = createDaylight({ world, scene, bloom, fireworks: fw });

  controls = new OrbitControls(camera, dom.canvas);
  Object.assign(controls, {
    enableDamping: true, dampingFactor: 0.06, enablePan: false, rotateSpeed: 0.42, zoomSpeed: 0.6,
    minDistance: 8.5, maxDistance: 27, minPolarAngle: 0.95, maxPolarAngle: 1.53, minAzimuthAngle: -1.5, maxAzimuthAngle: 1.75, enabled: false,
  });
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

  dom.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); whisper('The 3D view paused. Reload the page to bring the little world back.', 20); });
  window.addEventListener('resize', resize);
  bindPointer();
}

/* One frame of their life, in the garden or in a room. The keys walk whoever is chosen. */
function live(t, dt, calm) {
  const way = walkKeys.way();
  if (way) { doorways.forget(); const [from, to, more] = indoors ? [rig.pos, rig.target, look.yaw] : [camera.position, controls.target, 0], a = Math.atan2(from.x - to.x, from.z - to.z) + more; life.steer(Math.cos(a) * way.side + Math.sin(a) * way.near, -Math.sin(a) * way.side + Math.cos(a) * way.near); }          // as seen from here: W is away from you
  else life.steer(0, 0);
  life.update(t, dt, calm);
  offerDoor();
}
/* Whether the two of them are in the place we are looking at. */
const together = () => state.mode === life.place.name && life.present().length > 0;
/* Resolves as soon as test() is true, after `most` seconds at the latest, and at once if we are wanted somewhere else. */
const until = (test, most) => { const t = tween({ duration: most, easing: ease.linear, update() { if (test() || waiting) t.cancel(); } }); return t.promise; };

/* Standing at a door or a stair: a small key that says so, for the keyboard, the mouse and a finger alike. */
let offered = null;                                           // { ask: what it says, use: what it does }
function offerDoor() {
  const id = together() && !state.busy && !cardOpen() ? doorways.here : null, next = id ? { ask: doorways.door(id).ask, use: () => doorways.use(id) } : together() && !state.busy && !cardOpen() ? offerThing() : null;
  if (next?.ask === offered?.ask) { if (next) offered = next; return; } offered = next;
  if (next) { dom.ask.innerHTML = coarse ? '' : 'Press <kbd>E</kbd> '; dom.ask.append(coarse ? `Tap ${next.ask}` : next.ask); dom.hint.classList.remove('show'); }
  dom.ask.classList.toggle('show', !!next); dom.ask.disabled = !next;
}
/* The same for what stands in a room, once the chosen one is next to it. */
function offerThing() {
  const p = life.people.find((q) => q.id === life.chosen); if (!p || p.moving) return null; const near = (x, z, r) => Math.hypot(p.body.x - x, p.body.z - z) < r, go = (id) => () => handle(id);
  if (p.motion.lying) return p.motion.seat ? { ask: 'to wake up', use: go('bed') } : null; if (player() === p) return { ask: 'to play Star Hop', use: go('play') }; if (!p.motion.standing) return null;
  for (const s of life.place.spots) {
    if (s.kind === 'fridge' && near(s.x, s.z, 0.45)) return p.act?.name === 'snack' ? null : larder.open ? { ask: 'to take a lychee', use: go('lychee') } : { ask: 'to open the fridge', use: go('fridge') };
    if (s.kind === 'seat' && (s.of === 'bed' || s.of === 'gamer') && near(...s.front, 0.4) && life.roomOn(s.of, p.id)) return { ask: s.of === 'bed' ? 'to lie down' : 'to sit down', use: go(s.of) };
  }
  return null;
}

/* ── What they can use in a room ──────────────────────────────────────────── */
/* A seat, the bed, the fridge: whoever is chosen walks there and uses it. With nobody chosen it is whoever is nearer, and on a visit without them they are called in first. `at`: where it was touched. */
async function useThing(id, at = null) {
  if (!together() && !(await callIn())) return; walkKeys.clear(); doorways.forget();
  const spots = life.place.spots.filter((s) => s.of === id || (s.kind === 'fridge' && (id === 'fridge' || id === 'lychee'))); if (!spots.length) return;
  const far = (p) => Math.min(...spots.map((s) => Math.hypot(s.x - p.body.x, s.z - p.body.z)));
  if (!life.chosen) { const all = life.present().filter((p) => !life.onTheWay(p)).sort((a, b) => far(a) - far(b)), who = all.find((p) => !spots[0].of || life.roomOn(id, p.id)) || all[0]; if (!who) return; life.choose(who.id); }
  const p = life.people.find((q) => q.id === life.chosen); if (!p) return;
  if (id === 'fridge' || id === 'lychee') return useFridge(id, p, spots[0]);
  if (p.motion.seat?.lie && p.motion.seat.of === id) return life.wake(p.id);
  if (!life.roomOn(id, p.id)) whisper('That one is taken just now.', 3);
  life.send(at?.x ?? p.body.x, at?.z ?? p.body.z, id);
}
/* They come in by the door of this room that is nearest to where one stands about. */
async function callIn() {
  if (!indoors || state.busy || !life) return false; state.busy = true; const room = state.mode, door = Object.values(places[room].doors)[0];
  paintVeil(); await veil(true, 200); house.scene.add(couple.pair); life.move(places[room], doorways.beyond(door, ['me', 'love'], true)); house.shade(); await breathe(); veil(false, 320); dom.veil.style.backgroundColor = ''; state.busy = false; return true;
}

/* The fridge: its door, how far it is open, and who opened it. */
const larder = { open: false, k: 0, swing: null, who: null, at: null };
function swingFridge(to, duration, easing) { larder.swing?.cancel(); const from = larder.k; larder.swing = tween({ duration, easing, update: (k) => { larder.k = lerp(from, to, k); house.fridge(larder.k); } }); }
function shutFridge(look = true) {
  if (!larder.open) return; larder.open = false; audio.play('door'); nameFridge(); if (motion.reduced) { larder.swing?.cancel(); house.fridge(larder.k = 0); } else swingFridge(0, 0.75, ease.inOut);
  if (look && state.mode === 'kitchen' && !state.busy) flyTo('kitchen', { duration: 1.3 });
}
function nameFridge() { const it = things.find((t) => t.id === 'fridge'), label = larder.open ? 'Close the fridge' : 'The fridge'; if (it) { it.dot.setAttribute('aria-label', label); $('.tag', it.dot).textContent = label; } }
function useFridge(id, p, s) {
  const there = () => Math.hypot(p.body.x - s.x, p.body.z - s.z) < 0.4, then = () => {
    if (!there() || state.mode !== 'kitchen') return;
    if (id === 'lychee' && larder.open) return life.perform(p.id, 'snack', (k) => holdLychee(p, k));
    if (larder.open) return; larder.open = true; larder.who = p; larder.at = s; nameFridge(); audio.play('door'); audio.play('chime');
    if (motion.reduced) { larder.swing?.cancel(); house.fridge(larder.k = 1); } else swingFridge(1, 1.15, (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2);               // a little too far, and back
    life.wait(p.other.id, s.aside, () => larder.open); life.perform(p.id, 'peek', house.larder.look); flyTo({ ...spot(house.rooms.kitchen[portrait() ? 'fridgeTall' : 'fridge']), shift: [0, 0] }, { duration: 1.5 });
  };
  if (id === 'fridge' && larder.open) return shutFridge();
  if (there() && !p.moving && p.motion.standing) return then();
  life.send(s.x, s.z, null, { who: p, face: s.yaw, then });
}
/* A lychee on its way from the bowl to their hands, held up, and then gone. */
const fruit = { a: V3(), b: V3(), c: V3(), who: null };
function holdLychee(p, k) {
  const { treat, group, from } = house.larder, { a, b, c } = fruit; if (!treat.parent) house.scene.add(treat); fruit.who = p; treat.visible = k < 3; if (k >= 3) return; if (k === 0) audio.play('chime');
  const s = Math.sin(p.body.yaw), z = Math.cos(p.body.yaw), both = !p.fig.arms[1].bag; p.motion.hand(0, a); if (both) a.add(p.motion.hand(1, b)).multiplyScalar(0.5); a.x += s * 0.05; a.z += z * 0.05; a.y += 0.045;
  group.localToWorld(b.copy(from)); c.copy(p.eyes); c.x += s * 0.44; c.z += z * 0.44; c.y -= 0.16;
  const t = ease.inOut(clamp(k, 0, 1)), m = ease.inOut(clamp(k - 2, 0, 1)); treat.position.lerpVectors(b, a, t).lerp(c, m); treat.position.y += Math.sin(t * Math.PI) * 0.12; treat.rotation.set(0.3, k * 1.4, 0.2); treat.scale.setScalar(house.larder.size * (1 - m * 0.75));
}
/* Every frame: it shuts by itself once they have walked off, and nothing is left hanging in the air. */
function mindFridge() {
  if (larder.open && !state.busy && (!larder.who.here || Math.hypot(larder.who.body.x - larder.at.x, larder.who.body.z - larder.at.z) > 0.75)) shutFridge();
  if (fruit.who && fruit.who.act?.name !== 'snack') { house.larder.treat.visible = false; fruit.who = null; }
}

/* ── Star Hop, on the computer ────────────────────────────────────────────── */
/* js/arcade.js is fetched and built in spare moments once someone is in the gaming room, so the game is there when they sit down. */
let arcade = null, fetching = null, closeness = 0;
/* Whoever sits at the desk, turned to the screen. */
const player = () => (state.mode === 'gaming' && life?.present().find((p) => p.motion.seated && p.motion.seat?.of === 'gamer')) || null;
const readyGame = () => (fetching ||= import('./arcade.js').then(({ createArcade }) => createArcade({
  renderer, Q, environment: scene.environment, spare, monitor: house.computer, figures: [couple.me.root, couple.love.root], sound: (name, o) => audio.play(name, o), calm: () => motion.reduced, touch: coarse, leave: stopGame,
  best: { get: () => store.state.starHop || 0, set: (s) => { store.state.starHop = s; store.save(); } },
})).then((a) => (arcade = a)).catch((e) => { fetching = null; throw e; }));
function mindComputer(dt) {
  if (state.mode !== 'gaming' && state.mode !== 'starhop') return arcade?.dark();
  if (!arcade) { if (!fetching && !state.busy) readyGame().catch((e) => { console.warn('Star Hop could not be opened:', e); fetching = Promise.reject(e); fetching.catch(() => {}); }); return; }
  if (closeness || player()) arcade.screen(dt, camera, closeness); else arcade.dark();
}
/* Over their shoulder, down to the screen and through it, or back out. `k` from 0 in the room to 1 in front of the glass. */
async function throughScreen(inwards, p) {
  const room = view('gaming'), a = inwards ? { pos: rig.pos.clone(), target: rig.target.clone(), shift: [rig.shiftX, rig.shiftY] } : room, b = arcade.front(camera), d = b.pos.clone().sub(b.target).normalize();
  const over = [b.pos.clone().addScaledVector(d, 2.2).setY(3.0), b.pos.clone().addScaledVector(d, 0.25).setY(2.7)], path = new THREE.CubicBezierCurve3(a.pos, ...over, b.pos);
  const set = (k) => { closeness = Math.max(0.001, k); path.getPoint(k, rig.pos); rig.target.lerpVectors(a.target, b.target, ease.out(Math.min(1, k * 1.25))); rig.shiftX = lerp(a.shift[0], 0, k); rig.shiftY = lerp(a.shift[1], 0, k); applyShift(); p.fig.root.visible = k < 0.84; arcade.glow(clamp((k - 0.72) / 0.28, 0, 1) ** 1.6); };
  rig.flight?.cancel(); rig.flight = tween({ duration: inwards ? 2.3 : 2.0, easing: ease.inOutSine, update: (k) => set(inwards ? k : 1 - k) }); await rig.flight.promise; if (!inwards) { closeness = 0; stand(room); }
}
const clearing = (seconds) => tween({ duration: seconds, easing: ease.inOutSine, update: (k) => arcade.glow(1 - k) }).promise;
async function playGame() {
  const p = player(); if (!p || state.busy) return; state.busy = true; travelling = true; setHover(null); walkKeys.clear(); doorways.forget(); if (life.chosen !== p.id) life.choose(p.id);
  offered = null; dom.ask.classList.remove('show'); dom.ask.disabled = true; dom.hint.classList.remove('show'); caption(''); if (clocks.isOpen) clocks.close(); document.activeElement?.blur?.(); look.toYaw = look.toPitch = 0; const calm = motion.reduced;
  if (!arcade) {
    hurried = true; const word = setTimeout(() => whisper('Starting Star Hop…', 30), 400); try { await readyGame(); } catch { fetching = null; whisper('The computer needs a moment. Please try again later.'); state.busy = travelling = false; return; } finally { clearTimeout(word); hurried = false; if (dom.whisper.textContent === 'Starting Star Hop…') dom.whisper.classList.remove('show'); }
  }
  state.mode = document.body.dataset.mode = 'starhop'; dom.hud.inert = true; audio.play('whoosh'); audio.play('chime');
  if (calm) { paintVeil(); await veil(true); } else await throughScreen(true, p);
  arcade.resize(camera.aspect); stage.scene = arcade.scene; stage.camera = arcade.eye; arcade.start(p.id, p.fig, p.nature); settle = Math.max(settle, 1); state.busy = false;
  if (calm) { stand(arcade.front(camera)); await veil(false, 320); dom.veil.style.backgroundColor = ''; } else await clearing(0.8);
}
async function stopGame() {
  if (!arcade?.on || state.busy) return; state.busy = true; const calm = motion.reduced, p = life.people.find((q) => q.id === arcade.game.player); audio.play('whoosh');
  if (calm) { paintVeil(); await veil(true); } else await tween({ duration: 0.45, easing: ease.inOutSine, update: (k) => arcade.glow(k) }).promise;
  arcade.stop(); stage.scene = house.scene; stage.camera = camera; stand(arcade.front(camera)); closeness = 1; house.shade(); settle = Math.max(settle, 1);
  if (calm) { closeness = 0; stand(view('gaming')); await veil(false, 320); dom.veil.style.backgroundColor = ''; } else await throughScreen(false, p);
  arcade.glow(0); state.mode = 'gaming'; signpost('gaming'); dom.hud.inert = false; travelling = false; state.busy = false; resize();
}
const cardOpen = () => !!document.querySelector('[role="dialog"]:not([hidden])');

/* The two figures get on with their day in the garden. js/life.js decides what they do; this tells it about the world and passes on what it is asked. */
function bringToLife() {
  const moon = world.parts.sky.moon;
  life = createLife({ couple, place: gardenPlaces(world, props), env: {
    viewer: camera.position,
    night: () => world.glow.stars,
    moon: () => (moon.visible && moon.material.opacity > 0.5 && world.glow.stars > 0.4 ? moon.position : null),
    seen: (x, z) => { proj.set(x, life.place.level + 0.1, z).project(camera); const m = dom.dock.getBoundingClientRect(), px = (proj.x + 1) / 2 * innerWidth, py = (1 - proj.y) / 2 * innerHeight; return proj.z < 1 && Math.abs(proj.x) < 0.88 && py < innerHeight - 16 && !(px > m.left - 24 && px < m.right + 24 && py > m.top - 8); },       // and not behind the menu
    playing: () => state.mode === 'starhop',                                                // on the way into the game nothing floats in front of the screen
    free: () => together() && !state.busy,                                                   // while something else is open they stay where they are
  } });
  walkKeys = createWalkKeys(() => together() && !state.busy && !!life.chosen && !cardOpen());
  doorways = createDoorways({ life, until, go: (id) => setMode(doorways.door(id).to, id) });
  places = { world: life.garden, ...roomPlaces() };
  world.updaters.push(live);
  people = life.people.map((p) => ({ id: p.id, person: true, group: null, anchor: p.eyes, label: CONFIG.people[p.id], get modes() { return p.here ? [life.place.name] : []; } }));
  life.onChoose((id) => {
    walkKeys.clear();
    for (const it of people) it.dot?.setAttribute('aria-pressed', String(it.id === id));
    if (id) hint(coarse ? 'Tap the grass to walk there. Tap again to let go.' : 'WASD to move · Click ground to walk', 5, true); else dom.hint.classList.remove('show');
  });
}
let people = [], walkKeys, doorways, places, hintTimer;
function hint(text, seconds, card = false) { clearTimeout(hintTimer); dom.hint.textContent = text; dom.hint.classList.toggle('card', card); dom.hint.classList.add('show'); hintTimer = setTimeout(() => dom.hint.classList.remove('show'), seconds * 1000); }

function resize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight, a = w / h;
  camera.aspect = a;
  camera.fov = indoors ? house.lens(a).fov : a < 1 ? 40 + (1 - a) * 34 : 40;
  camera.near = indoors ? 0.2 : 0.1; camera.far = indoors ? 40 : 2400;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  fw.setViewport(h * renderer.getPixelRatio(), camera.fov);
  world.parts.starsMat.uniforms.uPx.value = renderer.getPixelRatio();
  life.settleAt(a > 1 && h < 500 ? PAIR.sideways : PAIR.at);
  if (indoors && !state.busy) { if (arcade?.on) { arcade.resize(a); stand(arcade.front(camera)); } else stand(view(state.mode)); }
  applyShift();
}

/* ── Camera rig ───────────────────────────────────────────────────────────── */
const rig = { pos: V3(), target: V3(), shiftX: 0, shiftY: 0, par: new THREE.Vector2(), ptr: new THREE.Vector2(), flight: null };
const portrait = () => innerWidth / innerHeight < 0.85;
const pull = () => { const a = innerWidth / innerHeight; return a < 1 ? 1 + (1 - a) * 0.42 : 1; };

function view(name) {
  const A = world.anchors, k = pull();
  const from = (target, offset, shift = [0, 0]) => ({ target: target.clone(), pos: target.clone().add(offset.multiplyScalar(k)), shift });
  switch (name) {
    case 'overview': return from(V3(portrait() ? -0.6 : -0.35, 3.0, 0), V3(portrait() ? 5.2 : 6.1, 1.55, 15.4).multiplyScalar(portrait() ? 1.16 : 1), portrait() ? [0, -0.06] : [0, 0]);
    case 'scrapbook': return from(A.book, A.tableFront.clone().multiplyScalar(1.25).add(V3(0.1, 1.35, 0)));
    case 'letter': return from(A.letter, A.tableFront.clone().multiplyScalar(1.35).add(V3(0.45, 0.55, 0)));
    case 'bench': return from(A.mugs, V3(0.9, 0.75, 2.2), [0, -0.06]);
    case 'doorstep': return { target: A.doorway.clone(), pos: A.doorstep.clone(), shift: [0, 0] };
    case 'porch': { const at = A.cottage.clone().add(V3(0.35, 0.72, 0.9)); return { target: at, pos: at.clone().add(V3(2.7, 1.9, 7.6).multiplyScalar(k)), shift: portrait() ? [0, -0.04] : [0, 0] }; }         // the front door and the steps, for watching someone go in or come out
    case 'living': case 'bedroom': case 'gaming': case 'kitchen': return { ...spot(house.rooms[name][portrait() ? 'tall' : 'home']), shift: [0, innerHeight < 500 ? 0.07 : 0] };       // clear of the menu on a phone held sideways
    case 'wish': return { target: V3(0.6, 8.4, -6.5), pos: V3(1.4, 1.9, 13.5 * k), shift: portrait() ? [0, 0.04] : [0, 0.03] };
    default: return view('overview');
  }
}

/* A room's own view, leaning towards one of its doors: a few steps closer and turned a little, never further than the room itself allows. */
function leaning(room, id) {
  const v = view(room), { stand } = places[room].doors[id], at = V3(stand[0], places[room].level + 1.05, stand[1]), tall = portrait();
  v.pos.lerp(at, 0.13); v.target.lerp(at, tall ? 0.85 : 0.5); return v;
}

/* A place to look from, as js/house.js writes them. */
const spot = ({ pos, target, shift = [0, 0] }) => ({ pos: V3(...pos), target: V3(...target), shift });
function stand(v) { rig.pos.copy(v.pos); rig.target.copy(v.target); [rig.shiftX, rig.shiftY] = v.shift; applyShift(); }

function applyShift() {
  if (!camera) return;
  const w = innerWidth, h = innerHeight;
  if (Math.abs(rig.shiftX) < 0.001 && Math.abs(rig.shiftY) < 0.001) camera.clearViewOffset();
  else camera.setViewOffset(w, h, rig.shiftX * w, rig.shiftY * h, w, h);
}

async function flyTo(name, { duration = 1.9, easing = ease.inOut } = {}) {
  const v = typeof name === 'string' ? view(name) : name;
  if (rig.flight) rig.flight.cancel();
  if (controls.enabled) { rig.pos.copy(camera.position); rig.target.copy(controls.target); }
  controls.enabled = false;
  const p0 = rig.pos.clone(), t0 = rig.target.clone(), sx = rig.shiftX, sy = rig.shiftY;
  const set = (k) => {
    rig.pos.lerpVectors(p0, v.pos, k); rig.target.lerpVectors(t0, v.target, k);
    rig.shiftX = lerp(sx, v.shift[0], k); rig.shiftY = lerp(sy, v.shift[1], k); applyShift();
  };
  if (motion.reduced) { await veil(true); set(1); await wait(0.05); await veil(false, 320); return true; }
  // lift the path a little so long moves arc instead of sliding
  const lift = Math.min(1.6, p0.distanceTo(v.pos) * 0.07);
  rig.flight = tween({ duration, easing, update: (k) => { set(k); rig.pos.y += Math.sin(k * Math.PI) * lift; } });
  return rig.flight.promise;
}

function updateCamera(dt) {
  if (controls.enabled) { controls.update(); return; }
  const focus = !['boot', 'world'].includes(state.mode) && !motion.reduced;
  rig.par.lerp(focus ? rig.ptr : new THREE.Vector2(0, 0), 1 - Math.exp(-dt * 3));
  camera.position.copy(rig.pos);
  camera.lookAt(rig.target);
  if (focus) {
    const d = Math.min(rig.pos.distanceTo(rig.target), 9) * 0.035;
    camera.translateX(rig.par.x * d); camera.translateY(rig.par.y * d * 0.6);
    camera.lookAt(rig.target);
  }
  if (indoors) {                                              // turning on the spot, so the view never leaves the room
    const k = 1 - Math.exp(-dt * (motion.reduced ? 40 : 11));
    look.yaw = lerp(look.yaw, look.toYaw, k); look.pitch = lerp(look.pitch, look.toPitch, k);
    camera.rotateOnWorldAxis(UPWARD, look.yaw); camera.rotateX(look.pitch); camera.updateMatrixWorld();        // now, so the keys drawn over the doors turn with them
    if (gaze || !life.chosen || travelling) following = false; else if (life.stirring) following = true;
    if (following) {                                          // the view turns after whoever is being walked about before they are out of it, which on a narrow screen is soon
      const p = life.people.find((q) => q.id === life.chosen); proj.copy(p.eyes).project(camera); const out = proj.z > 1 ? 1 : Math.abs(proj.x) - (portrait() ? 0.55 : 0.86);
      if (out > 0) turn(Math.sign(proj.x) * (proj.z > 1 ? 1 : -Math.min(1, out * 6 + 0.15)) * dt * 1.3); else if (!life.stirring) following = false;
    }
  }
}
let following = false;
const UPWARD = V3(0, 1, 0), look = { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0 };
function turn(yaw, pitch = 0) {
  const { yaw: y, pitch: p } = house.lens(camera.aspect);
  look.toYaw = clamp(look.toYaw + yaw, -y, y); look.toPitch = clamp(look.toPitch + pitch, -p, p);
}

/* ── Pointer + picking ────────────────────────────────────────────────────── */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let hoverDirty = false, down = null, gaze = null;
const fingers = new Set();                                    // two at once is a pinch, never a tap

const activeItems = () => things.filter((it) => it.hit && !(it.star && !it.star.out) && !(it.when && !it.when()) && (it.modes || (it.mode ? [it.mode] : ['world'])).includes(state.mode));

function aim(x, y) {
  const r = dom.canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function pickAt(x, y) {
  aim(x, y);
  const items = activeItems();
  const hits = ray.intersectObjects(items.map((i) => i.hit), false);
  if (!hits.length) return null;
  // the cottage volume is large; prefer anything smaller sitting in front of or inside it
  const first = items.find((i) => i.hit === hits[0].object);
  const near = first.id === 'cottage' && hits[1] && hits[1].distance - hits[0].distance < 6 ? 1 : 0;
  const item = near ? items.find((i) => i.hit === hits[1].object) : first;
  return state.mode === 'world' && behindScenery(item, hits[near].distance) ? null : item;
}
/* The camera, its table and the telescope do nothing, and should not pass a click on to what stands behind them. */
const solid = (objects) => { const h = ray.intersectObjects(objects, true).find((o) => o.object.visible && o.object.material.visible && o.object.material.depthWrite); return h ? h.distance : Infinity; };
function behindScenery(item, distance) {
  if (solid([props.scenery.stand]) < distance) return true;
  const shield = solid(props.scenery.objects);
  // touch areas are roomier than the things themselves; over the camera or telescope only the thing itself counts
  return shield < Infinity && (shield < distance || !item.group || shield < solid([item.group]));
}
/* Phones pass a tap that lands near a dot on to the dot, and move the click there too; only the press says where the
   finger was. If it was really on the scenery, let it be. */
let press = null;
function strayTap(e, dot) {
  if (!e.detail || !press) return false;                                  // from the keyboard or a screen reader
  const r = dot.getBoundingClientRect(), { x, y } = press;
  if (state.mode !== 'world' || (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) return false;
  aim(x, y);
  return solid([props.scenery.stand, ...props.scenery.objects]) < Infinity;
}

function bindPointer() {
  const c = dom.canvas;
  window.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY }; }, true);
  window.addEventListener('keydown', () => { press = null; }, true);
  window.addEventListener('pointermove', (e) => {
    rig.ptr.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    if (e.pointerType === 'mouse' && e.target === c) { hoverDirty = [e.clientX, e.clientY]; } else if (state.hovered && !e.target.closest?.('.hotspot')) setHover(null);
    if (gaze && e.pointerId === gaze.id && indoors && !state.busy) {        // the room follows the finger
      const rad = camera.fov * Math.PI / 180 / innerHeight;
      turn((e.clientX - gaze.x) * rad, (e.clientY - gaze.y) * rad); gaze.x = e.clientX; gaze.y = e.clientY;
    }
  });
  for (const end of ['pointerup', 'pointercancel']) window.addEventListener(end, (e) => { gaze = null; fingers.delete(e.pointerId); });
  c.addEventListener('pointerdown', (e) => { fingers.add(e.pointerId); down = fingers.size > 1 ? null : { x: e.clientX, y: e.clientY, t: performance.now() }; gaze = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  c.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtm = performance.now() - down.t;
    down = null;
    if (moved > 8 || dtm > 600 || state.busy) return;
    const item = pickAt(e.clientX, e.clientY), someone = personUnder(item, e.clientX, e.clientY, e.pointerType === 'mouse' ? 3 : 14);
    if (someone) handle(someone);
    else if (together() && life.chosen && (!item || item.id === 'cottage' || item.id === 'mugs') && walkTo()) return;       // the mugs stand on the bench: with someone chosen, that is a seat. Their dot still opens the toast
    else if (item?.use && isRoom(state.mode)) { const at = together() ? life.under(ray.ray) : null; useThing(item.id, at?.spot === item.id ? at : null); }
    else if (item) handle(item.id);
    else if (state.mode === 'wish' && e.clientY < innerHeight * 0.72) launchFirework({ to: skyPoint(e.clientX, e.clientY) });
  });
  c.addEventListener('pointerleave', () => setHover(null));
}

/* The figures are found by where they are on the screen, a little generously: they are small, and they move. */
const personAt = (x, y, slack) => { const r = dom.canvas.getBoundingClientRect(); return life.at(camera, x - r.left, y - r.top, r.width, r.height, slack); };
/* In front of the cottage or of a door, someone comes first, unless they are already chosen: then it is the door that is meant. */
function personUnder(item, x, y, slack) {
  if (!together() || (item && item.id !== 'cottage' && !isRoom(state.mode))) return null;
  const id = personAt(x, y, slack); return id && (life.onTheWay(life.people.find((p) => p.id === id)) || (item && isRoom(state.mode) && id === life.chosen)) ? null : id;
}
/* Send whoever is chosen to where the last look (see aim) meets the ground. */
function walkTo() {
  const at = life.under(ray.ray); if (!at) return false;
  if (at.spot === 'fridge') { useThing('fridge'); return true; }
  walkKeys.clear(); doorways.forget(); life.send(at.x, at.z, at.spot); return true;                 // the last thing asked for counts, even with a key still down
}

function setHover(item) {
  if (state.hovered === item) return;
  if (state.hovered && state.hovered.dot) state.hovered.dot.classList.remove('hover');
  state.hovered = item;
  dom.canvas.style.cursor = item ? 'pointer' : '';
  if (item && item.dot) item.dot.classList.add('hover');
}

function updateHover(dt) {
  if (hoverDirty && !state.busy) {
    const item = pickAt(hoverDirty[0], hoverDirty[1]), someone = personUnder(item, hoverDirty[0], hoverDirty[1], 3);
    setHover(someone ? null : item); if (someone) dom.canvas.style.cursor = 'pointer'; else if (!item) dom.canvas.style.cursor = '';
    hoverDirty = false;
  }
  for (const it of things) {
    if (it.glow) {                                            // a door ajar, a warmer stair: the thing itself says it can be used
      const on = state.hovered === it && !state.busy && (it.lit || !motion.reduced) ? 1 : 0, k = Math.abs(on - (it.k || 0)) < 0.004 ? on : lerp(it.k || 0, on, 1 - Math.exp(-dt * 7));
      if (k !== it.k && !travelling) it.glow(it.k = k);
      continue;
    }
    if (!it.group || it.still) continue;
    const on = state.hovered === it && !motion.reduced ? 1 : 0;
    it.k = lerp(it.k || 0, on, 1 - Math.exp(-dt * 9));
    if (it.baseY === undefined) it.baseY = it.group.position.y;
    it.group.scale.setScalar(1 + it.k * 0.06);
    it.group.position.y = it.baseY + it.k * 0.025;
  }
}

/* ── Hotspots: visual cue + keyboard access for every interactive object ──── */
const things = [];                                            // everything that can be touched, in the garden and in the rooms
const CHIP = {
  door: '<path d="M7.500 20V7.500a4.500 4.500 0 0 1 9 0V20"/><path d="M5 20h14"/><path d="M13.500 13v.8"/>',
  out: '<path d="M12.500 4.500H8A2.500 2.500 0 0 0 5.500 7v10A2.500 2.500 0 0 0 8 19.500h4.500"/><path d="M10.500 12H20M16.500 8.500 20 12l-3.500 3.500"/>',
  up: '<path d="M4 20h4.500v-4.500H13V11h4.500V6.500H21"/><path d="M7.500 10.500V4M4.500 7l3-3 3 3"/>',
  play: '<path d="M8.500 5.800v12.400L18.500 12z" fill="currentColor"/>',
  down: '<path d="M20 20h-4.500v-4.500H11V11H6.500V6.500H3"/><path d="M16.500 4v6.500M13.500 7.500l3 3 3-3"/>',
};
function addThings(list) {
  for (const it of list) {
    const chip = CHIP[it.chip];
    const b = el('button', { class: 'hotspot' + (it.subtle || it.chip === 'dot' ? ' subtle' : '') + (it.secret ? ' secret' : '') + (chip ? ' chip' : '') + (it.person ? ' person' : '') + (it.named ? ' named' : ''), 'aria-label': it.label, 'aria-pressed': it.person ? 'false' : null }, [el('span', chip ? { class: 'key', html: `<svg viewBox="0 0 24 24" aria-hidden="true">${chip}</svg>` } : { class: 'ring' }), el('span', { class: 'tag', text: it.label })]);
    b.addEventListener('click', (e) => { if (!strayTap(e, b)) handle(it.id); });
    b.addEventListener('pointerenter', () => { if (!it.secret) setHover(it); });
    b.addEventListener('pointerleave', () => setHover(null));
    if (it.glow) { b.addEventListener('focus', () => { if (b.matches(':focus-visible')) setHover(it); }); b.addEventListener('blur', () => { if (state.hovered === it) setHover(null); }); }
    b.tabIndex = -1; b.disabled = true;
    dom.hotspots.append(b);
    it.dot = b; things.push(it);
  }
}
function removeThings(list) {
  for (const it of list) { if (state.hovered === it) setHover(null); it.dot.remove(); things.splice(things.indexOf(it), 1); }
}
const proj = new THREE.Vector3();
function updateHotspots() {
  const w = innerWidth, h = innerHeight;
  const live = !state.busy && !scrapbook.isOpen && !letterUI.isOpen, placed = [];
  for (const it of things) {
    const modes = it.modes || (it.mode ? [it.mode] : ['world']);
    let vis = live && modes.includes(state.mode) && !(it.star && !it.star.out) && !(it.when && !it.when());
    if (vis) {
      proj.copy(it.anchor).project(camera);
      if (CHIP[it.chip]) { const z = proj.z; if (indoors) overHeads(it, proj); proj.z = z; toEdge(proj, it.dot, placed); }
      vis = proj.z < 1 && Math.abs(proj.x) < 0.96 && proj.y < 0.9 && proj.y > -0.82;
      if (vis) it.dot.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px, 0)`;
    }
    if (it.vis !== vis) { it.vis = vis; it.dot.classList.toggle('on', vis); it.dot.tabIndex = vis ? 0 : -1; it.dot.disabled = !vis; }
  }
}

/* Someone standing in front of a door: its key floats up over their head, not across their face. */
const headAt = new THREE.Vector3();
function overHeads(it, v) {
  let up = 0;
  for (const p of life.people) {
    if (!p.here) continue;
    headAt.copy(p.eyes).project(camera); const { x, y, z } = headAt; if (z > v.z || z < -1) continue;
    const tall = headAt.copy(p.eyes).setY(p.eyes.y + 0.52).project(camera).y - y, wide = tall / camera.aspect;
    if (Math.abs(x - v.x) < wide * 1.15 && v.y > y - tall * 1.3 && v.y < y + tall * 1.25) up = Math.max(up, y + tall * 1.25 - v.y);
  }
  it.lift = motion.reduced ? up : lerp(it.lift || 0, up, 0.16); v.y += it.lift;
}

/* The ways out of a room are never lost: when one is out of view, its key waits at the edge on that side. */
function toEdge(v, dot, placed) {
  if (v.z > 1) v.set(v.x > 0 ? -2 : 2, 0, 0);
  const most = 1 - 60 / innerWidth, off = Math.abs(v.x) > most;
  if (off) v.x = Math.sign(v.x) * most;
  v.y = clamp(v.y, -1 + 250 / innerHeight, 1 - (innerWidth <= 760 ? 290 : 170) / innerHeight);
  for (const q of placed) if (Math.abs(q.x - v.x) * innerWidth < 104 && Math.abs(q.y - v.y) * innerHeight < 104) v.y = q.y - 104 / innerHeight;       // side by side, never on top of each other
  placed.push({ x: v.x, y: v.y });
  if (dot.off !== off) { dot.off = off; dot.classList.toggle('edge', off); }
  dot.classList.toggle('flip', v.x > 0.35);
}

/* ── Chapter flow ─────────────────────────────────────────────────────────── */
const FLIGHT = {
  world: ['overview', { duration: 1.7 }],
  scrapbook: ['scrapbook', { duration: 1.5 }],
  letter: ['letter', { duration: 1.5 }],
  bench: ['bench', { duration: 1.6 }],
  wish: ['wish', { duration: 2.6, easing: ease.inOutSine }],
};
function arrive(at) {
  switch (at) {
    case 'world': controls.target.copy(rig.target); camera.position.copy(rig.pos); controls.enabled = true; controls.update(); break;
    case 'scrapbook': scrapbook.open(); dom.hud.inert = true; break;
    case 'letter': letterUI.open(); dom.hud.inert = true; break;
    case 'living': case 'bedroom': case 'gaming': case 'kitchen': caption(house.rooms[at].name, { hold: 2.4 }); break;
    case 'bench': toast(); break;
    case 'wish': enterWish(); break;
  }
}

let waiting = null, opener = null;                            // the next destination, and the key that opened this one
async function setMode(next, through = null) {                // `through`: the door someone is walking through
  if (state.busy || state.mode === next) return false;
  if (arcade?.on) { await stopGame(); if (state.mode === next) return true; }
  const prev = state.mode, party = life && together() && (isRoom(prev) || through) ? doorways.party() : [];           // who comes along: nobody is left behind in a room, and nobody is fetched from the garden on a visit without them
  state.busy = true;
  setHover(null); if (larder.open) shutFridge(false);
  walkKeys?.clear(); doorways?.forget();
  if (!party.length || !(isRoom(next) || next === 'world')) life?.choose(null);

  // leave
  caption('');
  dom.hint.classList.remove('show');
  if (prev === 'wish') leaveWish();
  if (prev === 'scrapbook') scrapbook.close();
  if (prev === 'letter') letterUI.close();
  dom.hud.inert = false;
  if (clocks.isOpen) clocks.close();
  // someone using the keyboard comes back to the key they pressed
  const active = document.activeElement, keyed = (dom.hotspots.contains(active) || active === dom.back) && active.matches(':focus-visible');
  if (next !== 'world') opener = dom.hud.contains(active) && active.matches(':focus-visible') ? active : null;
  else if (opener) { if (!dom.dock.contains(active)) opener.focus({ preventScroll: true }); opener = null; }

  state.mode = next;
  signpost(next);

  if (state.webgl) {
    if (party.length) await accompany(prev, next, party, through); else if (isRoom(prev) || isRoom(next)) await travel(prev, next); else await flyTo(...FLIGHT[next]);
    if (!waiting) arrive(state.mode);
  } else {
    if (next === 'scrapbook') scrapbook.open();
    if (next === 'letter') letterUI.open();
  }
  state.busy = false;
  if (waiting) { const id = waiting; waiting = null; handle(id); return true; }
  const twin = keyed && ({ bedroom: 'downstairs', gaming: 'lounge', kitchen: 'pantry', living: { bedroom: 'upstairs', gaming: 'gaming', kitchen: 'kitchen' }[prev] || 'exit' }[state.mode] || ( isRoom(prev) && state.mode === 'world' ? 'cottage' : null));
  if (twin) { updateHotspots(); things.find((it) => it.id === twin).dot.focus({ preventScroll: true }); }        // the keyboard comes along through the door
  return true;
}
/* What the page around the scene says about where we are. */
function signpost(at) {
  const label = { living: 'Back to the garden', bedroom: 'Go downstairs', gaming: 'Back to the living room', kitchen: 'Back to the living room' }[at] || 'Back to our little world';
  dom.back.hidden = at === 'world'; dom.back.setAttribute('aria-label', label); $('span', dom.back).textContent = label;
  document.body.dataset.mode = at;
  buildDock();
}

/* ── The rooms ────────────────────────────────────────────────────────────── */
/* They are built and sent to the graphics card a little at a time, in what is left of each frame, while the garden is on show. After that they stay as they are for the whole visit,
   so nobody waits at a door. Someone who is quicker than that keeps the garden in view until the rooms are ready. */
const WAITING = 'Lighting the lamps inside…', CALM_WORK = 5, HURRIED_WORK = 20;                       // milliseconds of each frame
let house = null, indoors = false, travelling = false, blueprint = null, readying = null, hurried = false, sliceEnd = 0, resume = null;
const isRoom = (at) => at === 'living' || at === 'bedroom' || at === 'gaming' || at === 'kitchen';
const fetchHouse = () => (blueprint ||= import('./house.js').catch((e) => { blueprint = null; throw e; }));
/* Wait for a spare moment, if this frame's has been used up. tick() hands them out. */
const spare = () => (performance.now() < sliceEnd ? null : new Promise((r) => { resume = r; }));
function work() { if (!resume) return; sliceEnd = performance.now() + (hurried ? HURRIED_WORK : CALM_WORK); settle = Math.max(settle, 1); const r = resume; resume = null; r(); }

const readyHouse = () => (readying ||= prepareHouse().catch((e) => { readying = null; throw e; }));
async function prepareHouse() {
  const { createHouse } = await fetchHouse(), building = createHouse({ Q, sky: world.parts.sky, environment: scene.environment });
  let step = null; while (!(step = building.next()).done) await spare();
  const h = step.value, meshes = [], shades = new Map(), maps = new Set();
  h.enter('living'); h.update(time, true, world.glow.lamp, world.parts.sky.ground.value); await spare();

  // the shaders, for the picture they will be drawn into. The two of them are lit differently in here, so theirs are made as well
  const into = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: Q.msaa }), eye = camera.clone(), made = [];
  for (const root of [h.scene, couple.pair]) root.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return; if (root === h.scene) meshes.push(o);
    for (const m of [o.material].flat()) { shades.set(m.uuid + o.receiveShadow + !!o.isInstancedMesh + !!o.geometry.morphAttributes.position, o); if (root === h.scene) for (const v of Object.values(m)) if (v?.isTexture) maps.add(v); }
  });
  for (const o of shades.values()) { const kept = o.children; o.children = []; renderer.setRenderTarget(into); made.push(renderer.compileAsync(o, eye, h.scene)); renderer.setRenderTarget(null); o.children = kept; await spare(); }
  for (const t of maps) { renderer.initTexture(t); await spare(); }
  await Promise.race([Promise.all(made), new Promise((r) => setTimeout(r, 8000))]).catch(() => {});

  // and every shape, by drawing a few at a time where nobody sees it
  const seen = new Map(); h.scene.traverse((o) => { seen.set(o, [o.visible, o.layers.mask, o.frustumCulled]); });
  const hide = () => { for (const o of meshes) o.layers.mask = 0; }, show = () => { for (const [o, [v, l, f]] of seen) { o.visible = v; o.layers.mask = l; o.frustumCulled = f; } };
  for (let i = 0; i < meshes.length; i += 4) {
    hide(); for (const o of seen.keys()) if (!meshes.includes(o)) o.visible = true; for (const o of meshes.slice(i, i + 4)) { o.layers.mask = 1; o.visible = true; o.frustumCulled = false; }
    h.shade(); renderer.setRenderTarget(into); renderer.render(h.scene, eye); renderer.setRenderTarget(null); show(); await spare();
  }
  into.dispose(); h.enter('living');
  for (const it of h.items) if (it.id === 'play') it.when = () => !!player(); else if (it.id === 'gamer') it.when = () => !player();
  house = h; addThings(h.items); return h;
}
/* Before anyone goes in: true once there is somewhere to go. Only a real wait is worth a word. */
async function roomsReady() {
  if (house) return; hurried = true; const word = setTimeout(() => whisper(WAITING, 30), 500);
  try { await readyHouse(); } finally { clearTimeout(word); hurried = false; if (dom.whisper.textContent === WAITING) dom.whisper.classList.remove('show'); }
}

async function openHouse(room) { await roomsReady(); house.enter(room); }

/* Behind the blink: one scene is put away and the other brought out. Returns where we really are, which is the garden if the rooms would not open. */
async function changeScene(next) {
  controls.enabled = false;
  try { if (isRoom(next)) await openHouse(next); } catch (e) {
    console.warn('The rooms could not be opened:', e);
    whisper('The door is a little stuck. Please try again in a moment.');
    state.mode = next = 'world'; signpost('world');
  }
  indoors = isRoom(next);
  stage.scene = indoors ? house.scene : scene;
  if (!indoors) daylight.repaint();
  look.yaw = look.pitch = look.toYaw = look.toPitch = 0; rig.par.set(0, 0);
  shutDoors(); scenes++; larder.swing?.cancel(); larder.k = 0; larder.open = false; house?.fridge(0); nameFridge();
  resize();                                                                    // each side has its own lens
  return next;
}
const paintVeil = () => { dom.veil.style.backgroundColor = `color-mix(in srgb, #38242b ${Math.round(world.glow.lamp * 100)}%, #f8e6d2)`; };
/* The door between two places as it is called where we are, or null if there is only a stair. */
const doorFrom = (at, other) => (at === 'world' ? 'cottage' : other === 'world' ? 'front' : other === 'bedroom' || at === 'bedroom' ? null : other === 'kitchen' || at === 'kitchen' ? 'rose' : 'green');
const doorSet = (name, k) => (name === 'cottage' ? world.cottage.setDoor(k) : house?.setDoor(name, k));
/* Swings a door from however far it is open now. A new swing takes over from the last. */
const doorNow = {};                                           // { k: how far open, swing } for each door
function swingDoor(name, to, duration) { const d = doorNow[name] ||= { k: 0 }, from = d.k; d.swing?.cancel(); if (!duration) doorSet(name, d.k = to); else d.swing = tween({ duration, update: (k) => doorSet(name, d.k = lerp(from, to, k)) }); }
const shutDoors = () => { for (const d of Object.values(doorNow)) { d.swing?.cancel(); d.k = 0; } if (house) for (const n of ['front', 'green', 'rose']) house.setDoor(n, 0); world.cottage.setDoor(0); };

/* The same journeys with the two of them along. With a door to walk through they go first and the view follows; with calmer motion, or when the
   way was chosen from the menu, there is only the blink, and they stand on the other side. The view never passes through a wall: it blinks. */
let inUse = null, scenes = 0;                                 // the door being walked through, and how often the scene has changed
async function accompany(prev, next, party, through) {
  const calm = motion.reduced, out = places[prev].doors[through], blinked = dom.veil.classList.contains('on'), walked = out && !calm && !blinked;
  travelling = true; look.toYaw = look.toPitch = 0; paintVeil(); life.hold(true);
  if (walked) {
    const swing = doorFrom(prev, next);
    flyTo(prev === 'world' ? 'porch' : leaning(prev, through), { duration: 1.5 });
    const ready = doorways.gather(out, party); if (out.swing || !swing) await ready; else await wait(0.15);                   // a door that opens away from them can open while they turn to it
    audio.play(out.sound); if (swing) { inUse = swing; swingDoor(swing, 1, 0.7); await wait(0.24); }
    await ready; await doorways.leave(out, party);
  } else if (out && !blinked) audio.play(out.sound);
  if (isRoom(next)) await roomsReady().catch(() => {});                           // nothing is covered before there is something to show
  if (!blinked) await veil(true, 300);

  next = await changeScene(next);
  const name = isRoom(next) ? next : 'world', come = walked && name === out.to, side = (name === out?.to && out.back) || { living: prev === 'world' ? 'exit' : prev === 'bedroom' ? 'upstairs' : prev === 'kitchen' ? 'kitchen' : 'gaming', bedroom: 'downstairs', gaming: 'lounge', kitchen: 'pantry', world: 'cottage' }[name], into = places[name].doors[side];
  (indoors ? house.scene : scene).add(couple.pair);
  life.move(places[name], doorways.beyond(into, party, !come));
  const swing = come ? doorFrom(name, prev) : null; inUse = swing; if (swing) swingDoor(swing, 1, 0);
  stand(calm ? view(indoors ? next : FLIGHT[next][0]) : indoors ? leaning(next, side) : view('porch'));
  if (indoors) house.shade();
  await breathe(); await breathe();                                            // the new view is drawn before the blink ends
  travelling = false;
  if (waiting && indoors) return life.hold(false);
  const open = veil(false, 420), there = calm ? open : indoors ? flyTo(next, { duration: 1.7 }) : flyTo(...FLIGHT[next]);
  if (come) { const { clear } = await doorways.come(into, party), visit = scenes; inUse = null; if (swing) clear.then(() => { if (visit === scenes && inUse !== swing) swingDoor(swing, 0, 0.8); }); }
  if (!come || !indoors) await there;                                          // indoors they can be walked about while the view is still settling
  life.hold(false);
  dom.veil.style.backgroundColor = '';
}

/* From one place in the house to another: walk to the door or the stair, a soft blink, and walk on in from the other side. */
async function travel(prev, next) {
  const calm = motion.reduced, blinked = dom.veil.classList.contains('on'), garden = !isRoom(next), viaDoor = garden || !isRoom(prev);
  travelling = true; look.toYaw = look.toPitch = 0;
  paintVeil(); if (!garden) await roomsReady().catch(() => {});
  const route = isRoom(prev) && house.through[`${prev}>${next}`], far = isRoom(prev) && !house.rooms[prev].to[garden ? 'garden' : next];
  audio.play(viaDoor || route ? 'door' : 'stairs');
  if (route && !calm && !blinked) { await stroll(route, next, doorFrom(prev, next)); travelling = false; return; }
  if (blinked) { /* someone changed their mind on the way: carry on from behind the blink */ }
  else if (calm || far) await veil(true, 260);                                 // from the furthest rooms straight out: too far to walk each time
  else {
    const T = viaDoor && !garden ? 1.7 : 1.35, shut = garden ? 0 : world.cottage.door;
    if (viaDoor) tween({ duration: 0.95, delay: garden ? 0.1 : 0.45, update: (k) => (garden ? house.setDoor('front', k) : world.cottage.setDoor(lerp(shut, 1, k))) });
    const there = flyTo(garden ? spot(house.rooms[prev].to.garden) : viaDoor ? 'doorstep' : spot(house.rooms[prev].to[next]), { duration: T });
    await wait(T - 0.34); await Promise.all([veil(true, 320), there]);
  }

  next = await changeScene(next);
  stand(calm ? view(indoors ? next : FLIGHT[next][0]) : indoors ? enteringAt(next, isRoom(prev) ? prev : 'garden') : view('doorstep'));
  const door = calm || !viaDoor ? null : indoors ? (k) => house.setDoor('front', k) : world.cottage.setDoor;
  if (door) door(1);
  await breathe(); await breathe();                                            // the new view is drawn before the blink ends
  travelling = false;
  if (waiting && indoors) return;                                              // on to somewhere else already, without looking up
  const open = veil(false, 460);
  if (door) tween({ duration: 1.0, delay: 0.3, update: (k) => door(1 - k) });
  if (calm) await open; else await (indoors ? flyTo(next, { duration: 1.75, easing: ease.out }) : flyTo(...FLIGHT[next]));
  dom.veil.style.backgroundColor = '';
}

const enteringAt = (room, from) => { const p = house.rooms[room].from[from]; return p ? spot(p) : view(room); };

/* Two rooms with a door between them are walked in one go: the door opens, the view passes through, and it closes behind. */
async function stroll(route, next, door) {
  const stops = [{ pos: rig.pos.clone(), target: rig.target.clone() }, ...route.map(spot), view(next)], shift = stops[stops.length - 1].shift, sy = rig.shiftY;
  const path = new THREE.CatmullRomCurve3(stops.map((s) => s.pos), false, 'centripetal'), d = V3();
  let last = 0;
  const gazes = new THREE.CatmullRomCurve3(stops.map(({ pos, target }, i) => {           // turning by angle, so the view never swings past what it is looking at
    d.subVectors(target, pos); let yaw = Math.atan2(d.x, -d.z); if (i) yaw = last + Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)); last = yaw;
    return V3(yaw, Math.atan2(d.y, Math.hypot(d.x, d.z)), d.length());
  }), false, 'catmullrom', 0.4);
  const h = house, at = V3(), see = V3(), ramp = (a, b, k) => clamp((k - a) / (b - a), 0, 1), soft = (t) => t * t * (3 - 2 * t);
  // an even pace, counting a turn of the head as well as a step
  const N = 160, gone = [0], a = V3(), b = V3(), ga = V3(), gb = V3();
  for (let i = 1; i <= N; i++) { path.getPoint((i - 1) / N, a); path.getPoint(i / N, b); gazes.getPoint((i - 1) / N, ga); gazes.getPoint(i / N, gb); gone.push(gone[i - 1] + Math.hypot(a.distanceTo(b), 3 * (gb.x - ga.x))); }
  const pace = (k) => { const want = k * gone[N]; let i = 1; while (i < N && gone[i] < want) i++; return (i - 1 + (want - gone[i - 1]) / (gone[i] - gone[i - 1] || 1)) / N; };
  rig.flight = tween({ duration: clamp(gone[N] / 4.2, 3.6, 5), easing: ease.inOutSine, update: (k, t) => {
    const u = clamp(pace(k), 0, 1); path.getPoint(u, at); gazes.getPoint(u, see);
    rig.pos.copy(at); rig.target.set(Math.sin(see.x) * Math.cos(see.y), Math.sin(see.y), -Math.cos(see.x) * Math.cos(see.y)).multiplyScalar(see.z).add(at);
    rig.shiftY = lerp(sy, shift[1], k); applyShift();
    h.setDoor(door, soft(ramp(0.02, 0.36, t)) * (1 - soft(ramp(0.72, 0.97, t)))); h.pass(next, k);
  } });
  await rig.flight.promise;
  h.enter(next);
}
const goWorld = () => handle('world');
const goBack = () => handle({ bedroom: 'downstairs', gaming: 'lounge', kitchen: 'pantry' }[state.mode] || 'world');

/* The one way to open anything: the tray, the glowing dots, the things themselves and the closing buttons all come here. */
function handle(id) {
  if (state.busy) {                                           // on the way somewhere: a new destination takes over
    if (!CHAPTERS.some((c) => c.id === id)) return;
    waiting = id === state.mode ? null : id;
    if (waiting && !travelling && rig.flight) rig.flight.cancel();                  // nobody turns round in the middle of a doorway
    return;
  }
  if (id.startsWith('star')) return secretStar(+id.slice(4));
  switch (id) {
    case 'me': case 'love': walkKeys.clear(); if (life.people.find((p) => p.id === id).motion.seat?.lie) { life.choose(id); return life.wake(id); } return life.choose(life.chosen === id && !life.people.find((p) => p.id === id).moving ? null : id) ?? (life.chosen === id && life.stop());
    case 'world': return setMode('world');
    case 'scrapbook': return setMode('scrapbook');
    case 'cottage': return (life?.chosen && doorways.use(id)) || setMode('living');                // with nobody chosen, only a look inside
    case 'sofa': case 'armchair': case 'gamer': case 'bed': case 'fridge': case 'lychee': return useThing(id);
    case 'play': return playGame();
    case 'downstairs': case 'lounge': case 'pantry': return doorways.use(id) || setMode('living');
    case 'upstairs': return doorways.use(id) || setMode('bedroom');
    case 'exit': return doorways.use(id) || setMode('world');
    case 'gaming': case 'kitchen': return doorways.use(id) || setMode(id);
    case 'mugs': return state.mode === 'bench' ? toast() : setMode('bench');
    case 'frame': return frameMessage();
    case 'letter': return setMode('letter');
    case 'wish':
      if (!state.webgl) return whisper('The fireworks need 3D graphics, which this browser has turned off.');
      return setMode('wish');
    default: return null;
  }
}

function found(key) { if (!store.state.found[key]) { store.state.found[key] = true; store.save(); } }

/* ── Hidden surprises ─────────────────────────────────────────────────────── */
let toasting = false;
async function toast() {
  if (toasting) return;
  toasting = true;
  const { a, b } = props.mugs;
  const calm = motion.reduced;
  const pose = (k) => {
    // lean in so the rims just kiss, rather than passing through each other
    a.position.set(-0.115 - 0.024 * k, 0.26 * k, 0.02 * (1 - k)); a.rotation.z = -0.36 * k;
    b.position.set(0.115 + 0.024 * k, 0.26 * k, -0.01 * (1 - k)); b.rotation.z = 0.36 * k;
  };
  await tween({ duration: calm ? 0.01 : 0.7, easing: ease.out, update: pose });
  audio.play('clink');
  fw.sparkle(props.mugs.group.localToWorld(V3(0, 0.44, 0)), { count: 22, speed: 0.9, size: 0.035, life: 0.8, up: 0.5 });
  whisper(CONFIG.surprises.toast);
  found('toast');
  if (!calm) {
    await tween({ duration: 0.16, update: (k) => pose(1 - 0.08 * Math.sin(k * Math.PI)) });
    await wait(0.9);
  } else await wait(1.2);
  await tween({ duration: calm ? 0.01 : 0.8, easing: ease.inOut, update: (k) => pose(1 - k) });
  toasting = false;
}

function secretStar(i) {
  const st = world.secretStars[i];
  st.flare = 1;
  audio.play('discover');
  whisper(CONFIG.surprises.stars[i % CONFIG.surprises.stars.length], 8);
  found('star' + i);
}

function frameMessage() {
  audio.play('discover');
  whisper(CONFIG.nextAdventure.message, 8);
  const { frame } = house, size = frame.userData.size ??= frame.scale.x;
  if (!motion.reduced) tween({ duration: 0.9, update: (k, t) => { frame.scale.setScalar(size * (1 + 0.05 * Math.sin(t * Math.PI))); frame.rotation.z = 0.05 * Math.sin(t * Math.PI * 3) * (1 - t); } });
  found('frame');
}

/* ── The letter ───────────────────────────────────────────────────────────── */
function onLetterOpened() {
  if (!state.webgl) return;
  // a quiet salute behind the page
  const A = world.anchors.launch;
  [['glitter', -3, 11, 0.6], ['peony', 4, 10, 1.3]].forEach(([style, x, y, delay]) => fw.launch({ from: A, to: V3(x, y, -7), style, scale: 0.9, delay, quiet: true }));
}

/* ── Chapter 05: wishes and fireworks ─────────────────────────────────────── */
const skyWishes = [];
let lastStyle = '', bag = [], finaleRunning = false, wishText = '';

function nextStyle() {
  if (Math.random() < CONFIG.wish.heartChance && lastStyle !== 'heart') return (lastStyle = 'heart');
  if (!bag.length) bag = ['chrysanthemum', 'peony', 'starburst', 'glitter'].sort(() => Math.random() - 0.5);
  if (bag[bag.length - 1] === lastStyle && bag.length > 1) bag.unshift(bag.pop());
  return (lastStyle = bag.pop());
}

const SKY_Z = -7.5;
function skyPoint(cx, cy) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const t = (SKY_Z - ray.ray.origin.z) / ray.ray.direction.z;
  const p = ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
  const half = portrait() ? 4.2 : 9.5;
  p.x = clamp(p.x, 0.6 - half, 0.6 + half); p.y = clamp(p.y, 7.2, 13.2); p.z = SKY_Z + rand(-1.2, 1.2);
  return p;
}
const randomSky = () => { const half = portrait() ? 3.2 : 6.5; return V3(0.6 + rand(-half, half), rand(8.6, 12), SKY_Z + rand(-1, 1)); };
const burstScale = () => (portrait() ? 0.86 : 1);

function launchFirework({ to, from = null, text = '', style = null, scale = 1, delay = 0, count = true }) {
  const A = world.anchors.launch;
  const start = from || A.clone().add(V3(rand(-0.3, 0.3), 0.05, rand(-0.2, 0.2)));
  const st = style || nextStyle();
  return fw.launch({ from: start, to, style: st, scale: scale * burstScale(), delay }).then(() => {
    if (count) {
      store.state.fireworks++;
      if (text) { store.state.wishes.push({ text, style: st, at: Date.now() }); store.state.wishes = store.state.wishes.slice(-40); }
      store.save();
      session.publish('wish:launched', { text, style: st, x: to.x, y: to.y });
      updateWishCount();
    }
    if (text) showSkyWish(text, to, st);
    return st;
  });
}

function showSkyWish(text, at, style) {
  const node = el('p', { class: 'sky-wish' }, [el('span', { class: 'w-text', text }), el('span', { class: 'w-style', text: STYLE_NAMES[style] })]);
  dom.sky.append(node);
  const item = { node, pos: at.clone().add(V3(0, -4.4 * burstScale(), 0)) };
  skyWishes.push(item);
  setTimeout(() => node.classList.add('show'), 500);
  setTimeout(() => node.classList.remove('show'), 6200);
  setTimeout(() => { node.remove(); skyWishes.splice(skyWishes.indexOf(item), 1); }, 7400);
}
function updateSkyWishes() {
  for (const w of skyWishes) {
    proj.copy(w.pos).project(camera);
    const x = clamp((proj.x * 0.5 + 0.5) * innerWidth, 150, innerWidth - 150);
    const y = clamp((-proj.y * 0.5 + 0.5) * innerHeight, 90, innerHeight * 0.46);
    w.node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
}
function updateWishCount() {
  const n = store.state.fireworks;
  dom.wishCount.textContent = n ? `${n} light${n === 1 ? '' : 's'} sent into this sky so far · tap the sky for more` : 'Tap anywhere in the sky to light it';
}

let wishVisit = 0;
async function enterWish() {
  const visit = ++wishVisit;
  show(dom.wish);
  dom.wishForm.hidden = false; dom.starWrap.hidden = true;
  updateWishCount();
  const lines = CONFIG.wish.lines;
  caption(lines[0], { hold: 3.2 });
  await wait(motion.reduced ? 1.5 : 3.6);
  if (state.mode !== 'wish' || visit !== wishVisit) return;
  caption(lines[1], { hold: 4.5 });
  if (!coarse) dom.wishInput.focus({ preventScroll: true });
}
function leaveWish() { hide(dom.wish); dom.star.classList.remove('dragging'); }

function armStar(text) {
  wishText = text;
  dom.wishForm.hidden = true;
  dom.starWrap.hidden = false;
  dom.star.style.transform = '';
  dom.star.classList.remove('gone');
  dom.star.classList.add('born');
  audio.play('chime');
  caption('');
  setTimeout(() => dom.star.focus({ preventScroll: true }), 50);
}
function releaseStar(to, from) {
  dom.star.classList.add('gone'); dom.star.classList.remove('born');
  const text = wishText; wishText = '';
  setTimeout(() => { if (state.mode === 'wish') { dom.starWrap.hidden = true; dom.wishForm.hidden = false; dom.wishInput.value = ''; dom.wishInput.placeholder = 'Make another wish…'; } }, 900);
  return launchFirework({ to, from, text });
}

function bindWish() {
  dom.wishInput.maxLength = CONFIG.wish.maxLength;
  dom.wishInput.placeholder = CONFIG.wish.placeholder;
  dom.wishForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = dom.wishInput.value.trim();
    if (!text) { dom.wishInput.focus(); whisper('Write even a small wish first.', 3); return; }
    armStar(text);
  });

  // drag the star into the sky
  let drag = null;
  dom.star.addEventListener('pointerdown', (e) => {
    const r = dom.star.getBoundingClientRect();
    drag = { id: e.pointerId, ox: r.left + r.width / 2, oy: r.top + r.height / 2, dx: 0, dy: 0, moved: 0 };
    dom.star.setPointerCapture(e.pointerId);
    dom.star.classList.add('dragging');
    e.preventDefault();
  });
  dom.star.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.ox; drag.dy = e.clientY - drag.oy;
    drag.moved = Math.max(drag.moved, Math.hypot(drag.dx, drag.dy));
    dom.star.style.transform = `translate(${drag.dx}px, ${drag.dy}px) scale(1.12)`;
    if (!motion.reduced && Math.random() < 0.5) fw.ember(screenToWorld(e.clientX, e.clientY, 9), 0xffe2a6, 0.05, 0.1, 0.7);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    dom.star.classList.remove('dragging');
    const y = d.oy + d.dy, x = d.ox + d.dx;
    if (d.dy < -innerHeight * 0.14 || y < innerHeight * 0.52) {
      // carry on upward from where it was let go
      const from = screenToWorld(x, y, 14);
      const to = skyPoint(x, Math.min(y, innerHeight * 0.45) - innerHeight * 0.16);
      releaseStar(to, from);
    } else {
      dom.star.style.transform = '';
      if (d.moved < 6) launchFromButton();                 // a plain tap or click on the star
    }
  };
  dom.star.addEventListener('pointerup', end);
  dom.star.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { drag = null; dom.star.classList.remove('dragging'); dom.star.style.transform = ''; } });
  dom.star.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); launchFromButton(); } });
  $('#wish-launch').addEventListener('click', launchFromButton);
  dom.finale.addEventListener('click', grandFinale);
}
function launchFromButton() {
  if (!wishText) return;
  const r = dom.star.getBoundingClientRect();
  releaseStar(randomSky(), screenToWorld(r.left + r.width / 2, r.top + r.height / 2, 14));
}
function screenToWorld(cx, cy, dist) {
  ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, dist);
}

/* A coordinated sequence: wide and gold first, a quick lavender run, one heart to end. */
const FINALE = [
  [0.0, -5.5, 9.8, 'chrysanthemum', 0.95], [0.4, 0.6, 11.8, 'chrysanthemum', 1.05], [0.8, 6.7, 9.8, 'chrysanthemum', 0.95],
  [2.3, -3.2, 11.2, 'peony', 0.95], [2.3, 4.4, 11.2, 'peony', 0.95],
  [3.4, 0.6, 12.4, 'starburst', 1.15],
  [4.6, -5.6, 10.4, 'glitter', 1], [4.9, 0.6, 9.4, 'glitter', 1.05], [5.2, 6.8, 10.4, 'glitter', 1],
  [6.6, -6.5, 9.2, 'starburst', 0.7], [6.8, -3.6, 10.6, 'starburst', 0.7], [7.0, -0.8, 11.6, 'starburst', 0.7], [7.2, 2.0, 11.6, 'starburst', 0.7], [7.4, 4.8, 10.6, 'starburst', 0.7], [7.6, 7.7, 9.2, 'starburst', 0.7],
  [8.8, -3.4, 10.2, 'peony', 1], [8.8, 4.6, 10.2, 'peony', 1], [9.3, 0.6, 12.2, 'chrysanthemum', 1.25],
  [10.6, -5, 11, 'glitter', 1.1], [10.6, 6.2, 11, 'glitter', 1.1],
  [12.2, 0.6, 10.8, 'heart', 1.15],
];
async function grandFinale({ short = false } = {}) {
  if (finaleRunning || !state.webgl) return;
  finaleRunning = true;
  dom.finale.disabled = true;
  const squeeze = portrait() ? 0.5 : 1;
  let shells = short ? FINALE.slice(0, 9) : FINALE;
  if (motion.reduced || Q.mobile) shells = shells.filter((s, i) => i % 2 === 0 || s[3] === 'heart');
  const jobs = shells.map(([t, x, y, style, sc], i) =>
    launchFirework({ to: V3(0.6 + (x - 0.6) * squeeze, y, SKY_Z + ((i * 37) % 5) * 0.5 - 1.2), style, scale: sc, delay: t, count: i === 0 }));
  session.publish('finale:started', {});
  await Promise.all(jobs);
  if (!short) caption('Happy New Year.', { hold: 5, sub: CONFIG.letter.closing });
  await wait(2.5);
  finaleRunning = false;
  dom.finale.disabled = false;
}

function onMidnight(zone) {
  whisper(`Midnight in ${zone.city}. Happy ${CONFIG.newYear.year}.`, 9);
  audio.play('chime');
  if (state.webgl && ['world', 'wish'].includes(state.mode)) grandFinale({ short: state.mode !== 'wish' });
}

/* ── UI wiring ────────────────────────────────────────────────────────────── */
function bindUI() {
  dom.back.addEventListener('click', goBack);
  dom.ask.addEventListener('click', () => { offered?.use(); });
  if (state.webgl) bindWish();

  // sound: off until asked for
  if (!audio.supported) dom.sound.hidden = true;
  dom.sound.addEventListener('click', async () => {
    if (audio.enabled) audio.disable(); else await audio.enable();
    dom.sound.setAttribute('aria-pressed', String(audio.enabled));
    $('.tip', dom.sound).textContent = audio.enabled ? 'Turn sound off' : 'Turn sound on';
    if (!audio.supported) { dom.sound.hidden = true; whisper('Sound is not available in this browser, so the world stays quiet.', 5); }
  });

  // motion
  const paintCalm = () => {
    dom.calm.setAttribute('aria-pressed', String(motion.reduced));
    $('.tip', dom.calm).textContent = motion.reduced ? 'Calmer motion is on' : 'Calmer motion';
    document.body.classList.toggle('calm', motion.reduced);
    if (world) world.parts.starsMat.uniforms.uTwinkle.value = motion.reduced ? 0.25 : 1;
  };
  dom.calm.addEventListener('click', () => {
    motion.reduced = !motion.reduced;
    try { localStorage.setItem('ats.motion', motion.reduced ? 'reduced' : 'full'); } catch { /* ignore */ }
    paintCalm();
    whisper(motion.reduced ? 'Calmer motion is on: gentle fades instead of camera moves.' : 'Full motion is back on.', 4);
  });
  bus.on('motion', paintCalm);
  paintCalm();

  window.addEventListener('keydown', (e) => {
    if (state.mode === 'starhop') return;                                          // the game has keys of its own
    if (e.code === 'KeyE' && offered && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e.target)) { e.preventDefault(); return offered.use(); }
    if (indoors && !state.busy && !clocks.isOpen && !e.defaultPrevented && /^Arrow/.test(e.key)) {     // look around; the arrows walk while one of the two is chosen
      e.preventDefault();
      return turn({ ArrowLeft: 0.12, ArrowRight: -0.12 }[e.key] || 0, { ArrowUp: 0.06, ArrowDown: -0.06 }[e.key] || 0);
    }
    if (e.key !== 'Escape' || state.mode === 'boot') return;
    if (clocks.isOpen) return clocks.close();
    if (larder.open && !state.busy) return shutFridge();
    walkKeys?.clear(); if (life && together() && life.cancel()) return;
    if (state.mode !== 'world') goBack();
  });
}

/* ── Frame loop ───────────────────────────────────────────────────────────── */
let last = performance.now(), time = 0, frame = 0, strolled = false, perfT = 0, perfN = 0, settle = 4;
function tick(now) {
  const raw = (now - last) / 1000; last = now;
  const dt = Math.min(0.05, raw);
  time += dt; frame++;
  updateTweens(dt);
  daylight.update(raw);
  if (arcade?.on) {                                           // and the house while someone is in the game
    arcade.frame(dt); bloom.strength = 0.2; bloom.threshold = 1.1;
  } else if (indoors) {                                       // the garden rests while nobody is in it
    house.update(time, motion.reduced, world.glow.lamp, world.parts.sky.ground.value);
    if (isRoom(life.place.name)) { live(time, dt, motion.reduced); house.swivel?.(life.turned('gamer')); house.tuck(life.bed(), dt, motion.reduced ? 0 : time); mindFridge(); if (life.stirring && frame % 2) house.shade(); }
    mindComputer(dt);
    bloom.strength = lerp(0.14, 0.3, world.glow.lamp); bloom.threshold = 0.98;
  } else {
    world.update(time, dt, motion.reduced);
  }
  if (!indoors) {                                             // tree sway is slow, and its shadows can be too; someone walking takes theirs along
    const { moonLight, key } = world.parts.lights, walking = life.stirring;
    if (frame % (walking ? 2 : 3) === 0) moonLight.shadow.needsUpdate = true;
    if ((walking || strolled) && frame % 4 === 1 && key.intensity > 12) { key.shadow.needsUpdate = true; strolled = walking; }
  }
  fw.update(dt, motion.reduced);
  updateCamera(dt);
  updateHover(dt);
  updateHotspots();
  updateSkyWishes();
  // while a full-screen page is open the world only needs to idle behind it
  if ((scrapbook.isOpen || letterUI.isOpen) && frame % 3) return;
  composer.render(dt);
  work();

  // gentle adaptive quality: shed pixels, then bloom resolution, if a device struggles
  if (settle > 0) { settle -= raw; return; }
  perfT += raw; perfN++;
  if (perfT > 2.5) {
    const fps = perfN / perfT; perfT = 0; perfN = 0;
    const pr = renderer.getPixelRatio();
    if (fps < 45 && pr > 1 && document.visibilityState === 'visible') {
      const next = Math.max(1, pr - 0.25);
      renderer.setPixelRatio(next); composer.setPixelRatio(next); resize();
      settle = 2;
    }
  }
}

// handy for testing from the console
window.__ats = { state, store, get fw() { return fw; }, get world() { return world; }, handle, grandFinale, launchFirework, setMode, get rig() { return rig; }, get ready() { return !!house; }, get controls() { return controls; }, get renderer() { return renderer; }, get scrapbook() { return scrapbook; }, get daylight() { return daylight; }, get couple() { return couple; }, get life() { return life; }, get house() { return house; }, get camera() { return camera; }, get look() { return look; }, get arcade() { return arcade; }, things, frame: tick };
