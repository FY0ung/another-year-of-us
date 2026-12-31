// Our Little Love Book: the physical diary around the scrapbook pages.
//
// One model is used for every state. Closed, opening, open and closed on its back
// are poses of the same covers, page layers, rings and ribbon. While the book is
// open the readable pages are HTML, laid exactly over the model's paper; the model
// is drawn with the same perspective as the CSS so the two always line up.
//
// Units: one page is 1 wide and PAGE_H tall. x = 0 is the binding, +x is right,
// and z = 0 is the surface you read from.
import * as THREE from 'three';
import * as TX from './textures.js';
import { CONFIG } from './config.js';
import { motion, clamp, lerp, smooth, ease } from './util.js';
import { slab, polyShape, heartPts, roundRectPts, rbox, ball } from './kit.js';

export const PAGE_H = 1 / 0.74;
const T = 0.205, C = 0.078;                               // page block and cover thickness
const PINK = { strawberry: 0xe9a5c1, baby: 0xf5c8d9, deep: 0xd9809f, cream: 0xfff5e9, lavender: 0xc9b6e4, butter: 0xf5d58b, plum: 0x463650 };
const RINGS = 6, RING_X = 0.054, RING_R = 0.033;
const ringY = (i) => (i - (RINGS - 1) / 2) * 0.212;

