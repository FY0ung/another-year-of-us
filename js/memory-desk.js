// The little desk the memory book lies on: a few clay keepsakes around the edges.
//
// They are modelled in 3D but drawn only once per window size, copied to an ordinary
// canvas, and the graphics context is handed back. While you read, the desk costs nothing.
// The tabletop itself is CSS (css/desk.css), so it is there even without WebGL.
//
// Units: 1 = 100 CSS pixels at scale 1. +x is right, +y is up, z = 0 is the tabletop.
import * as THREE from 'three';
import * as TX from './textures.js';
import { slab, polyShape, roundRectPts, ball, mergeStatic } from './kit.js';
import { pillow, rounded, softHeart, softStar } from './lovebook.js';

const HUE = { cream: 0xffffff, blush: 0xf4c4da, pale: 0xfbe3ea, strawberry: 0xe9a5c1, rose: 0xd9809f, lavender: 0xc9b6e4, butter: 0xf5d58b, gold: 0xe6bd72 };

function gingham() {
  const [c, g] = TX.makeCanvas(1024, 1024), n = 11, s = 1024 / n;
  g.fillStyle = '#fff6ee'; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = 'rgba(228, 122, 172, .4)';
  for (let i = 0; i < n; i += 2) { g.fillRect(i * s, 0, s, 1024); g.fillRect(0, i * s, 1024, s); }
  // a fine weave, and a row of stitches along the hem
  g.fillStyle = 'rgba(255, 255, 255, .13)'; for (let i = 0; i < 1024; i += 6) { g.fillRect(i, 0, 2, 1024); g.fillRect(0, i, 1024, 2); }
  g.strokeStyle = '#fffaf5'; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([17, 15]); g.strokeRect(44, 44, 936, 936);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function materials() {
  const bumpMap = TX.noiseTexture(), made = new Map();
  const clay = (color, o = {}) => { const key = color + JSON.stringify(o); if (!made.has(key)) made.set(key, new THREE.MeshPhysicalMaterial({ color, roughness: 0.72, bumpMap, bumpScale: 0.25, sheen: 0.3, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xfff0f4), clearcoat: 0.08, clearcoatRoughness: 0.6, ...(color === HUE.cream ? { emissive: 0xfff3ea, emissiveIntensity: 0.16 } : {}), ...o })); return made.get(key); };
  clay.cloth = new THREE.MeshStandardMaterial({ map: gingham(), roughness: 0.95 });
  return clay;
}

