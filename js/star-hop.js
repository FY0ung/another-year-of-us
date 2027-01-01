// Star Hop, as it looks: a small pastel sky with clay islands, clouds and planets. The rules are in js/star-hop-rules.js; js/arcade.js puts it on the monitor and on the screen.
// It is a scene of its own, drawn by the same renderer as everything else. Whoever plays is the real figure from the house, moved and animated by the same js/life-motion.js.
import * as THREE from 'three';
import * as TX from './textures.js';
import { clamp, lerp, mulberry32, smooth } from './util.js';
import { CLAY, satin, swatch, add, group, ball, cyl, rod, tube, turned, slab, puff, bloom, polyShape, heartPts, merging } from './kit.js';
import { createMotion } from './life-motion.js';
import { createFace } from './life-faces.js';
import { createRun } from './star-hop-rules.js';

const { sin, cos, PI, max, min, hypot, exp, atan2, tan, atan } = Math;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const LILAC = 0xcdbcf2, ROSE = 0xf7b9cf, SKY = 0xb4d6f6, MINT = 0xbfe6d2, CREAM = 0xfff6ea, BUTTER = 0xffe08a;
const starPts = (r, inner = 0.56) => Array.from({ length: 60 }, (_, i) => { const a = i / 60 * 2 * PI, k = (cos(a * 5) + 1) / 2, q = r * lerp(inner, 1, k ** 1.25); return [sin(a) * q, cos(a) * q]; });