/* ── Shapes ───────────────────────────────────────────────────────────────── */
/* A board with small corners at the binding and big soft ones at the fore edge. */
function boardPts(x0, x1, h, rIn, rOut, n = 10) {
  const pts = [], arc = (cx, cy, r, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(x1 - rOut, h / 2 - rOut, rOut, 0); arc(x0 + rIn, h / 2 - rIn, rIn, Math.PI / 2); arc(x0 + rIn, -h / 2 + rIn, rIn, Math.PI); arc(x1 - rOut, -h / 2 + rOut, rOut, Math.PI * 1.5);
  return pts;
}
const mirror = (pts) => pts.map(([x, y]) => [-x, y]).reverse();
/* Rub the corners off an outline: even spacing, then a few passes of averaging. */
export function rounded(pts, n = 96, passes = 10) {
  const len = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; len.push(len[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  let k = 0, out = Array.from({ length: n }, (_, i) => { const d = (i / n) * len[pts.length]; while (len[k + 1] < d) k++; const a = pts[k], b = pts[(k + 1) % pts.length], t = (d - len[k]) / (len[k + 1] - len[k] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; });
  for (let q = 0; q < passes; q++) out = out.map((c, i) => { const a = out[(i + n - 1) % n], b = out[(i + 1) % n]; return [(a[0] + c[0] * 2 + b[0]) / 4, (a[1] + c[1] * 2 + b[1]) / 4]; });
  return out;
}
export const softHeart = (size, passes = 9) => rounded(heartPts(size, 0, 0, 90), 108, passes);
export const softStar = (r) => rounded(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.58 : r * 1.12; return [Math.cos(a) * q, Math.sin(a) * q]; }), 60, 3);
/* Puff an outline up into a pillow: steep at the rim, full in the middle. */
export function pillow(pts, height, { cy = 0, rings = 14 } = {}) {
  const n = pts.length, pos = [0, cy, height], uv = [0, cy], idx = [];
  for (let r = 1; r <= rings; r++) { const k = Math.sin((r / rings) * Math.PI / 2), z = height * Math.pow(Math.max(0, 1 - k ** 2.7), 0.56); for (const [x, y] of pts) { pos.push(x * k, cy + (y - cy) * k, z); uv.push(x * k, y * k); } }
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  for (let r = 0; r < rings - 1; r++) for (let i = 0; i < n; i++) { const a = 1 + r * n + i, b = 1 + r * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function put(parent, geo, mat, x = 0, y = 0, z = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const node = (parent) => { const g = new THREE.Group(); parent.add(g); return g; };

/* Lettering pressed into the plaque. */
export function lettering(title, sub) {
  const [c, g] = TX.makeCanvas(1024, 416);
  g.fillStyle = '#463650'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 128;
  const fit = (font, text, max) => { do { g.font = font(size); size -= 3; } while (g.measureText(text).width > max && size > 24); };
  fit((s) => `600 ${s}px "Cormorant Garamond", Georgia, serif`, title, 950);
  g.fillText(title, 512, sub ? 168 : 208);
  if (sub) { size = 72; fit((s) => `italic 500 ${s}px "Cormorant Garamond", Georgia, serif`, sub, 930); g.fillStyle = '#6b4a63'; g.fillText(sub, 512, 290); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function printed(text, w = 1024, h = 128) {
  const [c, g] = TX.makeCanvas(w, h);
  g.clearRect(0, 0, w, h); g.fillStyle = '#8f3f66'; g.font = 'italic 600 84px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ── The model ────────────────────────────────────────────────────────────────
   `mat(name)` supplies materials, so the same book can sit on the garden table. */
export function bookModel({ rim = 0.07, mat, fine = true }) {
  const root = new THREE.Group(), seg = fine ? 7 : 4, h = PAGE_H + rim * 2, X0 = 0.014, X1 = 1 + rim * 0.9, R = rim < 0.06 ? 0.1 : 0.135;
  const front = node(root), back = node(root), fSkin = node(front), bSkin = node(back);
  const board = slab(polyShape(boardPts(X0, X1, h, 0.05, R)), C, { bevel: 0.038, seg });
  const inset = rim + 0.035, px0 = 0.135, panel = slab(polyShape(boardPts(px0, X1 - inset, h - inset * 2, 0.07, R * 0.82)), 0.026, { bevel: 0.02, seg: fine ? 5 : 3 });
  const lining = slab(polyShape(boardPts(X0 + 0.02, X1 - 0.028, h - 0.056, 0.045, R * 0.9)), 0.014, { bevel: 0.006, seg: 2 });
  const eyelet = new THREE.CircleGeometry(RING_R * 1.42, 20), cx = (px0 + X1 - inset) / 2;

  // front cover: z = 0 is the inside face, z = C the outside
  put(fSkin, board, mat('strawberry')); put(fSkin, panel, mat('panel'), 0, 0, C - 0.007); put(fSkin, lining, mat('baby'), 0, 0, -0.005);
  // a heart moulded in two steps: a soft lip, then the puffy heart itself
  put(fSkin, slab(polyShape(softHeart(0.68, 14)), 0.034, { bevel: 0.03, seg: fine ? 6 : 3 }), mat('strawberry'), cx, -0.225, C + 0.008);
  put(fSkin, pillow(softHeart(0.565), 0.105, { cy: 0.03, rings: fine ? 16 : 8 }), mat('deep'), cx, -0.225, C + 0.026);
  // the plaque, a separate piece resting on the panel
  put(fSkin, slab(polyShape(roundRectPts(0.73, 0.32, 0.085, 0, 0, 9)), 0.026, { bevel: 0.02, seg: fine ? 5 : 3 }), mat('baby'), cx, 0.335, C + 0.012);
  put(fSkin, slab(polyShape(roundRectPts(0.68, 0.272, 0.068, 0, 0, 9)), 0.04, { bevel: 0.018, seg: fine ? 5 : 3 }), mat('cream'), cx, 0.335, C + 0.022);
  const title = put(fSkin, new THREE.PlaneGeometry(0.62, 0.62 * 0.406), mat('title'), cx, 0.335, C + 0.0632); title.castShadow = false;
  put(fSkin, pillow(softStar(0.056), 0.032, { rings: 6 }), mat('butter'), cx + 0.3, 0.06, C + 0.018, 0.2);
  put(fSkin, pillow(softStar(0.04), 0.026, { rings: 6 }), mat('lavender'), cx - 0.31, 0.02, C + 0.018, -0.25);
  // back cover: z = 0 is the inside face, z = -C the outside
  const flip = node(bSkin); flip.rotation.y = Math.PI;                              // turn the outside details to face away
  const mBoard = slab(polyShape(mirror(boardPts(X0, X1, h, 0.05, R))), C, { bevel: 0.038, seg }), mPanel = slab(polyShape(mirror(boardPts(px0, X1 - inset, h - inset * 2, 0.07, R * 0.82))), 0.026, { bevel: 0.02, seg: 4 });
  put(flip, mBoard, mat('strawberry')); put(flip, mPanel, mat('panel'), 0, 0, C - 0.007);
  put(flip, pillow(softHeart(0.26), 0.055, { cy: 0.014, rings: fine ? 12 : 6 }), mat('deep'), -cx, 0.06, C + 0.018);
  const mark = put(flip, new THREE.PlaneGeometry(0.76, 0.095), mat('mark'), -cx, -0.17, C + 0.0225); mark.castShadow = false;
  put(bSkin, lining, mat('baby'), 0, 0, -0.009);
  for (let i = 0; i < RINGS; i++) { put(fSkin, eyelet, mat('hole'), RING_X, ringY(i), C + 0.001).castShadow = false; put(flip, eyelet, mat('hole'), -RING_X, ringY(i), C + 0.001).castShadow = false; }

  // spine: a soft rib that joins the covers behind the rings
  const spine = put(root, rbox(0.05, h - 0.05, 1, 0.024, 4), mat('strawberry'));
  spine.geometry = rbox(0.052, h - 0.04, T + C * 1.3, 0.026, 5);

  // page block: separate thick sheets, each a hair out of line with the next
  const LAYERS = 9, lt = T / LAYERS, stacks = [1, -1].map((side) => {
    const g = node(root);
    for (let i = 0; i < LAYERS; i++) {
      const out = Math.min(0.015 + ((i * 5) % 4) * 0.0055, rim * 0.62), pts = boardPts(0.006, 1 + out, PAGE_H + out * 1.7, 0.02, 0.06, 6);
      put(g, slab(polyShape(side > 0 ? pts : mirror(pts)), lt * 0.9, { bevel: lt * 0.4, seg: 3 }), mat(i % 2 ? 'paperB' : 'paperA'), 0, ((i * 3) % 3 - 1) * 0.0022, -T + i * lt);
    }
    return g;
  });

  // rings: rounded-rectangle loops that pass through both covers and around the spine
  const rings = node(root), rz = T / 2 + C + 0.036, loop = roundRectPts(RING_X * 2, rz * 2, RING_X * 0.98, 0, 0, 8).map(([x, z]) => new THREE.Vector3(x, 0, z));
  const ringGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true, 'centripetal'), fine ? 72 : 32, RING_R, fine ? 16 : 9, true);
  for (let i = 0; i < RINGS; i++) put(rings, ringGeo, mat('ring'), 0, ringY(i), -T / 2);

  // ribbon: a strip with a notched end, bent every frame it moves
  const RL = 0.5, rows = 26, ribbonGeo = new THREE.PlaneGeometry(0.082, RL, 4, rows), base = ribbonGeo.attributes.position.array.slice();
  const ribbon = put(root, ribbonGeo, mat('ribbon'), 0.63, 0, 0);
  function bend(sway = 0, drop = 0.06) {
    const p = ribbonGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3], v = 0.5 - base[i * 3 + 1] / RL, notch = v > 0.999 ? (1 - Math.abs(x) / 0.041) * 0.05 : 0, hang = Math.max(0, v - 0.42) / 0.58;
      p.setXYZ(i, x + Math.sin(v * 2.4) * hang * sway + Math.sin(hang * 3.1) * 0.012, -RL * v + notch, -drop * hang * hang + Math.sin(hang * 6.2 + sway * 9) * 0.016 * hang + Math.cos((x / 0.041) * 1.4) * 0.004);
    }
    p.needsUpdate = true; ribbonGeo.computeVertexNormals();
  }
  bend();
  ribbon.position.y = -PAGE_H / 2 + 0.335;

  /* f: front cover 0 shut … 1 open. b: back cover 0 lying … 1 closed over the top.
     left: share of the pages lying on the left. */
  function pose({ f = 0, b = 0, left = 0 }) {
    const lying = Math.min(f, 1 - b), settle = lerp(1, 0.52, lying);          // 1 when open flat; the block relaxes as it opens
    const TL = T * clamp(left, 0, 1) * settle, TR = T * settle - TL;
    front.position.z = -TL / 2; front.rotation.y = -Math.PI * f; fSkin.position.z = TL / 2;
    back.position.z = -TR / 2; back.rotation.y = -Math.PI * b; bSkin.position.z = -TR / 2;
    stacks[0].scale.z = Math.max(0.001, TR / T); stacks[0].visible = TR > 0.002;
    stacks[1].scale.z = Math.max(0.001, TL / T); stacks[1].visible = TL > 0.002;
    spine.position.set(lerp(b > 0.5 ? 0.002 : -0.002, 0, lying), 0, lerp(-T / 2, -T * 0.52 - 0.055, lying));
    spine.scale.z = lerp(1, 0.42, lying);
    rings.position.z = 0;
    ribbon.position.z = lerp(-T * 0.45, -0.034, lying); ribbon.visible = true; ribbon.position.x = b > 0.5 ? -0.63 : 0.63;
  }
  pose({});
  return { root, pose, bend, rings, ribbon, title, h, width: X1 };
}

/* ── Materials ────────────────────────────────────────────────────────────── */
function clayMaterials() {
  const bump = TX.noiseTexture(), rough = TX.mottleTexture();
  const clay = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.74, roughnessMap: rough, bumpMap: bump, bumpScale: 0.28, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffe9f1), clearcoat: 0.1, clearcoatRoughness: 0.55, ...o });
  const flat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...o });
  const S = CONFIG.scrapbook.cover, made = {
    strawberry: clay(0xe3a0bd), panel: clay(0xe9adc8), baby: clay(PINK.baby), deep: clay(0xd17d9e, { clearcoat: 0.22 }), cream: clay(PINK.cream, { sheen: 0 }),
    ring: clay(0xe6a5c1, { clearcoat: 0.18 }), butter: clay(PINK.butter), lavender: clay(PINK.lavender), hole: new THREE.MeshStandardMaterial({ color: 0xb9708f, roughness: 1 }),
    paperA: new THREE.MeshStandardMaterial({ color: 0xfff9f0, emissive: 0xfff5e9, emissiveIntensity: 0.1, roughness: 0.95 }), paperB: new THREE.MeshStandardMaterial({ color: 0xf0e4d6, roughness: 0.95 }),
    ribbon: new THREE.MeshPhysicalMaterial({ color: 0xe48fb0, roughness: 0.5, side: THREE.DoubleSide, sheen: 0.7, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffe3ee) }),
    title: flat(lettering(S.title, S.subtitle), { transparent: true }), mark: flat(printed(S.back), { transparent: true }),
  };
  return (name) => made[name];
}