function put(parent, geo, mat, x = 0, y = 0, z = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
/* A soft square of fabric: rounded corners, a plump folded edge and a few gentle waves. */
function clothGeo(size, thick, seed) {
  const n = 64, h = size / 2, r = size * 0.09, pos = [], uv = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    let x = (i / n - 0.5) * size, y = (j / n - 0.5) * size;
    const edge = Math.min(h - Math.abs(x), h - Math.abs(y)) / 0.09, roll = Math.sqrt(1 - (1 - Math.min(1, edge)) ** 2);
    const a = (Math.abs(x) - (h - r)) / r, b = (Math.abs(y) - (h - r)) / r;
    uv.push(x / size + 0.5, y / size + 0.5);
    if (a > 0 && b > 0) { x = Math.sign(x) * (h - r + r * a * Math.sqrt(1 - b * b / 2)); y = Math.sign(y) * (h - r + r * b * Math.sqrt(1 - a * a / 2)); }
    pos.push(x, y, roll * (thick + 0.022 * Math.sin(x * 2.3 + seed) * Math.cos(y * 1.9 - seed)));
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1; idx.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/* A length of ribbon laid along a path, slightly arched across its width. */
function bandGeo(points, width, seg = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), across = 6, pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), d = curve.getTangentAt(t), l = Math.hypot(d.x, d.y) || 1;
    for (let j = 0; j <= across; j++) { const k = j / across - 0.5, notch = t > 0.9 ? (0.5 - Math.abs(k)) * (t - 0.9) * 1.7 : 0; pos.push(p.x - (d.y / l) * k * width - d.x * notch, p.y + (d.x / l) * k * width - d.y * notch, p.z + 0.045 * (1 - 4 * k * k)); uv.push(k, t); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ── The keepsakes ────────────────────────────────────────────────────────── */
const MAKE = {
  cloth(clay) {
    const g = new THREE.Group();
    [[3.1, 0, 0, 0.03], [2.98, 0.05, 0.05, -0.012], [2.86, 0.12, 0.1, 0.014]].forEach(([s, x, y, r], i) => put(g, clothGeo(s, 0.085, i * 2), clay.cloth, x, y, i * 0.085, r));
    return g;
  },
  daisy(clay, { petals = HUE.cream, r = 0.3 } = {}) {
    const g = new THREE.Group(), n = 9, petal = ball(1, 18, 12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, arm = new THREE.Group(), m = put(arm, petal, clay(petals), r * 0.62, 0, r * 0.2);
      m.scale.set(r * 0.42, r * 0.205, r * 0.13); m.rotation.y = -0.24; arm.rotation.z = a; g.add(arm);
    }
    put(g, ball(1, 22, 14), clay(HUE.butter), 0, 0, r * 0.24).scale.set(r * 0.31, r * 0.31, r * 0.2);
    return g;
  },
  star(clay) {
    const g = new THREE.Group(), gold = clay(HUE.gold, { roughness: 0.4, clearcoat: 0.4 });
    put(g, pillow(softStar(0.44), 0.17), clay(HUE.butter), 0, 0, 0.03);
    put(g, new THREE.TorusGeometry(0.085, 0.022, 10, 28), gold, 0, 0.53, 0.07);
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.0, 0.6, 0.05], [0.05, 0.7, 0.06], [0.14, 0.8, 0.055], [0.25, 0.86, 0.06], [0.37, 0.87, 0.05], [0.49, 0.8, 0.025], [0.55, 0.68, 0.02]].map((p) => new THREE.Vector3(...p))), 40, 0.013, 8), clay(HUE.lavender));
    [[0.05, 0.7, 0.062, HUE.strawberry], [0.14, 0.8, 0.055, HUE.cream], [0.25, 0.86, 0.062, HUE.lavender], [0.37, 0.87, 0.05, HUE.strawberry]].forEach(([x, y, r, c]) => put(g, ball(r), clay(c), x, y, r));
    return g;
  },
  envelope(clay) {
    const g = new THREE.Group(), w = 1.86, h = 1.26, body = clay(HUE.blush), fold = clay(HUE.pale), box = (a, b, d, r) => slab(polyShape(roundRectPts(a, b, r)), d, { bevel: 0.022 });
    put(g, box(w * 0.9, h * 0.8, 0.02, 0.05), clay(HUE.cream), 0.02, h * 0.2, 0.05, 0.03);              // the letter, peeping out
    put(g, box(w, h, 0.07, 0.12), body);
    put(g, slab(polyShape(rounded([[-w / 2 + 0.05, -h / 2 + 0.04], [w / 2 - 0.05, -h / 2 + 0.04], [w / 2 - 0.05, h * 0.2], [0, -h * 0.06], [-w / 2 + 0.05, h * 0.2]], 90, 2)), 0.02, { bevel: 0.018 }), body, 0, 0, 0.085);
    put(g, slab(polyShape(rounded([[-w / 2 + 0.05, h / 2 - 0.03], [0, -h * 0.17], [w / 2 - 0.05, h / 2 - 0.03]], 90, 3)), 0.025, { bevel: 0.02 }), fold, 0, 0, 0.12);
    put(g, pillow(softHeart(0.36, 5), 0.09), clay(HUE.rose, { clearcoat: 0.25 }), 0, -h * 0.1, 0.17);
    return g;
  },
  ribbon(clay) {
    const g = new THREE.Group(), silk = clay(HUE.lavender, { roughness: 0.5, sheen: 0.7, side: THREE.DoubleSide }), lobe = rounded([[0, 0.09], [0.2, 0.2], [0.44, 0.27], [0.62, 0.2], [0.66, 0], [0.62, -0.2], [0.44, -0.27], [0.2, -0.2], [0, -0.09]], 120, 24);
    put(g, bandGeo([[0, 0, 0.05], [-0.2, -0.24, 0.08], [-0.52, -0.3, 0.02], [-0.72, -0.52, 0.07], [-1.02, -0.56, 0.02]], 0.2), silk);
    put(g, bandGeo([[0, 0, 0.05], [0.16, -0.28, 0.08], [0.44, -0.4, 0.02], [0.6, -0.66, 0.07], [0.9, -0.72, 0.02]], 0.2), silk);
    for (const s of [-1, 1]) { const m = put(g, pillow(lobe.map(([x, y]) => [x - 0.34, y]), 0.17), silk, s * 0.36, 0.03, 0.07, s < 0 ? Math.PI - 0.16 : 0.16); m.scale.x = 1.02; }
    put(g, ball(1, 20, 14), silk, 0, 0, 0.13).scale.set(0.13, 0.15, 0.13);
    return g;
  },
};

