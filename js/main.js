// Across the Stars — bootstrap, camera rig, interactions and chapter flow.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from './config.js';
import { MEMORIES } from './memories.js';
import { $, el, clamp, lerp, rand, ease, tween, updateTweens, wait, motion, bus, store, session } from './util.js';
import * as TX from './textures.js';
import { buildWorld } from './world.js';
import { buildProps } from './props.js';
import { Fireworks, STYLE_NAMES } from './fireworks.js';
import { audio } from './audio.js';
import { createBooth } from './polaroid.js';
import { createScrapbook } from './scrapbook.js';
import { createLetter } from './letter.js';
import { createClocks } from './clocks.js';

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
  canvas: $('#scene'), veil: $('#veil'), hud: $('#hud'), intro: $('#intro'), lines: $('#intro-lines'),
  enter: $('#enter'), skip: $('#skip'), back: $('#back'), dock: $('#dock'), hotspots: $('#hotspots'), hint: $('#hint'),
  caption: $('#caption'), whisper: $('#whisper'), sky: $('#sky-wishes'), wish: $('#wish'), wishForm: $('#wish-form'),
  wishInput: $('#wish-input'), starWrap: $('#wish-star-wrap'), star: $('#wish-star'), finale: $('#finale'), wishCount: $('#wish-count'),
  lock: $('#lock'), sound: $('#sound'), calm: $('#calm'),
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
  booth: '<rect x="3.500" y="6.500" width="17" height="13" rx="3.200"/><path d="M8.500 6.500 9.700 4h4.600l1.200 2.500"/><circle cx="12" cy="13" r="3.600"/>',
  scrapbook: '<rect x="6" y="3.500" width="14.500" height="17" rx="3.200"/><path d="M3.500 8h4.500M3.500 12h4.500M3.500 16h4.500"/><path d="M14.200 15.200c-4.200-2.600-3.200-5.700-1.300-5.700.8 0 1.200.6 1.300 1.200.1-.6.500-1.200 1.300-1.200 1.900 0 2.900 3.100-1.300 5.700z"/>',
  wish: '<path d="M10.500 5.500c1 5 2.800 6.800 7.800 7.800-5 1-6.800 2.800-7.800 7.800-1-5-2.800-6.800-7.800-7.800 5-1 6.800-2.800 7.800-7.800z"/><path d="M18.500 3v4.500M16.200 5.200h4.600"/>',
  letter: '<rect x="3.500" y="5.500" width="17" height="13.500" rx="3.200"/><path d="m4.700 7.500 5.900 5.200a2.100 2.100 0 0 0 2.800 0l5.900-5.200"/>',
};
const CHAPTERS = [
  { id: 'world', label: 'Home' },
  { id: 'booth', label: 'Polaroid Camera' },
  { id: 'scrapbook', label: 'Memory Book' },
  { id: 'wish', label: 'Fireworks and Wishes' },
  { id: 'letter', label: 'Love Letter' },
];

/* ── State ────────────────────────────────────────────────────────────────── */
const state = { mode: 'boot', busy: false, webgl: true, hovered: null, introDone: false };
let renderer, scene, camera, composer, bloom, controls, world, props, fw;
let booth, scrapbook, letterUI, clocks;

const memoriesRead = () => MEMORIES.filter((m) => store.state.memoriesSeen[m.id]).length;
const letterUnlocked = () => memoriesRead() >= MEMORIES.length && (store.state.fireworks > 0 || !state.webgl);