/* The shadow on the desk: the book's outline, projected along the light and blurred at low
   resolution, so it is as soft as a lamp-lit room and follows every pose of the model. */
function softShadow(renderer, scene, light, { w = 5.2, h = 4.2, size = 192 } = {}) {
  const make = () => new THREE.WebGLRenderTarget(Math.round(size * w / h), size, { depthBuffer: false }), a = make(), b = make();
  const eye = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, -6, 6), ink = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  const blur = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, step: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec2 step; varying vec2 u; void main() { float s = 0.0, t = 0.0; for (int i = -7; i <= 7; i++) { float k = exp(-float(i * i) / 22.0); s += texture2D(map, u + step * float(i)).r * k; t += k; } gl_FragColor = vec4(vec3(s / t), 1.0); }',
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur), flat = new THREE.Scene(), plain = new THREE.Camera(), was = new THREE.Color(); flat.add(quad);
  const pass = (from, to, x, y) => { blur.uniforms.map.value = from.texture; blur.uniforms.step.value.set(x / from.width, y / from.height); renderer.setRenderTarget(to); renderer.render(flat, plain); };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { map: { value: a.texture }, color: { value: new THREE.Color(0x9b5560) }, opacity: { value: 0.4 } }, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 color; uniform float opacity; varying vec2 u; void main() { gl_FragColor = vec4(color, texture2D(map, u).r * opacity); \n#include <colorspace_fragment>\n }',
  }));
  return {
    mesh,
    update(floor, near) {
      // slide every point down the light onto the desk; `near` draws the shadow in towards the book
      const kx = -light.position.x / light.position.z * near, ky = -light.position.y / light.position.z * near;
      eye.matrixWorldInverse.set(1, 0, kx, -kx * floor, 0, 1, ky, -ky * floor, 0, 0, 1, 0, 0, 0, 0, 1); eye.matrixWorld.copy(eye.matrixWorldInverse).invert();
      const alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.getClearColor(was);
      renderer.shadowMap.autoUpdate = false; scene.overrideMaterial = ink; renderer.setClearColor(0x000000, 1); renderer.setRenderTarget(a); renderer.render(scene, eye); scene.overrideMaterial = null;
      pass(a, b, 1, 0); pass(b, a, 0, 1); pass(a, b, 1.7, 0); pass(b, a, 0, 1.7);
      renderer.setRenderTarget(null); renderer.setClearColor(was, alpha); renderer.shadowMap.autoUpdate = auto;
    },
  };
}