/* Where things go: a corner, the distance in from it, a turn, and how much room each needs (a radius,
   or [across, up and down]).
   Nothing sits in the top left, which belongs to the back button. */
const SPREAD = [
  ['cloth', 'tr', 0.34, 0.2, -0.32, 1.95], ['daisy', 'tr', 1.16, 0.84, 0.3, 0.3, { r: 0.27 }, 0.27], ['daisy', 'tr', 0.5, 2.46, 0.1, 0.22, { r: 0.2, petals: HUE.blush }],
  ['envelope', 'bl', 1.2, 1.0, 0.2, 1.02], ['ribbon', 'bl', 3.16, 0.88, 0.1, [0.86, 0.42], undefined, 0, 0.82], ['daisy', 'bl', 0.5, 2.3, 0.5, 0.36, { r: 0.33 }], ['daisy', 'bl', 1.08, 2.72, 0.2, 0.2, { r: 0.19, petals: HUE.blush }],
  ['star', 'br', 1.0, 1.36, -0.3, 0.72], ['daisy', 'br', 2.2, 0.62, 0.2, 0.33, { r: 0.31 }], ['daisy', 'br', 0.46, 2.6, 0.6, 0.24, { r: 0.22, petals: HUE.lavender }], ['daisy', 'br', 2.9, 0.46, 0.7, 0.19, { r: 0.17, petals: HUE.blush }],
];
const SINGLE = [
  ['cloth', 'tr', -0.04, -0.1, -0.32, 1.12, undefined, 0, 0.62], ['daisy', 'tr', 0.62, 0.42, 0.2, 0.2, { r: 0.17 }, 0.2],
  ['star', 'br', 0.46, 0.4, -0.3, 0.4, undefined, 0, 0.6], ['daisy', 'bl', 0.42, 0.4, 0.4, 0.24, { r: 0.22 }], ['daisy', 'bl', 0.92, 0.26, 0.1, 0.15, { r: 0.14, petals: HUE.blush }],
];

const PHONE = [['daisy', 'tr', 0.5, 0.36, 0.2, 0.2, { r: 0.22 }]];                       // the diary fills the rest

/* Places every piece for a window of w by h, keeping `clear` (boxes in pixels) empty.
   A piece in the way slides out towards its corner, and is left out if too little of it would show. */
function arrange(plan, w, h, scale, clear) {
  const out = [];
  for (const [kind, corner, dx, dy, turn, room, opts, z = 0, own = 1] of plan) {
    const right = corner[1] === 'r', top = corner[0] === 't', [r, tall] = [room].flat().map((v) => v * scale * 100), up = tall ?? r;
    let x = right ? w - dx * scale * 100 : dx * scale * 100, y = top ? dy * scale * 100 : h - dy * scale * 100;
    const hits = () => clear.some(([l, t, rr, b]) => { const nx = Math.max(l, Math.min(x, rr)), ny = Math.max(t, Math.min(y, b)); return Math.hypot((x - nx) / r, (y - ny) / up) < 1; });
    let n = 0;
    while (hits() && n++ < 80) { x += right ? 4 : -4; if (n % 2) y += top ? -3 : 3; }
    if (hits() || x < -r * 0.3 || x > w + r * 0.3 || y < -r * 0.3 || y > h + r * 0.3) continue;
    if (!z && out.some((o) => !o.z && Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.8)) continue;                                                       // and never piled on another piece
    out.push({ kind, x, y, r, z, turn, size: scale * own, opts });
  }
  return out;
}