/* A generator, like the house: whoever builds it can do it a little at a time. `viewer(aspect)` in the result says how wide the lens is. */
export function* createStarHop({ Q, environment, sound = () => {} }) {
  const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 260), made = [], keep = (x) => (made.push(x), x), rnd = mulberry32(11);
  scene.environment = environment; scene.environmentIntensity = 0.24; scene.fog = new THREE.Fog(swatch(0xd9c3f5, 1.15), 22, 80);
  const listeners = new Set(), tell = (what, more) => { heard(what, more); listeners.forEach((f) => f(what, more)); };
  const run = createRun(undefined, tell);

  /* ── Light ──────────────────────────────────────────────────────────────── */
  const hemi = new THREE.HemisphereLight(0xe6ebff, 0xffc4e0, 1.4), sun = new THREE.DirectionalLight(0xfff0dd, 1.75); scene.add(hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.mobile ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  const SUN = V3(5.5, 13, 6.5);

  /* ── The sky ────────────────────────────────────────────────────────────── */
  yield;
  { // baby blue above, lavender in the middle, pink where the clouds are
    const g = keep(new THREE.SphereGeometry(200, 40, 28)), p = g.attributes.position, c = new THREE.Color(), colour = [], stops = [[-1, 0xffc2dc], [-0.2, 0xffbedb], [0, 0xefbdf0], [0.13, 0xc9b2f8], [0.3, 0xa3bffb], [1, 0x8ab8f8]].map(([at, h]) => [at, swatch(h, 1.4)]);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 200; let n = 0; while (n < stops.length - 2 && y > stops[n + 1][0]) n++; c.lerpColors(stops[n][1], stops[n + 1][1], smooth(stops[n][0], stops[n + 1][0], y)); colour.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); const dome = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))); dome.renderOrder = -5; scene.add(dome);
  }
  const spark = keep(TX.sparkleTexture(128)), halo = keep(TX.glowTexture(128));
  yield;
  const twinkles = []; for (let i = 0; i < 2; i++) {
    const pts = []; for (let n = 0; n < 130; n++) { const a = rnd() * 2 * PI, h = 0.12 + rnd() * 0.8, r = 150; pts.push(cos(a) * r * cos(h), sin(h) * r, sin(a) * r * cos(h) - 15); }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const m = keep(new THREE.PointsMaterial({ map: spark, size: i ? 5.5 : 3.4, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, color: 0xfff4e2 })); twinkles.push(m); scene.add(new THREE.Points(g, m));
  }
  const still = group(scene), white = satin(0xfffbff, { glow: 0.16 }), mist = satin(0xe6d3f7, { glow: 0.12 }), cream = satin(CREAM, { glow: 0.1 }), pink = satin(ROSE, { glow: 0.16 }), lilac = satin(LILAC, { glow: 0.16 }), blue = satin(SKY, { glow: 0.16 }), mint = satin(MINT, { glow: 0.16 }), dark = satin(0x6f5a8a, { glow: 0.1 });
  const tones = [pink, lilac, blue, mint];
  yield;
  { // planets, far and near, and a sea of cloud below
    const ring = (r) => turned([[r * 1.35, 0.03 * r], [r * 1.62, 0.05 * r], [r * 1.9, 0.02 * r], [r * 1.9, -0.02 * r], [r * 1.62, -0.05 * r], [r * 1.35, -0.03 * r]], 60, 14);
    for (const [x, y, z, r, a, b, tilt] of [[-27, 13, -58, 7.5, lilac, pink, 0.4], [30, 20, -72, 6, pink, cream, -0.5], [17, 3, -42, 1.9, blue, cream, 0.5], [-13, 7, -37, 1.3, mint, lilac, -0.3], [-15, -1, -16, 1.1, pink, blue, 0.35], [13, 6.5, -14, 0.9, lilac, cream, -0.45]]) { yield; const g = group(still, [x, y, z]); g.rotation.set(0.35, 0, tilt); add(g, ball(r, 40, 28), a, { cast: false, receive: false }); add(g, ring(r), b, { cast: false, receive: false }); }
    yield; const one = keep(puff(1, 5, Q.mobile ? 8 : 12, 0.1)), n = Q.mobile ? 70 : 110, sea = new THREE.InstancedMesh(one, mist, n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) { const a = rnd() * 2 * PI, d = 7 + rnd() * 46, s = 2.2 + rnd() * 4.6; m.compose(V3(cos(a) * d, -9 - rnd() * 3.5 + d * 0.03, -17 + sin(a) * d), q.setFromAxisAngle(V3(0, 1, 0), rnd() * 6), V3(s * 1.5, s * 0.62, s)); sea.setMatrixAt(i, m); } sea.computeBoundingSphere(); scene.add(sea);
  }
  const drifting = [];
  for (let i = 0; i < 9; i++) { yield; const g = group(scene, [(i % 2 ? 1 : -1) * (6.5 + rnd() * 9), -1.5 + rnd() * 9, 4 - i * 5.2]), s = 0.7 + rnd() * 0.9; g.userData.keep = true; [[-1, 0, 0.62], [-0.25, 0.28, 0.85], [0.62, 0.1, 0.72], [1.25, -0.08, 0.46]].forEach(([x, y, r], k) => add(g, puff(r, i * 7 + k, 8, 0.06), white, { p: [x, y, k % 2 * 0.2], s: [1, 0.82, 0.9], cast: false, receive: false })); g.scale.setScalar(s); yield* merging(g); drifting.push({ g, x: g.position.x, k: rnd() * 6 }); }

  /* ── What they stand on ─────────────────────────────────────────────────── */
  /* y = 0 is the top. It is flat as far as the rules say one can stand. */
  const cloudTop = (g, r, mat, seed) => { add(g, turned([[0, 0], [r * 0.84, 0], [r * 0.96, -0.05], [r * 1.0, -0.15], [r * 0.9, -0.3], [r * 0.5, -0.42], [0, -0.45]], 44, 40), mat); const n = Math.round(r * 9); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, q = 0.25 + 0.07 * sin(i * 2.4 + seed); add(g, puff(q, seed + i, 7, 0.05), mat, { p: [cos(a) * r * 0.86, -0.04 - q * 0.92, sin(a) * r * 0.86], cast: i % 2 === 0 }); } };
  function* isle(g, r, icing, clay, seed) {
    add(g, turned([[0, 0], [r * 0.9, 0], [r * 0.975, -0.035], [r, -0.12], [r * 0.985, -0.24], [r * 0.9, -0.33], [0, -0.33]], 64, 50), icing); yield;
    add(g, turned([[r * 0.93, -0.24], [r * 0.9, -0.5], [r * 0.72, -r * 0.48], [r * 0.5, -r * 0.72], [r * 0.24, -r * 0.98], [0, -r * 1.05]], 48, 40), clay); yield;
    const n = Math.round(r * 8.5); for (let i = 0; i < n; i++) { const a = (i + 0.3 * sin(i * 3)) / n * 2 * PI, s = 0.13 + 0.05 * sin(i * 1.9 + seed); add(g, ball(1, 16, 12), icing, { p: [cos(a) * r * 0.945, -0.27, sin(a) * r * 0.945], s: [s, s * (1.5 + 0.7 * sin(i * 2.7 + seed)), s] }); } yield;          // like icing running over a cake
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, h = 0.35 + (i % 3) * 0.2; add(g, puff(0.16 + 0.1 * (i % 3), seed + i, 7, 0.1), [lilac, pink, blue][i % 3], { p: [cos(a) * r * (0.9 - h * 0.45), -r * h - 0.1, sin(a) * r * (0.9 - h * 0.45)] }); }
  }
  const tree = (g, x, z, s, leaf) => { const t = group(g, [x, 0, z]); t.scale.setScalar(s); add(t, rod(0.05, 0.42, 12), cream); add(t, puff(0.27, x * 9 + 40, 7, 0.08), leaf, { p: [0, 0.58, 0] }); add(t, puff(0.18, x * 5 + 12, 7, 0.08), leaf, { p: [0.17, 0.42, 0.06] }); add(t, puff(0.15, z * 7 + 3, 7, 0.08), leaf, { p: [-0.17, 0.46, 0.03] }); };
  const mushroom = (g, x, z, s, cap) => { const t = group(g, [x, 0, z]); t.scale.setScalar(s); add(t, turned([[0, 0], [0.07, 0], [0.05, 0.1], [0.055, 0.17], [0, 0.18]], 18), cream); add(t, turned([[0, 0.3], [0.09, 0.275], [0.16, 0.2], [0.17, 0.15], [0.13, 0.135], [0, 0.15]], 26), cap); for (const [a, b] of [[0.4, 0.09], [2.4, 0.1], [4.5, 0.085]]) add(t, ball(0.026, 10, 8), white, { p: [cos(a) * b, 0.265, sin(a) * b], s: [1, 0.55, 1] }); };
  const DECOR = { // everything stands near the edge, out of the way
    home: (g) => { tree(g, -1.75, -0.75, 1.25, pink); tree(g, -1.95, 0.15, 0.9, lilac); mushroom(g, 1.85, 0.55, 1.1, pink); mushroom(g, 1.7, 0.95, 0.75, blue); for (const [x, z, c] of [[-1.3, -1.3, CLAY.butter], [1.9, -0.1, LILAC], [-1.55, 1.15, ROSE], [1.2, 1.6, SKY], [-0.8, 1.9, CLAY.butter]]) bloom(g, c, [x, 0.03, z], { size: 1.7 }); },
    meadow: (g) => { tree(g, 1.72, 0.55, 1.1, mint); tree(g, -1.7, -0.95, 1.0, pink); mushroom(g, -1.75, 0.75, 1, lilac); for (const [x, z, c] of [[1.55, -1.1, CLAY.butter], [-1.25, 1.45, ROSE], [1.2, 1.5, SKY], [-0.6, -1.85, LILAC]]) bloom(g, c, [x, 0.03, z], { size: 1.6 }); },
    garden: (g) => { tree(g, -1.85, -0.85, 1.05, lilac); tree(g, 1.85, 0.75, 1.15, pink); mushroom(g, 1.95, -0.15, 0.9, pink); for (const [x, z, c] of [[-1.95, 0.55, CLAY.butter], [-1.2, 1.7, SKY], [0.95, -1.9, ROSE]]) bloom(g, c, [x, 0.03, z], { size: 1.6 }); },
    wish: (g) => { tree(g, -2.0, -0.9, 1.35, pink); tree(g, 2.0, -0.95, 1.3, lilac); tree(g, -2.2, 0.0, 0.9, blue); mushroom(g, 2.2, 0.1, 1.15, pink); mushroom(g, -1.45, -1.8, 1, lilac); for (const [x, z, c] of [[1.35, -1.9, CLAY.butter], [-0.6, -2.2, ROSE], [0.7, -2.2, SKY], [-1.6, 1.6, LILAC], [1.7, 1.55, CLAY.butter], [-2.2, 0.8, ROSE]]) bloom(g, c, [x, 0.03, z], { size: 1.8 }); },
  };
  const grounds = new Map(); let count = 0;
  for (const p of run.platforms) {
    yield; const moves = p.move || p.kind === 'spring', g = group(moves ? scene : still, [p.x, p.y, p.z]), i = count++; if (moves) g.userData.keep = true;
    if (p.kind === 'isle') { yield* isle(g, p.r, [mint, pink, lilac, mint][i % 4], [lilac, blue, pink, lilac][i % 4], i); yield; DECOR[p.id]?.(g); }
    else if (p.kind === 'planet') {
      const r = p.r, [a, b] = [[pink, cream], [blue, lilac], [lilac, pink]][i % 3]; add(g, turned([[0, 0], [r * 0.86, 0], [r * 0.97, -0.06], [r * 1.02, -0.2], [r * 1.03, -0.32], [r * 0.96, -0.6]], 46, 40), a); yield; add(g, turned([[r * 0.965, -0.58], [r * 0.8, -0.92], [r * 0.5, -1.18], [0, -1.3]], 46, 30), b); yield;
      const o = group(g, [0, -0.52, 0]); o.rotation.set(0.14, 0, -0.16); add(o, turned([[r * 1.14, 0.02], [r * 1.3, 0.035], [r * 1.44, 0.01], [r * 1.44, -0.01], [r * 1.3, -0.035], [r * 1.14, -0.02]], 56, 14), cream); for (const [x, z, q] of [[0.3, 0.25, 0.13], [-0.35, -0.2, 0.1], [-0.1, 0.5, 0.07]]) add(g, cyl(q, q, 0.012, 22), b, { p: [x * r, 0.001, z * r], cast: false });
    } else if (p.kind === 'spring') { cloudTop(g, p.r, pink, i); add(g, slab(polyShape(heartPts(0.62)), 0.05, { bevel: 0.022, seg: 4 }), white, { p: [0, -0.012, 0.03], r: [-PI / 2, 0, 0] }); }
    else cloudTop(g, p.r, p.move ? blue : white, i * 13);
    if (moves) yield* merging(g); grounds.set(p, { g, moves, press: 0, pace: 0 });
  }

  /* ── What is in the way ─────────────────────────────────────────────────── */
  const moons = []; for (const m of run.moons) { // a sleepy little moon
    yield; const g = group(scene); g.userData.keep = true; add(g, ball(m.r, 34, 26), satin(0xfff0bd, { glow: 0.22 })); for (const [a, b, q] of [[2.2, 0.5, 0.08], [3.6, 0.2, 0.06], [4.4, 0.8, 0.07], [1.4, 1.0, 0.05]]) add(g, ball(q, 14, 10), satin(0xf3d894, { glow: 0.18 }), { p: [sin(a) * cos(b) * m.r * 0.93, sin(b) * m.r * 0.93, cos(a) * cos(b) * m.r * 0.93], s: [1, 1, 1], cast: false });
    for (const s of [-1, 1]) { add(g, tube([-1, 0, 1].map((k) => { const x = s * 0.115 + k * 0.045, y = 0.03 - 0.022 * (1 - k * k); return [x, y, Math.sqrt(m.r ** 2 - x * x - y * y) + 0.002]; }), 0.009, 10, 6), dark, { cast: false }); add(g, ball(0.035, 12, 8), pink, { p: [s * 0.175, -0.05, 0.27], s: [1, 0.65, 0.4], cast: false }); } add(g, tube([[-0.03, -0.055, m.r - 0.004], [0, -0.07, m.r - 0.006], [0.03, -0.055, m.r - 0.004]], 0.008, 10, 6), dark, { cast: false }); yield* merging(g); moons.push(g);
  }
  const arms = []; for (const a of run.arms) { // a stick of candy on a post
    yield; const post = group(scene, [a.p.x, a.p.y, a.p.z]), g = group(post); g.userData.keep = true; add(post, turned([[0, 0.42], [0.13, 0.41], [0.18, 0.34], [0.15, 0.25], [0.2, 0.05], [a.post, 0.02], [a.post, 0], [0, 0]], 30), lilac);
    const n = 8, w = (a.long - 0.12) / n; for (let i = 0; i < n; i++) add(g, cyl(0.1, 0.1, w * 1.01, 20), i % 2 ? white : pink, { p: [0, a.high, 0.12 + w * (i + 0.5)], r: [PI / 2, 0, 0] }); add(g, ball(0.17, 24, 18), satin(BUTTER, { glow: 0.24 }), { p: [0, a.high, a.long] }); yield* merging(g); arms.push(g);
  }

  /* ── Stars, flags and the wish ──────────────────────────────────────────── */
  yield; const starGeo = keep(slab(polyShape(starPts(0.3)), 0.16, { bevel: 0.07, seg: 5 })); starGeo.translate(0, 0, -0.08);
  const gold = keep(new THREE.MeshStandardMaterial({ color: swatch(0xffd965, 1.1), emissive: 0xffc63d, emissiveIntensity: 0.62, roughness: 0.6 }));
  const glowing = (parent, size, colour, opacity) => { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: halo, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); s.scale.setScalar(size); s.userData.keep = true; parent.add(s); return s; };
  const stars = run.stars.map((s, i) => { const g = group(scene); g.userData.keep = true; const m = add(g, starGeo, gold); return { s, g, m, glow: glowing(g, 1.5, 0xffdf9a, 0.42), i, gone: 0 }; });
  yield; const flags = new Map(); for (const p of run.platforms) if (p.check && p.id !== 'home' && p.id !== 'wish') { const g = group(scene, [p.x + p.check[0] + 0.95, p.y, p.z + p.check[1] - 0.2]), f = group(g, [0, 0.22, 0]); g.userData.keep = true; add(g, rod(0.028, 1.12, 12), cream); add(g, ball(0.05, 16, 12), gold, { p: [0, 1.13, 0] }); add(g, cyl(0.13, 0.16, 0.05, 22), lilac, { p: [0, 0.025, 0] }); add(f, slab(polyShape([[0, 0], [0.46, 0.05], [0.37, 0.18], [0.46, 0.32], [0, 0.36]]), 0.03, { bevel: 0.012 }), pink, { p: [0.02, 0, -0.015] }); add(f, slab(polyShape(heartPts(0.15)), 0.02, { bevel: 0.008 }), white, { p: [0.18, 0.18, 0.012], cast: false }); flags.set(p, { f, up: 0 }); }
  yield; const G = run.goal, wish = group(scene, [G.p.x + G.x, G.p.y, G.p.z + G.z]); wish.userData.keep = true;
  add(wish, turned([[0, 0.16], [0.46, 0.16], [0.52, 0.12], [0.5, 0.07], [0.62, 0.05], [0.64, 0], [0, 0]], 40), cream); const wishStar = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.2, roughness: 0.55 })), big = add(wish, starGeo, wishStar, { p: [0, 1.35, 0], s: 2.5 }), bigGlow = glowing(wish, 5, 0xffdca0, 0); bigGlow.position.y = 1.35;
  yield; const beamTex = keep((() => { const [c, x] = TX.makeCanvas(4, 128), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.85)'); x.fillStyle = g; x.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })());
  const beam = add(wish, new THREE.CylinderGeometry(0.62, 0.5, 9, 30, 1, true), keep(new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffe2b0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })), { p: [0, 4.6, 0], cast: false, receive: false });
  const PALE = swatch(0xd9cdf0), LIT = swatch(0xffdc70, 1.1);
  yield* merging(still);

  /* ── Bits that fly about: little clay stars and hearts ──────────────────── */
  const MANY = 150, bitGeo = keep(slab(polyShape(starPts(0.075)), 0.03, { bevel: 0.012, seg: 2 })), bits = new THREE.InstancedMesh(bitGeo, keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.12 })), MANY), bit = Array.from({ length: MANY }, () => ({ p: V3(0, -99, 0), v: V3(0, 0, 0), age: 1, life: 1, s: 1, r: 0 })), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), one3 = V3(0, 0, 0), hues = [0xffd965, ROSE, LILAC, SKY, 0xffffff].map((c) => swatch(c)); let next = 0;
  bits.frustumCulled = false; for (let i = 0; i < MANY; i++) { bits.setColorAt(i, hues[i % 5]); bits.setMatrixAt(i, m4.makeScale(0, 0, 0)); } scene.add(bits);
  const burst = (x, y, z, n, { out = 2.2, up = 2.4, s = 1, life = 0.8, wide = 0.15 } = {}) => { for (let i = 0; i < n; i++) { const b = bit[next = (next + 1) % MANY], a = rnd() * 2 * PI, k = 0.4 + rnd() * 0.6; b.p.set(x + cos(a) * wide, y + rnd() * wide, z + sin(a) * wide); b.v.set(cos(a) * out * k, up * (0.4 + rnd() * 0.8), sin(a) * out * k); b.age = 0; b.life = life * (0.7 + rnd() * 0.6); b.s = s * (0.7 + rnd() * 0.7); b.r = rnd() * 6; } };

  /* ── Whoever plays ──────────────────────────────────────────────────────── */
  const players = new Map(); let who = null, calm = false, clock = 0, mode = 'attract', since = 0, hopAt = 0;             // mode: attract (nobody in it) · playing · paused · won
  /* The figure is lent by the house: it goes back where it was with leave(). */
  function enter(id, fig, nature) { if (!players.has(id)) players.set(id, { id, fig, motion: createMotion(fig, nature, rnd), face: createFace(fig, nature, rnd) }); who = players.get(id); who.home = fig.root.parent; scene.add(fig.root); fig.root.visible = true; begin(); }
  function leave() { if (!who) return; who.motion.fly = null; who.motion.reset(); who.face.laugh(false); who.home.add(who.fig.root); who = null; mode = 'attract'; since = 0; from.copy(eye.position); fromLook.copy(seen); }
  function begin() { run.restart(); mode = 'playing'; since = 0; hopAt = 0; glide.x = 0; for (const s of stars) { s.gone = 0; } for (const f of flags.values()) f.up = 0; who.motion.place(run.body.x, run.body.z, PI); who.motion.reset(); who.face.laugh(false); who.face.feel('happy', 3); from.copy(eye.position); fromLook.copy(seen); arriving = 1.5; }
  let arriving = 0;
  function heard(what, more) {
    const b = run.body, face = who?.face, M = who?.motion; if (!who) return;
    if (what === 'jump') { sound('hop'); burst(b.x, b.y + 0.05, b.z, 4, { out: 1, up: 0.8, s: 0.6, life: 0.4 }); }
    if (what === 'land') { M.land(more); if (more > 0.12) burst(b.x, b.y + 0.04, b.z, 5 + Math.round(more * 5), { out: 1.7, up: 0.7, s: 0.6, life: 0.42, wide: 0.25 }); const g = grounds.get(run.body.on); if (g) g.pace -= 0.8 + more * 1.4; }
    if (what === 'spring') { sound('boing'); grounds.get(more).pace -= 5; face.feel('delighted', 1.2); burst(b.x, b.y + 0.1, b.z, 12, { out: 2.4, up: 1.6, s: 0.9 }); }
    if (what === 'star') { sound('star', { n: run.count - 1 }); face.feel('delighted', 1); burst(more.p.at.x + more.x, more.p.at.y + more.y, more.p.at.z + more.z, 14, { out: 2.1, up: 2.4, s: 1 }); }
    if (what === 'ready') { sound('chime'); face.feel('surprised', 0.8); }
    if (what === 'hit') { sound('bonk'); face.feel('surprised', 0.9); burst(b.x, b.y + 1.1, b.z, 7, { out: 1.8, up: 1.8, s: 0.8 }); }
    if (what === 'fall') face.feel('surprised', 0.5);
    if (what === 'back') { sound('hop'); arriving = 0.9; from.copy(eye.position); fromLook.copy(seen); M.place(b.x, b.z, PI); burst(b.x, b.y + 0.6, b.z, 12, { out: 1.6, up: 1.6 }); face.feel('curious', 1.2); }
    if (what === 'check') { sound('chime'); burst(more.at.x + more.check[0] + 0.95, more.at.y + 1.1, more.at.z + more.check[1], 10, { out: 1.5, up: 2 }); }
    if (what === 'win') { sound('fanfare'); mode = 'won'; since = 0; hopAt = 0.35; face.feel('delighted', 60); from.copy(eye.position); fromLook.copy(seen); arriving = 1.6; }
  }

  /* ── Where it is seen from ──────────────────────────────────────────────── */
  const seen = V3(0.1, 0.9, -3.4), from = V3(0, 0, 0), fromLook = V3(0, 0, 0), to = V3(0, 0, 0), toLook = V3(0, 0, 0), glide = { x: 0, y: 0, z: 0 }; eye.position.set(2.7, 3.0, 7.4); eye.lookAt(seen);
  const fovFor = (aspect) => (aspect < 1 ? clamp(2 * atan(tan(0.36) / aspect) * 180 / PI, 50, 66) : 46);
  let tall = false;
  function look(dt) {
    const b = run.body;
    if (mode === 'attract') { to.set(2.5 * sin(clock * 0.16 + 0.9) + 0.5, 3.0 + 0.25 * sin(clock * 0.23), 7.4); toLook.set(0.1, 0.9, -3.4); }
    else {
      const ground = b.on ? b.y : run.below ? min(b.y, run.below.at.y) + 0.3 * max(0, b.y - run.below.at.y) : min(b.y, glide.y), k = (r) => 1 - exp(-dt * r); if (arriving > 0.85 && since < 0.05) { glide.x = b.x; glide.y = run.check.at.y; glide.z = b.z; }
      glide.x += (b.x + b.vx * 0.10 - glide.x) * k(5.5); glide.z += (b.z + b.vz * 0.22 - glide.z) * k(5.5); glide.y += (ground - glide.y) * k(b.y < glide.y - 0.6 ? 7 : 3.6);
      if (mode === 'won') { to.set(b.x + 1.25 * sin(since * 0.35), b.y + 1.5, b.z + (tall ? 5.6 : 4.1)); toLook.set(b.x, b.y + (tall ? 1.15 : 0.95), b.z - 0.4); }
      else { to.set(glide.x * 0.92, glide.y + (tall ? 3.9 : 3.5), glide.z + (tall ? 7.0 : 6.2)); toLook.set(glide.x, glide.y + (tall ? 0.8 : 0.95), glide.z - 1.9); }
    }
    if (mode === 'attract' && since < 2) { const k = smooth(0, 2, since); to.lerpVectors(from, to, k); toLook.lerpVectors(fromLook, toLook, k); }
    else if (arriving > 0) { arriving = max(0, arriving - dt); const all = mode === 'won' ? 1.6 : since < 1.6 && run.time < 2 ? 1.5 : 0.9, k = smooth(0, 1, 1 - arriving / all); to.lerpVectors(from, to, k); toLook.lerpVectors(fromLook, toLook, k); }
    eye.position.copy(to); seen.copy(toLook); eye.lookAt(seen);
  }
  from.copy(eye.position); fromLook.copy(seen); since = 9;

  /* ── Every frame ────────────────────────────────────────────────────────── */
  function update(dt, input, still = false) {
    calm = still; if (mode === 'paused') return; clock += dt; since += dt; const t = clock, b = run.body, px = b.on ? { ...b.on.at } : null, on = b.on;
    run.update(dt, who ? input || { side: 0, near: 0 } : null);
    for (const [p, g] of grounds) if (g.moves || g.press || g.pace) { g.pace += (-g.press * 210 - g.pace * 9) * dt; g.press = clamp(g.press + g.pace * dt, -0.16, 0.16); if (Math.abs(g.press) < 1e-4 && Math.abs(g.pace) < 1e-3) g.press = g.pace = 0; if (g.moves) { g.g.position.set(p.at.x, p.at.y, p.at.z); g.g.scale.set(1 - g.press * 0.5, 1 + g.press * 2.2, 1 - g.press * 0.5); } }
    run.moons.forEach((m, i) => { const g = moons[i], v = cos(run.clock / m.every * 2 * PI); g.position.set(m.at.x, m.at.y + Math.abs(sin(t * 3.2)) * 0.03, m.at.z); g.rotation.set(0, v * 0.35, -v * 0.16 + sin(t * 3.2) * 0.05); g.scale.setScalar(mode === 'won' ? max(0.001, 1 - smooth(0, 0.5, since)) : 1); });
    run.arms.forEach((a, i) => { arms[i].rotation.y = a.turn; });
    for (const s of stars) { if (s.s.got) s.gone = min(1, s.gone + dt * 4.5); const k = s.gone; s.g.visible = k < 1; s.g.position.set(s.s.p.at.x + s.s.x, s.s.p.at.y + s.s.y + sin(t * 1.9 + s.i) * 0.06 + k * 0.5, s.s.p.at.z + s.s.z); s.m.rotation.set(0, t * 1.5 + s.i * 0.7 + k * 7, sin(t * 1.3 + s.i) * 0.1); s.m.scale.setScalar((1 + sin(k * PI) * 0.5) * (1 - k * k)); s.glow.material.opacity = (0.36 + 0.10 * sin(t * 2.6 + s.i)) * (1 - k); }
    for (const [p, f] of flags) { const up = run.platforms.indexOf(run.check) >= run.platforms.indexOf(p) && who ? 1 : 0; f.up += (up - f.up) * (1 - exp(-dt * 5)); f.f.position.y = 0.10 + f.up * 0.60; f.f.rotation.y = sin(t * 2.2) * 0.16 - 0.15; }
    { const r = run.ready && who ? 1 : 0; beam.userData.k = (beam.userData.k || 0) + (r - (beam.userData.k || 0)) * (1 - exp(-dt * 3)); const k = beam.userData.k; big.rotation.y = t * (0.5 + k * 0.8); big.position.y = 1.35 + sin(t * 1.4) * 0.07; wishStar.color.lerpColors(PALE, LIT, k); wishStar.emissive.copy(wishStar.color); wishStar.emissiveIntensity = 0.18 + 0.55 * k; bigGlow.material.opacity = 0.5 * k; beam.material.opacity = (mode === 'won' ? 0.34 - 0.24 * smooth(0, 0.8, since) : 0.34) * k; big.scale.setScalar(2.5 * (1 + 0.05 * k * sin(t * 4))); if (mode === 'won') big.position.y += smooth(0, 1.4, since) * 1.1; }
    twinkles.forEach((m, i) => { m.opacity = 0.62 + 0.3 * sin(t * (1.1 + i * 0.6) + i * 2); }); for (const d of drifting) d.g.position.x = d.x + sin(t * 0.09 + d.k) * 1.6;
    bit.forEach((a, i) => { if (a.age >= 1) { if (a.age < 9) { bits.setMatrixAt(i, m4.makeScale(0, 0, 0)); a.age = 9; } return; } a.age += dt / a.life; a.v.y -= 5.2 * dt; a.v.multiplyScalar(1 - 1.3 * dt); a.p.addScaledVector(a.v, dt); const s = a.s * (a.age < 0.15 ? a.age / 0.15 : 1 - smooth(0.55, 1, a.age)); bits.setMatrixAt(i, m4.compose(a.p, q4.setFromEuler(e3.set(a.r + t * 3, a.r * 2 + t * 4, t * 2)), one3.setScalar(max(0.0001, s)))); }); bits.instanceMatrix.needsUpdate = true;
    if (who) figure(t, dt, on, px); look(dt);
    sun.target.position.set(seen.x, seen.y - 0.5, seen.z + 0.4); sun.position.copy(sun.target.position).add(SUN);
  }
  /* The figure follows the body of the rules; all its movement comes from js/life-motion.js. */
  function figure(t, dt, on, px) {
    const { motion: M, face } = who, B = M.body, b = run.body; let ride = null;
    if (on && b.on === on && px && (on.at.x !== px.x || on.at.y !== px.y)) { ride = on; M.carry(on.at.x - px.x, on.at.y - px.y, on.at.z - px.z); }
    if (mode === 'won') { const d = atan2(sin(-b.yaw), cos(-b.yaw)); b.yaw += d * (1 - exp(-dt * 7)); }              // round to face whoever is watching
    Object.assign(B, { x: b.x, z: b.z, vx: b.vx, vz: b.vz, speed: hypot(b.vx, b.vz), yaw: b.yaw, spin: mode === 'won' ? 0 : clamp(b.spin, -7, 7), ahead: mode === 'won' ? 0 : b.ahead });
    M.fly = b.on ? null : { y: b.y, up: b.vy, below: run.below ? run.below.at.y : null }; M.floor = () => (b.on ? b.on.at.y : b.y);
    const arms = (dir, wave) => { M.arms[0] = { dir, stretch: 1, wave }; M.arms[1] = { dir, stretch: 1, wave }; };
    if (mode === 'won') { arms([0.90, 0.50, 0.34], calm ? 0 : 1.7); if (!calm && since > hopAt && hopAt < 30) { M.hop(2); hopAt = since + 1.9; burst(b.x, b.y + 2.1, b.z, 16, { out: 3.2, up: 2.6, s: 1.3, life: 1.7, wide: 0.9 }); } if (since > 2.6 && since < 2.7) face.laugh(true); if (since > 4.4) face.laugh(false); }
    else if (!b.on) arms(b.vy > 0 ? [0.72, 0.52, 0.34] : [0.90, 0.34, 0.12], 0); else M.arms[0] = M.arms[1] = null;
    M.lean = b.on ? 0 : b.vy > 0 ? 0.07 : -0.03; M.update(t, dt, calm, face); face.update(t, dt, M.eyes); return ride;
  }
  update(1 / 60, null);

  return {
    scene, eye, run, enter, leave, update, fovFor, get mode() { return mode; }, get player() { return who?.id || null; },
    on(f) { listeners.add(f); }, jump(down) { if (mode !== 'playing') return; if (down) run.press(); else run.release(); },
    restart() { if (who) begin(); }, pause(on) { if (on && mode === 'playing') mode = 'paused'; else if (!on && mode === 'paused') mode = 'playing'; run.release(); },
    /* Whether the window is higher than it is wide. */
    upright(on) { tall = on; },
    dispose() { for (const m of made) m.dispose?.(); sun.shadow.map?.dispose(); },
  };
}