/* ── The view that sits behind (and over) the pages ───────────────────────── */
export function createLoveBook(stage) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
  const canvas = renderer.domElement, over = document.createElement('canvas'), ink = over.getContext('2d');
  canvas.className = 'book-body'; over.className = 'book-rings';
  for (const c of [canvas, over]) c.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 0.5, 20), mat = clayMaterials();
  {
    // soft boxes to give the clay its rounded highlights
    const env = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer);
    env.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0xcfc6d2, side: THREE.BackSide })));
    for (const [x, y, z, s, c, k] of [[-5, 6, 5, 5, 0xfffaf4, 3.0], [6, 2, 6, 3.4, 0xfff0f6, 1.5], [0, -7, 3, 4, 0xe6d6f6, 0.8]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
    scene.environment = pm.fromScene(env, 0.05).texture; scene.environmentIntensity = 0.72; pm.dispose();
  }
  const sun = new THREE.DirectionalLight(0xfffaf2, 1.95); sun.position.set(-1.7, 2.3, 4.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.9, right: 1.9, top: 1.6, bottom: -1.6, near: 1, far: 9 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 9;
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xd9c3d3, 0.85));
  // on the desk: the book's soft shadow, and a wider pool of shade where it rests
  const cast = softShadow(renderer, scene, sun), desk = cast.mesh; let near = 1;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TX.contactTexture(), color: 0x9c6260, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(desk, blob);

  // rings as seen above the paper, with their punched holes and a soft shadow on the page
  const clip = new THREE.Plane(), overMat = mat('ring').clone(); overMat.clippingPlanes = [clip];
  const pageLayer = new THREE.Group(), holeMat = new THREE.MeshBasicMaterial({ color: 0xb98a9b, transparent: true, opacity: 0.55 }), shadeMat = new THREE.MeshBasicMaterial({ map: TX.contactTexture(), color: 0x5a3040, transparent: true, opacity: 0.42, depthWrite: false });
  for (let i = 0; i < RINGS; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.13), shadeMat); s.position.set(0.012, ringY(i) - 0.02, 0.002); pageLayer.add(s);
    for (const x of [-1, 1]) { const o = new THREE.Mesh(new THREE.CircleGeometry(RING_R * 1.3, 18), holeMat); o.position.set(x * RING_X, ringY(i), 0.003); pageLayer.add(o); }
  }

  let model = null, tilt = null, slide = null, single = false, phone = false, stretch = 1, W = 0, Hh = 0, pw = 1;
  let kind = 'front', left = 0, anim = null, raf = 0, last = 0, clock = 0, awake = false;
  const aim = { x: 0, y: 0 }, lean = { x: 0, y: 0 };

  function build(mode) {
    single = mode !== 'spread'; phone = mode === 'phone';
    if (tilt) scene.remove(tilt);
    tilt = new THREE.Group(); slide = new THREE.Group(); tilt.add(slide); scene.add(tilt);
    model = bookModel({ rim: single ? 0.045 : 0.07, mat });
    slide.add(model.root, pageLayer);
    stage.prepend(canvas); stage.append(over);
    resize();
  }
  function resize() {
    pw = single ? stage.offsetWidth : stage.offsetWidth / 2;
    const mx = Math.round(pw * (single ? 0.6 : 0.34)), my = Math.round(pw * 0.4), P = single && !phone ? 1800 : 2600; // must match `perspective` in the CSS
    stretch = phone ? stage.offsetHeight / pw / PAGE_H : 1;                            // a phone's page is taller than the book's own
    W = stage.offsetWidth + mx * 2; Hh = stage.offsetHeight + my * 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, Hh, false);
    over.width = canvas.width; over.height = canvas.height;
    for (const c of [canvas, over]) Object.assign(c.style, { left: `${-mx}px`, top: `${-my}px`, width: `${W}px`, height: `${Hh}px` });
    camera.aspect = W / Hh; camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Hh / 2 / P)); camera.position.set(0, 0, P / pw); camera.near = P / pw - 3; camera.far = P / pw + 3; camera.updateProjectionMatrix();
  }

  /* Everything about the pose follows from how far each cover has turned. */
  function draw(f, b, share, lift = 0, sway = 0, reach = 0) {
    const open = Math.min(f, 1 - b), k = smooth(0.1, 0.95, open), side = b > 0.0001 && f > 0.999 ? -1 : 1;
    const flat = phone ? -0.0524 : single ? -0.087 : -0.122;                           // the reading tilt: 3°, 5° or 7°, as in the CSS
    model.pose({ f, b, left: share });
    const bob = kind !== 'open' && !anim && !motion.reduced ? Math.sin(clock * 1.1) * 0.008 : 0;
    tilt.rotation.set(lerp(-0.34, flat, k) + reach * 0.16 + lean.x * (1 - k), lerp(-0.52 * side, 0, k) + lean.y * (1 - k), lerp(0.045 * side, 0, k));
    tilt.position.set(0, lerp(single ? 0.03 : 0.045, 0, k) + bob, lerp(0.1, 0, k) + lift);
    tilt.scale.setScalar(lerp(phone ? 0.79 * Math.min(1, stretch) : single ? 0.86 : 0.95, 1, k) - Math.sin(Math.PI * clamp(open, 0, 1)) * 0.17 - reach * 0.075);
    const shut = side > 0 ? -0.5 - (single ? 0 : 0.01) : 0.5 + (single ? 0 : 0.01);
    slide.position.x = single ? shut : lerp(shut, 0, k);
    model.bend(sway, lerp(0.1, 0.03, k));
    // on a phone the pages lengthen to fill the screen as the book opens; shut, it keeps its own shape
    const tall = lerp(1, stretch, k), ring = 1 / tall;
    slide.scale.y = tall; for (const m of [...model.rings.children, ...pageLayer.children]) m.scale.y = ring;
    model.ribbon.scale.y = ring; model.ribbon.position.y = -PAGE_H / 2 + (0.5 - (phone ? lerp(0.165, 0.1, k) : 0.165)) * ring;
    const floor = lerp(-0.6, -(T * 0.52 + C + 0.11), k);
    desk.position.z = floor; blob.position.set(single ? lerp(0, slide.position.x + 0.5, k) : 0, -0.03, floor + 0.004);
    blob.scale.set((single ? 1.45 : lerp(1.5, 2.6, k)) * (1 + lift * 0.3), 1.95 * tall * (1 + lift * 0.3), 1); blob.material.opacity = 0.5 - lift * 0.7; desk.material.uniforms.opacity.value = 0.44 - lift * 0.5; near = lerp(0.42, 0.8, k);
  }
  function render(withRings) {
    pageLayer.visible = false;
    if (withRings) {
      // the part of each ring above the paper goes on its own canvas, in front of the pages
      const keep = [desk.visible, blob.visible], kids = model.root.children.map((c) => [c, c.visible]);
      desk.visible = blob.visible = false; kids.forEach(([c]) => { c.visible = c === model.rings; }); pageLayer.visible = true;
      tilt.updateMatrixWorld(true);
      clip.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).applyQuaternion(tilt.quaternion), slide.localToWorld(new THREE.Vector3(0, 0, 0.002)));
      model.rings.children.forEach((r) => { r.material = overMat; });
      renderer.render(scene, camera);
      ink.clearRect(0, 0, over.width, over.height); ink.drawImage(canvas, 0, 0);
      model.rings.children.forEach((r) => { r.material = mat('ring'); });
      kids.forEach(([c, v]) => { c.visible = v; }); [desk.visible, blob.visible] = keep; pageLayer.visible = false;
    }
    desk.visible = blob.visible = false; scene.updateMatrixWorld(); cast.update(desk.position.z, near); desk.visible = blob.visible = true;
    renderer.render(scene, camera);
  }
  const still = () => { draw(kind === 'front' ? 0 : 1, kind === 'back' ? 1 : 0, left); render(kind === 'open'); };

  function loop(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; clock += dt;
    if (anim) {
      anim.t = Math.min(1, anim.t + dt / anim.time);
      anim.step(anim.t);
      render(false);
      if (anim.t >= 1) { const done = anim.done; anim = null; done(); }
    } else if (kind !== 'open') {
      lean.x = lerp(lean.x, aim.x, 1 - Math.exp(-dt * 5)); lean.y = lerp(lean.y, aim.y, 1 - Math.exp(-dt * 5));
      still();
    }
    if (awake && (anim || (kind !== 'open' && !motion.reduced))) wake();
  }
  function wake() { if (!raf) { last = last || performance.now(); raf = requestAnimationFrame(loop); } }

  stage.addEventListener('pointermove', (e) => {
    if (kind === 'open' || motion.reduced || e.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    aim.y = ((e.clientX - r.left) / r.width - 0.5) * 0.2; aim.x = ((e.clientY - r.top) / r.height - 0.5) * 0.14;
  });
  stage.addEventListener('pointerleave', () => { aim.x = aim.y = 0; });

  return {
    build, resize,
    get busy() { return !!anim; },
    /* Jump any movement in progress to its end. */
    finish() { if (!anim) return; const a = anim; anim = null; a.step(1); a.done(); },
    /* Move to a state: 'front' (closed), 'open' or 'back'. Resolves through `then` once settled. */
    show(next, share, { animate = true, then = () => {} } = {}) {
      this.finish();
      const from = kind, was = left;
      awake = true; last = performance.now();
      if (from === next || !animate || motion.reduced) { kind = next; left = next === 'front' ? 0 : next === 'back' ? 1 : share; still(); then(); wake(); return; }
      ink.clearRect(0, 0, over.width, over.height);
      const opening = next === 'open', cover = from === 'front' || next === 'front' ? 'f' : 'b', to = opening ? share : next === 'front' ? 0 : 1;
      anim = {
        t: 0, time: opening ? 2.5 : 2.0,
        step(t) {
          // played forwards to open and backwards to close: lift, lean in, swing, settle
          const u = opening ? t : 1 - t, swing = ease.inOut(smooth(0.2, 0.9, u) * 0.72 + clamp((u - 0.2) / 0.7, 0, 1) * 0.28), lift = Math.sin(Math.PI * clamp(u * 1.04, 0, 1)) ** 1.3 * 0.15;
          const reach = Math.sin(Math.PI * clamp(u / 0.55, 0, 1)) ** 2, share2 = lerp(was, to, opening ? smooth(0.9, 1, t) : smooth(0, 0.12, t));
          lean.x *= 0.9; lean.y *= 0.9;
          draw(cover === 'f' ? swing : 1, cover === 'b' ? 1 - swing : 0, share2, lift, Math.sin(t * 9) * 0.12 * (1 - t) * smooth(0.05, 0.3, t), reach);
        },
        done() { kind = next; left = to; lean.x = lean.y = 0; still(); then(); wake(); },
      };
      wake();
    },
    /* The page block shifts from right to left as you read. */
    turn(share) { if (kind === 'open' && !anim) { left = share; still(); } },
    sleep() { awake = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (anim) this.finish(); },
    _peek: (f, b, share, lift, sway, reach) => { awake = false; draw(f, b, share, lift, sway, reach); render(false); },
  };
}