export function createMemoryDesk(overlay) {
  const view = document.createElement('canvas'); view.className = 'desk-things'; view.setAttribute('aria-hidden', 'true');
  overlay.prepend(view);
  let done = '', placed = [];

  function paint(w, h, items) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return; }                // the plain tabletop is enough
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    const scene = new THREE.Scene(), W = w / 100, H = h / 100, far = 26, camera = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / far)), w / h, far - 6, far + 2);
    camera.position.z = far;
    // the same soft light from the upper left as the book has
    const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0xd4c9d4, side: THREE.BackSide })));
    for (const [x, y, z, s, c, k] of [[-5, 6, 5, 5, 0xfff6e8, 3.0], [6, 2, 6, 3.4, 0xfff0f6, 1.3]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
    const light = pm.fromScene(env, 0.05); scene.environment = light.texture; scene.environmentIntensity = 0.72;
    const sun = new THREE.DirectionalLight(0xfffaf2, 1.95), reach = Math.max(W, H) / 2 + 1; sun.position.set(-1.7 * 4, 2.3 * 4, 4.6 * 4); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 4, far: 40 }); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0008; sun.shadow.radius = 6;
    scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xe6cfdc, 0.85));
    const table = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.ShadowMaterial({ color: 0x8d5a5c, opacity: 0.26 })); table.receiveShadow = true; scene.add(table);

    const clay = materials(), soft = new THREE.MeshBasicMaterial({ map: TX.contactTexture(), color: 0x9a6462, transparent: true, opacity: 0.3, depthWrite: false }), all = new THREE.Group(); scene.add(all);
    for (const it of items) {
      const g = MAKE[it.kind](clay, it.opts); g.position.set(it.x / 100 - W / 2, H / 2 - it.y / 100, it.z * it.size); g.rotation.z = it.turn; g.scale.setScalar(it.size); all.add(g);
      if (it.z) continue;
      const wide = it.kind === 'cloth' ? 3.7 : it.kind === 'envelope' ? 2.4 : it.kind === 'ribbon' ? 2.0 : it.kind === 'star' ? 1.25 : (it.opts?.r || 0.3) * 2.9, tall = it.kind === 'envelope' ? 1.75 : it.kind === 'ribbon' ? 1.1 : wide;
      const c = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), soft); c.position.set(0.04, it.kind === 'ribbon' ? -0.2 : -0.05, 0.004); g.add(c); c.userData.keep = true;
    }
    mergeStatic(all);
    renderer.render(scene, camera);
    view.width = renderer.domElement.width; view.height = renderer.domElement.height; view.getContext('2d').drawImage(renderer.domElement, 0, 0);
    // hand everything back
    scene.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); } });
    env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); light.dispose(); pm.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss();
  }

  return {
    /* Lay the desk for the current window. Cheap to call: it only redraws if something moved. */
    lay(mode, stage) {
      const w = overlay.clientWidth, h = overlay.clientHeight, single = mode !== 'spread', box = (sel, pad) => { const r = overlay.querySelector(sel).getBoundingClientRect(); return [r.left - pad, r.top - pad, r.right + pad, r.bottom + pad]; };
      if (!w || !h) return;
      const s = stage.getBoundingClientRect(), pw = single ? s.width : s.width / 2, mid = s.left + s.width / 2;
      const clear = mode === 'phone' ? [[s.left, s.top - 18, s.right, s.bottom + 40], box('#book-close', 10)] : [
        [s.left - pw * 0.1, s.top - pw * 0.08, s.right + pw * 0.1, s.bottom + pw * 0.1],                                        // the open book
        [mid - pw * 0.66, s.top - pw * 0.17, mid + pw * 0.66, s.bottom + pw * 0.13],                                          // the closed one stands a little taller
        box('.book-nav', 12), box('#book-progress', 8), box('#book-close', 14),
      ];
      const key = [w, h, mode, ...clear.flat().map(Math.round)].join();
      if (key === done) return;
      done = key;
      placed = arrange(mode === 'phone' ? PHONE : single ? SINGLE : SPREAD, w, h, single ? Math.min(1, w / 420) : Math.max(0.62, Math.min(1.25, w / 1440, h / 860)), clear);
      paint(w, h, placed);
      view.classList.add('laid');
    },
    get placed() { return placed; },
  };
}