/* ── Dock ─────────────────────────────────────────────────────────────────── */
/* The tray is made once and then repainted, so the highlight can slide and focus stays put. */
function buildDock() {
  if (!dom.dock.children.length) {
    dom.dock.append(el('span', { class: 'dock-well', 'aria-hidden': 'true' }));
    for (const ch of CHAPTERS) {
      const btn = el('button', { class: 'dock-btn', 'data-id': ch.id, html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[ch.id]}</svg><span class="tip" aria-hidden="true"></span>` });
      btn.addEventListener('click', () => { if (isFound(ch.id)) handle(ch.id); else whisper('Something in the little world is still waiting to be found.', 3.5); });
      dom.dock.append(btn);
    }
  }
  const here = currentChapter();
  dom.dock.style.setProperty('--at', CHAPTERS.findIndex((c) => c.id === here));
  for (const btn of dom.dock.querySelectorAll('.dock-btn')) {
    const ch = CHAPTERS.find((c) => c.id === btn.dataset.id), found = isFound(ch.id), current = ch.id === here;
    btn.classList.toggle('current', current); btn.classList.toggle('unfound', !found);
    btn.setAttribute('aria-label', found ? ch.label : `${ch.label}, not found yet`);
    btn.toggleAttribute('aria-disabled', false); if (!found) btn.setAttribute('aria-disabled', 'true');
    if (current) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    btn.lastChild.textContent = found ? ch.label : `${ch.label}: not found yet`;
  }
}
const isFound = (id) => id === 'world' || !!store.state.discovered[id] || !state.webgl;
function currentChapter() {
  return { booth: 'booth', scrapbook: 'scrapbook', wish: 'wish', letter: 'letter' }[state.mode] || 'world';
}
function discover(id) {
  if (!store.state.discovered[id]) { store.state.discovered[id] = true; store.save(); }
  buildDock();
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

  booth = createBooth({ props });
  bindUI();
  buildDock();
  buildHotspots();
  resize();
  const first = view(params.get('skipintro') != null || motion.reduced ? 'arrive' : 'sky');
  rig.pos.copy(first.pos); rig.target.copy(first.target);
  await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 6000))]).catch(() => {});
  loader.step(0.95); await breathe();
  renderer.setAnimationLoop(tick);
  await breathe(); await breathe();                           // the first real frame is on screen, behind the loader

  document.body.classList.remove('booting');
  await loader.ready(cottageOnScreen);
  if (params.get('skipintro') != null) { finishIntro(true); } else playIntro();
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
  // a stand-in for the 3D camera so the booth still prints
  const stub = { shutter: { position: { z: 0 } }, shutterRest: 0, flashLight: { intensity: 0 }, flashMat: { emissiveIntensity: 0 }, print: { visible: false, position: { y: 0 } }, paintPrint() {} };
  booth = createBooth({ props: { camera: stub } });
  let last = performance.now();
  const loop = (now) => { updateTweens(Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  bindUI();
  state.mode = 'world'; state.introDone = true;
  dom.hud.hidden = false; dom.hud.classList.add('show');
  buildDock();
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

  // a tiny night-sky environment so brass and glass have something to reflect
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
  loader.step(0.88); await breathe();
  fw = new Fireworks(scene, camera, { max: Q.particles, density: Q.density, lights: 2 });
  fw.onLaunch = (job) => { if (!job.quiet) audio.play('whoosh', { pan: clamp(job.to.x / 10, -0.8, 0.8) }); };
  fw.onBurst = (r) => audio.play('firework', { pan: clamp(r.to.x / 10, -0.8, 0.8), style: r.style });

  const rt = new THREE.WebGLRenderTarget(innerWidth * Q.dpr, innerHeight * Q.dpr, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Q.dpr);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.48, 0.6, 0.93);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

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

function resize() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight, a = w / h;
  camera.aspect = a;
  camera.fov = a < 1 ? 40 + (1 - a) * 34 : 40;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  fw.setViewport(h * renderer.getPixelRatio(), camera.fov);
  world.parts.starsMat.uniforms.uPx.value = renderer.getPixelRatio();
  applyShift();
}

/* ── Camera rig ───────────────────────────────────────────────────────────── */
const rig = { pos: V3(3, 7, 36), target: V3(-6, 34, -70), shiftX: 0, shiftY: 0, par: new THREE.Vector2(), ptr: new THREE.Vector2(), flight: null };
const portrait = () => innerWidth / innerHeight < 0.85;
const pull = () => { const a = innerWidth / innerHeight; return a < 1 ? 1 + (1 - a) * 0.42 : 1; };

function view(name) {
  const A = world.anchors, k = pull();
  const from = (target, offset, shift = [0, 0]) => ({ target: target.clone(), pos: target.clone().add(offset.multiplyScalar(k)), shift });
  switch (name) {
    case 'sky': return { target: V3(-6, 34, -70), pos: V3(3, 7, 36), shift: [0, 0] };
    case 'arrive': return from(V3(-0.6, 2.6, 0), V3(7.4, 2.4, 20.5));
    case 'overview': return from(V3(portrait() ? -0.6 : -0.35, 3.0, 0), V3(portrait() ? 5.2 : 6.1, 1.55, 15.4).multiplyScalar(portrait() ? 1.16 : 1), portrait() ? [0, -0.06] : [0, 0]);
    case 'booth': return from(A.camera.clone().add(V3(0, 0.02, 0)), A.cameraFront.clone().sub(A.camera), portrait() ? [0, 0.17] : [0.13, 0]);
    case 'scrapbook': return from(A.book, A.tableFront.clone().multiplyScalar(1.25).add(V3(0.1, 1.35, 0)));
    case 'letter': return from(A.letter, A.tableFront.clone().multiplyScalar(1.35).add(V3(0.45, 0.55, 0)));
    case 'bench': return from(A.mugs, V3(0.9, 0.75, 2.2), [0, -0.06]);
    case 'inside': return { target: A.cottageLook.clone(), pos: A.cottageLook.clone().add(A.cottageView.clone().sub(A.cottageLook).multiplyScalar(k)), shift: [0, 0] };
    case 'telescope': {
      const d = world.constellation.dir, right = new THREE.Vector3().crossVectors(d, V3(0, 1, 0)).normalize();
      const pos = A.telescope.clone().addScaledVector(d, -2.4).addScaledVector(right, 0.85).add(V3(0, 0.1, 0));
      return { pos, target: pos.clone().addScaledVector(d, 60), shift: [0, 0] };
    }
    case 'wish': return { target: V3(0.6, 8.4, -6.5), pos: V3(1.4, 1.9, 13.5 * k), shift: portrait() ? [0, 0.04] : [0, 0.03] };
    default: return view('overview');
  }
}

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
  const focus = !['intro', 'boot', 'world'].includes(state.mode) && !motion.reduced;
  rig.par.lerp(focus ? rig.ptr : new THREE.Vector2(0, 0), 1 - Math.exp(-dt * 3));
  camera.position.copy(rig.pos);
  camera.lookAt(rig.target);
  if (focus) {
    const d = Math.min(rig.pos.distanceTo(rig.target), 9) * 0.035;
    camera.translateX(rig.par.x * d); camera.translateY(rig.par.y * d * 0.6);
    camera.lookAt(rig.target);
  }
}

/* ── Pointer + picking ────────────────────────────────────────────────────── */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let hoverDirty = false, down = null;

const activeItems = () => props.interactables.filter((it) => (it.modes || (it.mode ? [it.mode] : ['world'])).includes(state.mode));

function pickAt(x, y) {
  const r = dom.canvas.getBoundingClientRect();
  ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const items = activeItems();
  const hits = ray.intersectObjects(items.map((i) => i.hit), false);
  if (!hits.length) return null;
  // the cottage volume is large; prefer anything smaller sitting in front of or inside it
  const first = items.find((i) => i.hit === hits[0].object);
  if (first.id === 'cottage' && hits[1] && hits[1].distance - hits[0].distance < 6) return items.find((i) => i.hit === hits[1].object);
  return first;
}

function bindPointer() {
  const c = dom.canvas;
  window.addEventListener('pointermove', (e) => {
    rig.ptr.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    if (e.pointerType === 'mouse' && e.target === c) { hoverDirty = [e.clientX, e.clientY]; } else if (state.hovered) setHover(null);
  });
  c.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  c.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtm = performance.now() - down.t;
    down = null;
    if (moved > 8 || dtm > 600 || state.busy) return;
    const item = pickAt(e.clientX, e.clientY);
    if (item) handle(item.id);
    else if (state.mode === 'wish' && e.clientY < innerHeight * 0.72) launchFirework({ to: skyPoint(e.clientX, e.clientY) });
  });
  c.addEventListener('pointerleave', () => setHover(null));
}

function setHover(item) {
  if (state.hovered === item) return;
  if (state.hovered && state.hovered.dot) state.hovered.dot.classList.remove('hover');
  state.hovered = item;
  dom.canvas.style.cursor = item ? 'pointer' : '';
  if (item && item.dot) item.dot.classList.add('hover');
}

function updateHover(dt) {
  if (hoverDirty && !state.busy) { setHover(pickAt(hoverDirty[0], hoverDirty[1])); hoverDirty = false; }
  for (const it of props.interactables) {
    if (!it.group || it.still) continue;
    const on = state.hovered === it && !motion.reduced ? 1 : 0;
    it.k = lerp(it.k || 0, on, 1 - Math.exp(-dt * 9));
    if (it.baseY === undefined) it.baseY = it.group.position.y;
    it.group.scale.setScalar(1 + it.k * 0.06);
    it.group.position.y = it.baseY + it.k * 0.025;
  }
}

/* ── Hotspots: visual cue + keyboard access for every interactive object ──── */
function buildHotspots() {
  dom.hotspots.innerHTML = '';
  for (const it of props.interactables) {
    if (it.noHotspot) continue;
    const b = el('button', { class: 'hotspot' + (it.subtle ? ' subtle' : '') + (it.secret ? ' secret' : ''), 'aria-label': it.label }, [el('span', { class: 'ring' }), el('span', { class: 'tag', text: it.label })]);
    b.addEventListener('click', () => handle(it.id));
    b.addEventListener('pointerenter', () => { if (!it.secret) setHover(it); });
    b.addEventListener('pointerleave', () => setHover(null));
    dom.hotspots.append(b);
    it.dot = b;
  }
}
const proj = new THREE.Vector3();
function updateHotspots() {
  const w = innerWidth, h = innerHeight;
  const live = state.introDone && !state.busy && !scrapbook.isOpen && !letterUI.isOpen;
  for (const it of props.interactables) {
    if (!it.dot) continue;
    const modes = it.modes || (it.mode ? [it.mode] : ['world']);
    let vis = live && modes.includes(state.mode);
    if (vis) {
      proj.copy(it.anchor).project(camera);
      vis = proj.z < 1 && Math.abs(proj.x) < 0.96 && proj.y < 0.9 && proj.y > -0.82;
      if (vis) it.dot.style.transform = `translate3d(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px, 0)`;
    }
    if (it.vis !== vis) { it.vis = vis; it.dot.classList.toggle('on', vis); it.dot.tabIndex = vis ? 0 : -1; it.dot.disabled = !vis; }
  }
}

/* ── Chapter flow ─────────────────────────────────────────────────────────── */
async function setMode(next) {
  if (state.busy || state.mode === next) return false;
  state.busy = true;
  setHover(null);
  const prev = state.mode;

  // leave
  caption('');
  dom.hint.classList.remove('show');
  if (prev === 'booth') booth.exit();
  if (prev === 'wish') leaveWish();
  if (prev === 'scrapbook') scrapbook.close();
  if (prev === 'letter') letterUI.close();
  if (prev === 'inside') tween({ duration: motion.reduced ? 0.01 : 1.1, update: (k) => world.cottage.setOpen(1 - k) });
  if (prev === 'telescope') tween({ duration: 0.8, update: (k) => world.constellation.set(1 - k) });
  dom.hud.inert = false;

  state.mode = next;
  dom.back.hidden = next === 'world';
  document.body.dataset.mode = next;
  buildDock();

  if (state.webgl) {
    if (next === 'world') {
      await flyTo('overview', { duration: 1.7 });
      controls.target.copy(rig.target); camera.position.copy(rig.pos); controls.enabled = true; controls.update();
    } else if (next === 'booth') {
      await flyTo('booth', { duration: 1.8 });
      booth.enter();
    } else if (next === 'scrapbook') {
      await flyTo('scrapbook', { duration: 1.5 });
      scrapbook.open(); dom.hud.inert = true;
    } else if (next === 'letter') {
      await flyTo('letter', { duration: 1.5 });
      letterUI.open(); dom.hud.inert = true;
    } else if (next === 'inside') {
      audio.play('page');
      tween({ duration: motion.reduced ? 0.01 : 1.7, easing: ease.inOut, update: (k) => world.cottage.setOpen(k) });
      await flyTo('inside', { duration: 2.0 });
      caption(CONFIG.nextAdventure.plaque, { hold: 5 });
    } else if (next === 'bench') {
      await flyTo('bench', { duration: 1.6 });
      toast();
    } else if (next === 'telescope') {
      await flyTo('telescope', { duration: 2.4 });
      audio.play('discover');
      tween({ duration: motion.reduced ? 0.01 : 3.2, easing: ease.inOutSine, update: (k) => world.constellation.set(k) });
      const s = CONFIG.surprises.constellation;
      caption(s.name, { sub: s.note });
      found('constellation');
    } else if (next === 'wish') {
      await flyTo('wish', { duration: 2.6, easing: ease.inOutSine });
      enterWish();
    }
  } else {
    if (next === 'booth') booth.enter();
    if (next === 'scrapbook') scrapbook.open();
    if (next === 'letter') letterUI.open();
  }
  if (['booth', 'scrapbook', 'wish', 'letter'].includes(next)) discover(next);
  state.busy = false;
  return true;
}
const goWorld = () => setMode('world');

function handle(id) {
  if (state.busy || !state.introDone) return;
  if (id.startsWith('star')) return secretStar(+id.slice(4));
  switch (id) {
    case 'world': return goWorld();
    case 'booth': return setMode('booth');
    case 'scrapbook': return setMode('scrapbook');
    case 'cottage': return setMode('inside');
    case 'telescope': return setMode('telescope');
    case 'mugs': return state.mode === 'bench' ? toast() : setMode('bench');
    case 'shutter': return booth.shoot();
    case 'frame': return frameMessage();
    case 'letter': return tryLetter();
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
  fw.sparkle(world.anchors.frame, { count: 16, speed: 0.6, size: 0.03, life: 1.1, up: 0.2 });
  found('frame');
}

/* ── The letter and its lock ──────────────────────────────────────────────── */
function tryLetter() {
  if (letterUnlocked() || store.state.letterOpened) return setMode('letter');
  const total = MEMORIES.length, seen = memoriesRead();
  $('#lock-text').textContent = CONFIG.letter.lockedNote;
  const list = $('#lock-list');
  list.innerHTML = '';
  list.append(el('li', { class: seen >= total ? 'done' : '', text: `Scrapbook: ${seen} of ${total} memories read` }));
  if (state.webgl) list.append(el('li', { class: store.state.fireworks > 0 ? 'done' : '', text: store.state.fireworks > 0 ? 'A wish has been sent into the sky' : 'No wish sent into the sky yet' }));
  discover('letter');
  show(dom.lock);
  $('#lock-close').focus({ preventScroll: true });
  return null;
}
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

async function enterWish() {
  show(dom.wish);
  dom.wishForm.hidden = false; dom.starWrap.hidden = true;
  updateWishCount();
  const lines = CONFIG.wish.lines;
  caption(lines[0], { hold: 3.2 });
  await wait(motion.reduced ? 1.5 : 3.6);
  if (state.mode !== 'wish') return;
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

/* ── Chapter 01: the invitation ───────────────────────────────────────────── */
let introTweens = [], fallingStar = null;
function introLine(i) {
  const old = dom.lines.querySelector('.line');
  if (old) { old.classList.remove('show'); setTimeout(() => old.remove(), 900); }
  const p = el('p', { class: 'line', text: CONFIG.intro.lines[i] });
  dom.lines.append(p);
  setTimeout(() => p.classList.add('show'), old ? 700 : 60);
}

async function playIntro() {
  state.mode = 'intro';
  const v = view('sky');
  rig.pos.copy(v.pos); rig.target.copy(v.target);
  dom.enter.textContent = CONFIG.intro.button;
  show(dom.intro);
  dom.skip.hidden = false;
  const alive = () => state.mode === 'intro' && !state.introDone;
  const track = (t) => { introTweens.push(t); return t; };

  if (motion.reduced) {
    const a = view('arrive'); rig.pos.copy(a.pos); rig.target.copy(a.target);
    props.starJar.setGlow(1);
    for (let i = 0; i < 3; i++) { introLine(i); await wait(1.7); if (!alive()) return; }
    dom.enter.hidden = false; dom.enter.focus({ preventScroll: true });
    return;
  }

  await wait(1.0); if (!alive()) return;
  introLine(0);
  await wait(2.6); if (!alive()) return;

  // the star falls
  const end = props.starJar.worldPos();
  const p0 = V3(-58, 70, -120), p1 = V3(-20, 46, -30);
  fallingStar = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.sparkleTexture(), color: new THREE.Color(0xfff0cc).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  fallingStar.scale.setScalar(7);
  scene.add(fallingStar);
  audio.play('starfall');
  const a = view('arrive'), s0 = rig.pos.clone(), t0 = rig.target.clone();
  track(tween({ duration: 7.2, easing: ease.inOutSine, update: (k) => { rig.pos.lerpVectors(s0, a.pos, k); rig.target.lerpVectors(t0, a.target, ease.inOut(k)); } }));
  const tmp = new THREE.Vector3();
  setTimeout(() => { if (alive()) introLine(1); }, 2300);
  await track(tween({
    duration: 5.4, easing: (t) => t * t * (3 - 2 * t),
    update: (k) => {
      tmp.set(0, 0, 0).addScaledVector(p0, (1 - k) * (1 - k)).addScaledVector(p1, 2 * (1 - k) * k).addScaledVector(end, k * k);
      fallingStar.position.copy(tmp);
      const sc = lerp(7, 0.9, k);
      fallingStar.scale.setScalar(sc * (1 + 0.12 * Math.sin(k * 60)));
      for (let i = 0; i < 3; i++) fw.ember(tmp, 0xffe2a6, sc * 0.05, sc * 0.11, lerp(1.6, 0.7, k));
    },
  })).promise;
  if (!alive()) return;
  landStar();
  await wait(1.5); if (!alive()) return;
  introLine(2);
  await wait(1.9); if (!alive()) return;
  dom.enter.hidden = false;
  requestAnimationFrame(() => dom.enter.classList.add('show'));
  dom.enter.focus({ preventScroll: true });
}

function landStar() {
  if (fallingStar) { scene.remove(fallingStar); fallingStar.material.dispose(); fallingStar = null; }
  const end = props.starJar.worldPos();
  fw.sparkle(end, { count: 70, speed: 2.8, size: 0.09, life: 1.4, up: 1.6 });
  audio.play('chime');
  tween({ duration: 1.4, easing: ease.out, update: (k) => props.starJar.setGlow(k) });
}

async function finishIntro(instant = false) {
  if (state.introDone) return;
  state.introDone = true;
  introTweens.forEach((t) => t.cancel()); introTweens = [];
  if (fallingStar) { scene.remove(fallingStar); fallingStar = null; }
  if (props.starJar.glow < 1) tween({ duration: 0.8, update: (k) => props.starJar.setGlow(Math.max(props.starJar.glow, k)) });
  hide(dom.intro, 900);
  store.state.introSeen = true; store.save();
  dom.hud.hidden = false;
  requestAnimationFrame(() => dom.hud.classList.add('show'));
  if (instant) { const a = view('arrive'); rig.pos.copy(a.pos); rig.target.copy(a.target); }
  state.mode = 'intro-out';
  await setMode('world');
  dom.hint.textContent = coarse ? 'Drag to look around. Tap the glowing dots.' : 'Drag to look around. The glowing dots are things to touch.';
  dom.hint.classList.add('show');
  setTimeout(() => dom.hint.classList.remove('show'), 7000);
}

/* ── UI wiring ────────────────────────────────────────────────────────────── */
function bindUI() {
  dom.enter.addEventListener('click', () => finishIntro());
  dom.skip.addEventListener('click', () => finishIntro());
  dom.back.addEventListener('click', goWorld);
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

  // lock note
  $('#lock-close').addEventListener('click', () => hide(dom.lock));
  $('#lock-anyway').addEventListener('click', () => { hide(dom.lock); setMode('letter'); });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!state.introDone) { if (state.mode === 'intro') finishIntro(); return; }
    if (clocks.isOpen) return clocks.close();
    if (!dom.lock.hidden) return hide(dom.lock);
    if (booth.stageOpen) return $('#again').click();
    if (state.mode !== 'world') goWorld();
  });
}

/* ── Frame loop ───────────────────────────────────────────────────────────── */
let last = performance.now(), time = 0, frame = 0, perfT = 0, perfN = 0, settle = 4;
function tick(now) {
  const raw = (now - last) / 1000; last = now;
  const dt = Math.min(0.05, raw);
  time += dt; frame++;
  updateTweens(dt);
  world.update(time, dt, motion.reduced);
  if (frame % 3 === 0) world.parts.lights.moonLight.shadow.needsUpdate = true;      // tree sway is slow; its shadows can be too
  fw.update(dt, motion.reduced);
  updateCamera(dt);
  updateHover(dt);
  updateHotspots();
  updateSkyWishes();
  // while a full-screen page is open the world only needs to idle behind it
  if ((scrapbook.isOpen || letterUI.isOpen) && frame % 3) return;
  composer.render(dt);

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
window.__ats = { state, store, get fw() { return fw; }, get world() { return world; }, handle, grandFinale, launchFirework, setMode, get rig() { return rig; }, get controls() { return controls; }, get renderer() { return renderer; }, get booth() { return booth; }, get scrapbook() { return scrapbook; } };
