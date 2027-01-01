// Furniture and small things for the rooms in js/house.js, modelled from the same clay as the garden.
// Every builder adds its pieces to `parent` standing on y = 0 and facing +z.
import * as THREE from 'three';
import * as TX from './textures.js';
import { mulberry32, smooth } from './util.js';
import {
  CLAY, satin, brass, add, group, contact, rbox, cyl, ball, rod, turned, slab, tube, puff, bloom,
  polyShape, cutShape, roundRectPts, archPts, circlePts, heartPts,
} from './kit.js';

export const OAK = 0xe6c8a4, HONEY = 0xd2a883, CREAM = 0xfff0d9, LINEN = 0xfff7ea, TERRA = 0xe5a184;
export const oak = () => satin(OAK, { glow: 0.1, rough: 0.8 }), honey = () => satin(HONEY, { glow: 0.09, rough: 0.8 });
const { sin, cos, PI, abs, min, max } = Math;
let goldMat; const gold = () => (goldMat = goldMat || brass({ color: 0xe2b65c, roughness: 0.45, metalness: 0.65 }));

/* A sheet of cloth: fn(u, v) returns [x, y, z], and optionally the texture position. */
export function sheet(nu, nv, fn) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); pos.push(q[0], q[1], q[2]); uv.push(q[3] ?? i / nu, q[4] ?? j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/* A stuffed cushion: a box that swells in the middle and pinches at the corners. */
export function cushion(w, h, d, puffy = 0.5) {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position;
  const sq = (v, e) => Math.sign(v) * Math.pow(abs(v), e);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), e = 0.42, X = sq(x, e), Y = sq(y, e), Z = sq(z, 0.8);
    const edge = max(abs(X), abs(Y)), pinch = 1 - puffy * smooth(0.55, 1, edge) * 0.55, waist = 1 - 0.05 * (1 - max(0, min(abs(X), abs(Y))));
    p.setXYZ(i, X * waist * w / 2, Y * waist * h / 2, Z * pinch * d / 2);
  }
  g.computeVertexNormals();
  return g;
}

/* ── Seats ────────────────────────────────────────────────────────────────── */
/* Made to measure for the two of them (js/characters.js): short legs, so a seat is only 0.235 high; very big heads, so a place is over a metre wide, the arms stay below the shoulders
   and the back leans well away from the hair. Where someone sits is in js/life-places.js: here 0.25 in front of the middle, near the front edge for the legs to bend over it, and 0.55 to either side. Cushions lie where nobody sits. */
export function sofa(parent, p, ry = 0, { w = 2.34, color = CLAY.lavender } = {}) {
  const g = group(parent, p, ry), fab = satin(color, { bumpScale: 0.5, glow: 0.14 }), pale = satin(0xd9ccf0, { bumpScale: 0.5, glow: 0.14 }), iw = w - 0.52, ax = w / 2 - 0.135;
  add(g, rbox(w - 0.1, 0.13, 0.82, 0.055, 5), fab, { p: [0, 0.105, -0.05] });
  add(g, rbox(w - 0.2, 0.7, 0.2, 0.095, 6), fab, { p: [0, 0.515, -0.385], r: [-0.08, 0, 0] });
  for (const s of [-1, 1]) {
    add(g, rbox(0.27, 0.42, 0.88, 0.125, 6), fab, { p: [s * ax, 0.25, -0.03] });
    add(g, rbox(iw / 2 - 0.012, 0.14, 0.54, 0.065, 6), pale, { p: [s * iw / 4, 0.165, 0.11] });
    add(g, cushion(iw / 2 + 0.02, 0.38, 0.19), pale, { p: [s * iw / 4, 0.4, -0.21], r: [-0.3, 0, 0] });
    for (const z of [-0.32, 0.28]) add(g, turned([[0, 0], [0.034, 0], [0.05, 0.06], [0, 0.07]], 14), honey(), { p: [s * (w / 2 - 0.2), 0, z] });
  }
  add(g, cushion(0.33, 0.33, 0.15), satin(CLAY.pink, { bumpScale: 0.5 }), { p: [-0.07, 0.395, -0.045], r: [-0.34, 0.16, 0.1] });
  add(g, slab(polyShape(heartPts(0.3)), 0.12, { bevel: 0.056, seg: 5 }), satin(CLAY.butter, { bumpScale: 0.5 }), { p: [0.1, 0.36, 0.06], r: [-0.42, -0.2, -0.08] });
  // a knitted throw over one arm
  const knit = satin(LINEN, { bumpScale: 1.1, glow: 0.12, side: THREE.DoubleSide });
  add(g, sheet(18, 22, (u, v) => {
    const s = (v - 0.45) * 0.9, r = 0.152, a = s / r, on = abs(a) < PI / 2, x = on ? sin(a) * r : Math.sign(s) * r, y = on ? cos(a) * r : -(abs(s) - r * PI / 2);
    return [ax + x + 0.006 * sin(u * 22) * smooth(0.1, 0.4, abs(s)), 0.32 + y, 0.1 + (u - 0.5) * 0.46 + 0.02 * sin(v * 5)];
  }), knit);
  contact(g, w + 0.5, 1.4, { p: [0, 0, 0], strength: 0.42 });
  return g;
}
/* For one, 0.17 in front of the middle. */
export function armchair(parent, p, ry = 0, { color = 0xc4dba9 } = {}) {
  const g = group(parent, p, ry), fab = satin(color, { bumpScale: 0.5, glow: 0.13 }), pale = satin(0xdcebcb, { bumpScale: 0.5, glow: 0.13 });
  add(g, rbox(1.0, 0.14, 0.78, 0.06, 5), fab, { p: [0, 0.11, -0.12] });
  add(g, slab(polyShape(archPts(1.02, 0.7, 0, 0)), 0.22, { bevel: 0.1, seg: 6 }), fab, { p: [0, 0.16, -0.48], r: [-0.22, 0, 0] });
  for (const s of [-1, 1]) add(g, rbox(0.23, 0.4, 0.8, 0.11, 5), fab, { p: [s * 0.435, 0.24, -0.06] });
  add(g, rbox(0.66, 0.14, 0.56, 0.065, 6), pale, { p: [0, 0.165, 0.02] });
  add(g, cushion(0.5, 0.28, 0.16), satin(CLAY.peach, { bumpScale: 0.5 }), { p: [0, 0.36, -0.255], r: [-0.3, 0, 0.03] });
  for (const sx of [-1, 1]) for (const z of [-0.38, 0.2]) add(g, turned([[0, 0], [0.034, 0], [0.05, 0.06], [0, 0.07]], 14), honey(), { p: [sx * 0.4, 0, z] });
  contact(g, 1.6, 1.5, { p: [0, 0, -0.1], strength: 0.42 });
  return g;
}
export function pouf(parent, p, color = CLAY.pink) {
  const g = group(parent, p), n = 10;
  const geo = turned([[0, 0.245], [0.23, 0.24], [0.35, 0.19], [0.375, 0.115], [0.33, 0.035], [0.23, 0], [0, 0]], 60, 30), a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), k = 1 - 0.05 * Math.pow(abs(cos(Math.atan2(z, x) * n / 2)), 8); a.setXYZ(i, x * k, a.getY(i), z * k); }
  geo.computeVertexNormals();
  add(g, geo, satin(color, { bumpScale: 0.6 })); add(g, ball(0.035), satin(CLAY.butter), { p: [0, 0.241, 0], s: [1, 0.5, 1] });
  contact(g, 1.08, 1.08, { strength: 0.4 });
  return g;
}
export function stool(parent, p, seat = null, ry = 0) {
  const g = group(parent, p, ry);
  add(g, turned([[0, 0.37], [0.17, 0.368], [0.195, 0.345], [0.17, 0.32], [0, 0.318]], 30, 30), oak());
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; add(g, rod(0.026, 0.35, 12), honey(), { p: [cos(a) * 0.155, 0, sin(a) * 0.155], r: [-sin(a) * 0.17, 0, cos(a) * 0.17] }); }
  if (seat) add(g, turned([[0, 0.062], [0.12, 0.058], [0.175, 0.03], [0.15, 0.002], [0, 0]], 28), satin(seat, { bumpScale: 0.6 }), { p: [0, 0.366, 0] });
  contact(g, 0.62, 0.62, { strength: 0.38 });
  return g;
}

/* ── Tables ───────────────────────────────────────────────────────────────── */
export function roundTable(parent, p, { r = 0.55, h = 0.42, stretch = 1 } = {}) {
  const g = group(parent, p);
  add(g, turned([[0, h], [r * 0.94, h - 0.002], [r, h - 0.03], [r * 0.95, h - 0.062], [0, h - 0.064]], 56, 34), oak(), { s: [stretch, 1, 1] });
  add(g, turned([[r * 0.7, h - 0.06], [r * 0.7, h - 0.115], [r * 0.64, h - 0.115], [r * 0.64, h - 0.06]], 40, 12), honey(), { s: [stretch, 1, 1], receive: false });
  for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; add(g, turned([[0, 0], [0.024, 0], [0.03, 0.03], [0.042, h - 0.12], [0.03, h - 0.06], [0, h - 0.06]], 16), honey(), { p: [cos(a) * r * 0.68 * stretch, 0, sin(a) * r * 0.68], r: [sin(a) * -0.08, 0, cos(a) * 0.08] }); }
  contact(g, r * 2.7 * stretch, r * 2.7, { strength: 0.42 });
  return g;
}
export function sideTable(parent, p, { r = 0.2, h = 0.56, color = null } = {}) {
  const g = group(parent, p), m = color ? satin(color) : oak();
  add(g, turned([[0, h], [r * 0.93, h - 0.002], [r, h - 0.024], [r * 0.93, h - 0.05], [0.045, h - 0.07], [0.032, h * 0.5], [0.05, 0.1], [r * 0.7, 0.035], [r * 0.72, 0], [0, 0]], 30, 46), m);
  contact(g, r * 3.4, r * 3.4, { strength: 0.36 });
  return g;
}

/* ── Tea things and books ─────────────────────────────────────────────────── */
export function cup(parent, p, color = CLAY.pink, ry = 0, tea = 0xd99a6c) {
  const g = group(parent, p, ry), m = satin(color);
  add(g, turned([[0, 0], [0.066, 0.002], [0.074, 0.012], [0.03, 0.012], [0, 0.012]], 24), satin(LINEN));
  add(g, turned([[0, 0.012], [0.026, 0.013], [0.044, 0.04], [0.05, 0.085], [0.045, 0.086], [0.038, 0.05], [0, 0.045]], 24, 30), m);
  add(g, new THREE.CircleGeometry(0.043, 20), satin(tea, { glow: 0.2 }), { p: [0, 0.074, 0], r: [-PI / 2, 0, 0], cast: false });
  add(g, new THREE.TorusGeometry(0.02, 0.0065, 8, 16), m, { p: [0.056, 0.05, 0] });
  return g;
}
export function teapot(parent, p, ry = 0, color = CLAY.white, trim = CLAY.pink) {
  const g = group(parent, p, ry), m = satin(color), t = satin(trim);
  add(g, turned([[0, 0], [0.06, 0], [0.075, 0.014], [0.105, 0.075], [0.098, 0.125], [0.06, 0.162], [0, 0.166]], 30, 34), m);
  add(g, turned([[0, 0.035], [0.02, 0.032], [0.05, 0.014], [0.062, 0], [0, 0]], 24), t, { p: [0, 0.158, 0] }); add(g, ball(0.015), t, { p: [0, 0.202, 0] });
  add(g, tube([[0.08, 0.055, 0], [0.13, 0.075, 0], [0.15, 0.12, 0], [0.18, 0.15, 0]], 0.0165, 18, 10), m);
  add(g, tube([[-0.085, 0.13, 0], [-0.145, 0.135, 0], [-0.155, 0.075, 0], [-0.095, 0.05, 0]], 0.0115, 20, 10), t);
  add(g, slab(polyShape(heartPts(0.06)), 0.014, { bevel: 0.006, seg: 2 }), t, { p: [0, 0.085, 0.096], r: [-0.1, 0, 0], cast: false });
  return g;
}
const SPINES = [CLAY.pink, CLAY.lavender, CLAY.butter, CLAY.sage, CLAY.peach, 0xa9bde0, TERRA];
/* Books lying in a pile. */
export function pile(parent, p, colors, ry = 0, w = 0.2) {
  const g = group(parent, p, ry); let y = 0;
  colors.forEach((c, i) => {
    const h = 0.032 + (i % 2) * 0.008, k = w * (1 - i * 0.07), r = [0, (i % 2 ? 1 : -1) * 0.16, 0];
    add(g, rbox(k, h, k * 0.74, 0.009), satin(c), { p: [0, y + h / 2, 0], r }); add(g, rbox(k - 0.012, h - 0.014, k * 0.74 - 0.004, 0.004), satin(LINEN), { p: [0.008, y + h / 2, 0.004], r, cast: false }); y += h;
  });
  return g;
}
/* Books standing in a row from x = 0; returns where the row ends. */
export function row(parent, p, width, seed, tall = 0.25) {
  const g = group(parent, p), R = mulberry32(seed); let x = 0, i = Math.floor(R() * 7);
  while (x < width - 0.03) {
    const w = 0.028 + R() * 0.026, h = tall * (0.76 + R() * 0.24), lean = x + 0.1 > width ? 0.16 : 0;
    add(g, rbox(w, h, 0.15, 0.008, 2), satin(SPINES[i++ % 7]), { p: [x + w / 2 + lean * 0.16, h / 2, 0], r: [0, 0, lean], cast: false });
    x += w + 0.003;
  }
  return p[0] + x;
}

/* ── Lamps ────────────────────────────────────────────────────────────────── */
/* `shade` is the glowing material of the room, so every lamp follows the evening together. */
export function tableLamp(parent, p, shade, color = CLAY.white, s = 1) {
  const g = group(parent, p); g.scale.setScalar(s);
  add(g, turned([[0, 0], [0.07, 0.003], [0.095, 0.07], [0.055, 0.15], [0.018, 0.18], [0.014, 0.27], [0, 0.27]], 26), satin(color));
  add(g, turned([[0.17, 0], [0.16, 0.05], [0.115, 0.17], [0.09, 0.2]], 32), shade, { p: [0, 0.235, 0], cast: false });
  for (const [r, y] of [[0.17, 0.238], [0.091, 0.434]]) add(g, new THREE.TorusGeometry(r, 0.007, 8, 32), satin(CLAY.butter), { p: [0, y, 0], r: [PI / 2, 0, 0], cast: false });
  return g;
}
/* Taller than they are, so the light comes from above their heads. */
export function floorLamp(parent, p, shade, h = 1.96) {
  const g = group(parent, p), y = h - 0.33;
  add(g, turned([[0, 0.055], [0.06, 0.05], [0.18, 0.022], [0.186, 0], [0, 0]], 28), honey()); add(g, rod(0.021, y + 0.1, 12), honey(), { p: [0, 0.02, 0] });
  add(g, turned([[0.26, 0], [0.246, 0.075], [0.172, 0.295], [0.14, 0.33]], 32), shade, { p: [0, y, 0], cast: false });
  contact(g, 0.72, 0.72, { strength: 0.36 });
  return g;
}
/* A round paper lantern hanging from a beam at height y. */
export function lantern(parent, p, shade, drop = 0.35, r = 0.2) {
  const g = group(parent, p);
  add(g, cyl(0.006, 0.006, drop, 6), honey(), { p: [0, -drop / 2, 0], cast: false }); add(g, cyl(0.05, 0.065, 0.03, 18), honey(), { p: [0, -drop, 0], cast: false });
  const geo = new THREE.SphereGeometry(r, 40, 36), a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = 1 + 0.018 * sin(y / r * 26); a.setXYZ(i, a.getX(i) * k, y * 0.86, a.getZ(i) * k); }
  geo.computeVertexNormals(); add(g, geo, shade, { p: [0, -drop - r * 0.86, 0], cast: false });
  return g;
}

/* ── Plants ───────────────────────────────────────────────────────────────── */
const potGeo = (r, h) => turned([[0, 0], [r * 0.66, 0.004], [r * 0.74, 0.02], [r * 0.93, h - 0.05], [r * 1.05, h - 0.035], [r * 1.05, h], [r * 0.86, h], [r * 0.84, h - 0.03], [0, h - 0.035]], 28, 40);
let leafGeo;
/* A pointed leaf that arches away from its stem, lying along +z. */
const leaf = () => (leafGeo = leafGeo || sheet(6, 10, (u, v) => { const w = sin(PI * Math.pow(v, 0.72)) * 0.5, x = (u - 0.5) * w; return [x, 0.16 * v - 0.42 * v * v + abs(x) * 0.35, v]; }));
export function plant(parent, p, { r = 0.13, h = 0.2, tall = 0.5, n = 11, seed = 1, pot = TERRA, green = CLAY.leaf, stand = false } = {}) {
  const g = group(parent, p), R = mulberry32(seed), y0 = stand ? 0.2 : 0, a1 = satin(green, { side: THREE.DoubleSide, bumpScale: 0.1 }), a2 = satin(CLAY.leafDeep, { side: THREE.DoubleSide, bumpScale: 0.1 });
  if (stand) for (let i = 0; i < 3; i++) { const a = i * 2.094; add(g, rod(0.016, 0.3, 10), honey(), { p: [cos(a) * r * 0.95, 0, sin(a) * r * 0.95] }); }
  add(g, potGeo(r, h), satin(pot), { p: [0, y0, 0] }); add(g, cyl(r * 0.84, r * 0.84, 0.01, 20), satin(0x9a6b50), { p: [0, y0 + h - 0.03, 0], cast: false });
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.5, k = i / n, up = (1.25 - k * 0.95), L = tall * (0.62 + 0.38 * R()), out = 0.1 + k * 0.32, sy = y0 + h - 0.04 + tall * (1 - k) * 0.62;
    const tip = [sin(a) * out * tall, sy, cos(a) * out * tall];
    add(g, tube([[0, y0 + h - 0.05, 0], [tip[0] * 0.35, (sy + y0 + h) / 2, tip[2] * 0.35], tip], 0.007, 8, 5), a2, { cast: false });
    const m = add(g, leaf(), i % 3 ? a1 : a2, { p: tip, s: [L * 0.8, L * 0.8, L * 0.72] }); m.rotation.order = 'YXZ'; m.rotation.set(-up * 0.62, a, 0);
  }
  if (p[1] < 0.01) contact(g, r * 4.4, r * 4.4, { strength: 0.36 });
  return g;
}
/* A small round bush in a pot, with a few flowers. */
export function posy(parent, p, { r = 0.075, pot = CLAY.white, flower = CLAY.pink, seed = 3 } = {}) {
  const g = group(parent, p), R = mulberry32(seed);
  add(g, potGeo(r, r * 1.5), satin(pot)); add(g, puff(r * 1.25, seed, 3, 0.07), satin(CLAY.leaf), { p: [0, r * 2.2, 0], s: [1, 0.82, 1] });
  for (let i = 0; i < 6; i++) { const a = i * 2.4, k = 0.35 + 0.6 * R(); bloom(g, flower, [cos(a) * r * 1.15 * k, r * (3.15 - k * 0.55), sin(a) * r * 1.15 * k], { size: r * 6.4, tilt: [sin(a) * k, 0, -cos(a) * k] }); }
  return g;
}
/* Trailing stems in a hanging pot; `drop` is the length of the cord above it. */
export function hanging(parent, p, { drop = 0.4, r = 0.12, seed = 5 } = {}) {
  const g = group(parent, p), R = mulberry32(seed), y = -drop - r;
  for (let i = 0; i < 3; i++) { const a = i * 2.094; add(g, tube([[0, 0, 0], [cos(a) * r * 0.4, -drop * 0.55, sin(a) * r * 0.4], [cos(a) * r, y + r * 0.9, sin(a) * r]], 0.0055, 8, 5), satin(LINEN), { cast: false }); }
  add(g, potGeo(r, r * 1.35), satin(CLAY.white), { p: [0, y - r * 0.4, 0] }); add(g, puff(r * 1.05, seed, 3, 0.09), satin(CLAY.leaf), { p: [0, y + r * 0.95, 0], s: [1, 0.55, 1] });
  const drop1 = new THREE.SphereGeometry(0.024, 8, 6);
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + R() * 0.3, n = 4 + Math.floor(R() * 6); for (let k = 0; k < n; k++) add(g, drop1, satin(k % 2 ? CLAY.leaf : CLAY.leafDeep), { p: [cos(a) * (r * 1.12 + 0.012 * k), y + r * 0.86 - k * 0.043, sin(a) * (r * 1.12 + 0.012 * k)], s: [1, 1.35, 0.7], r: [0, -a, 0], cast: false }); }
  return g;
}

/* ── Pictures ─────────────────────────────────────────────────────────────── */
/* Eight little paintings on one sheet, so all the frames in a house share a material. */
export function pictureSheet() {
  const [c, x] = TX.makeCanvas(1024, 512), S = 256, heart = (cx, cy, s, col) => { x.fillStyle = col; x.beginPath(); heartPts(s).forEach(([a, b], i) => (i ? x.lineTo(cx + a, cy - b) : x.moveTo(cx + a, cy - b))); x.fill(); };
  const disc = (cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); };
  const hill = (y, amp, f, ph, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, S); for (let i = 0; i <= S; i += 8) x.lineTo(i, y - sin(i * f + ph) * amp); x.lineTo(S, S); x.fill(); };
  const paint = [
    () => { x.fillStyle = '#fbe3e4'; x.fillRect(0, 0, S, S); heart(104, 118, 96, '#ee9fb0'); heart(160, 146, 74, '#b9a5e2'); },
    () => { x.fillStyle = '#5a64a2'; x.fillRect(0, 0, S, S); disc(172, 84, 34, '#fff0c4'); disc(158, 76, 30, '#5a64a2'); [[50, 50], [90, 96], [118, 40], [214, 140], [36, 120]].forEach(([a, b]) => disc(a, b, 4, '#fff3d0')); hill(180, 14, 0.03, 0, '#8a8cc6'); hill(210, 12, 0.036, 2, '#444c86'); },
    () => { x.fillStyle = '#ffe2c4'; x.fillRect(0, 0, S, S); disc(128, 128, 40, '#f8b48c'); x.fillStyle = '#9ccbd8'; x.fillRect(0, 150, S, S); x.strokeStyle = '#e6f6f6'; x.lineWidth = 5; for (const y of [172, 196, 222]) { x.beginPath(); for (let i = 40; i <= 216; i += 6) x.lineTo(i, y + sin(i * 0.12 + y) * 4); x.stroke(); } },
    () => { x.fillStyle = '#eef3dc'; x.fillRect(0, 0, S, S); x.strokeStyle = '#86b184'; x.lineWidth = 8; x.beginPath(); x.moveTo(128, 210); x.quadraticCurveTo(120, 150, 128, 110); x.stroke(); for (let i = 0; i < 6; i++) disc(128 + cos(i * 1.047) * 30, 92 + sin(i * 1.047) * 30, 21, '#f3a9b8'); disc(128, 92, 18, '#f7d37f'); x.fillStyle = '#9cc489'; x.beginPath(); x.ellipse(98, 170, 28, 12, 0.5, 0, 7); x.ellipse(156, 158, 28, 12, -0.5, 0, 7); x.fill(); },
    () => { x.fillStyle = '#cfe6f7'; x.fillRect(0, 0, S, S); hill(196, 10, 0.02, 1, '#b8d69b'); x.fillStyle = '#fff2d8'; x.fillRect(84, 124, 92, 74); x.fillStyle = '#a9ca8c'; x.beginPath(); x.moveTo(68, 128); x.lineTo(130, 66); x.lineTo(192, 128); x.fill(); x.fillStyle = '#f4b6c2'; x.beginPath(); x.arc(130, 164, 15, PI, 0); x.lineTo(145, 198); x.lineTo(115, 198); x.fill(); },
    () => { x.fillStyle = '#f3e9fb'; x.fillRect(0, 0, S, S); for (const [cx, col] of [[88, '#f4b6c2'], [168, '#c1aee8']]) { x.fillStyle = col; x.fillRect(cx - 30, 116, 60, 64); x.strokeStyle = col; x.lineWidth = 9; x.beginPath(); x.arc(cx + (cx < 128 ? -32 : 32), 146, 16, 0, 7); x.stroke(); heart(cx, 148, 26, '#fff9ef'); } heart(128, 70, 32, '#f0a2b2'); },
    () => { x.fillStyle = '#fff3dc'; x.fillRect(0, 0, S, S); x.strokeStyle = '#d58a7a'; x.lineWidth = 5; x.setLineDash([10, 12]); x.beginPath(); x.moveTo(50, 190); x.bezierCurveTo(90, 60, 160, 230, 206, 76); x.stroke(); x.setLineDash([]); disc(50, 190, 12, '#9cc489'); heart(206, 70, 40, '#ee9fb0'); },
    () => { x.fillStyle = '#ffe9ef'; x.fillRect(0, 0, S, S); hill(200, 8, 0.03, 0, '#b8d69b'); x.fillStyle = '#c99773'; x.fillRect(120, 130, 16, 70); disc(128, 104, 50, '#f4b6c2'); disc(98, 124, 32, '#f7c8d0'); disc(160, 122, 34, '#f0a9b8'); },
  ];
  paint.forEach((f, i) => { x.save(); x.beginPath(); x.rect((i % 4) * S, Math.floor(i / 4) * S, S, S); x.clip(); x.translate((i % 4) * S, Math.floor(i / 4) * S); f(); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/* A framed painting, centred on p, facing +z. */
export function picture(parent, p, art, which, { w = 0.36, h = 0.36, ry = 0, tilt = 0, frame = null, easel = false } = {}) {
  const g = group(parent, p, ry), f = 0.032; g.rotation.z = tilt; if (easel) { g.rotation.order = 'YXZ'; g.rotation.x = -0.2; }
  add(g, slab(cutShape(roundRectPts(w, h, 0.03), [roundRectPts(w - f * 2, h - f * 2, 0.012).reverse()]), 0.036, { bevel: 0.014 }), frame || honey(), { cast: easel });
  const q = new THREE.PlaneGeometry(w - f, h - f), uv = q.attributes.uv, a = (w - f) / (h - f), sx = min(1, a), sy = min(1, 1 / a);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((which % 4) + 0.5 + (uv.getX(i) - 0.5) * sx * 0.98) / 4, (1 - Math.floor(which / 4) + 0.5 + (uv.getY(i) - 0.5) * sy * 0.98) / 2);
  add(g, q, art, { p: [0, 0, 0.012], cast: false });
  return g;
}

/* ── Baskets, curtains and cloth ──────────────────────────────────────────── */
export function basket(parent, p, { r = 0.2, h = 0.26, fill = CLAY.pink } = {}) {
  const g = group(parent, p), geo = turned([[0, 0.01], [r * 0.82, 0], [r * 0.95, h * 0.4], [r, h], [r * 0.9, h], [r * 0.86, h * 0.5], [0, h * 0.45]], 48, 60), a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), d = Math.hypot(x, z); if (d < r * 0.6) continue; const k = 1 + 0.02 * sin(y * 150) + 0.012 * sin(Math.atan2(z, x) * 24 + (Math.round(y * 24) % 2) * PI); a.setXYZ(i, x * k, y, z * k); }
  geo.computeVertexNormals(); add(g, geo, satin(0xe6c294));
  for (const s of [-1, 1]) add(g, new THREE.TorusGeometry(0.05, 0.012, 8, 16, PI), satin(HONEY), { p: [s * r, h - 0.01, 0], r: [0, PI / 2, 0] });
  if (fill) { add(g, puff(r * 0.72, 9, 3, 0.1), satin(fill, { bumpScale: 0.9 }), { p: [0, h * 0.82, 0], s: [1, 0.55, 1] }); add(g, puff(r * 0.45, 4, 3, 0.1), satin(LINEN, { bumpScale: 0.9 }), { p: [r * 0.3, h * 1.08, r * 0.2], s: [1, 0.6, 1] }); }
  contact(g, r * 3.6, r * 3.6, { strength: 0.38 });
  return g;
}
/* One curtain, gathered at the top and drawn aside by a tie. `side` -1 hangs left, 1 right; y = 0 is its hem. */
export function curtain(parent, p, w, h, side, mat, { tie = 0.42, reach = 0.95 } = {}) {
  const width = (v) => { const d = abs(v - tie); return w * (0.34 + (v > tie ? (reach - 0.34) * Math.pow(smooth(0, 1 - tie, d), 0.8) : 0.2 * smooth(0, tie, d))); };
  const g = group(parent, p);
  add(g, sheet(44, 26, (u, v) => { const k = width(v); return [-side * (u * k), v * h, 0.02 * cos(u * PI * 13) * (0.5 + 0.5 * u) * smooth(-0.3, 0.3, abs(v - tie) + 0.05) + 0.012]; }), mat, { cast: false });
  add(g, rbox(w * 0.36, 0.035, 0.07, 0.016), satin(CLAY.pink), { p: [-side * w * 0.17, tie * h, 0.014], cast: false });
  return g;
}
export function rail(parent, p, w, mat = honey()) {
  add(parent, rod(0.013, w, 10), mat, { p: [p[0] - w / 2, p[1], p[2]], r: [0, 0, -PI / 2], cast: false });
  for (const s of [-1, 1]) add(parent, ball(0.028), mat, { p: [p[0] + s * w / 2, p[1], p[2]], cast: false });
}
export function rug(parent, p, map, { r = 1.2, stretch = 1, edge = CLAY.pink } = {}) {
  const g = group(parent, p); g.scale.x = stretch;
  add(g, turned([[r - 0.05, 0.024], [r - 0.015, 0.024], [r, 0.012], [r - 0.01, 0]], 64), satin(edge, { bumpScale: 0.8 }), { cast: false });
  add(g, new THREE.CircleGeometry(r - 0.02, 64), map, { p: [0, 0.03, 0], r: [-PI / 2, 0, 0], cast: false });
  return g;
}
export function rugArt(palette) {
  const S = 512, [c, x] = TX.makeCanvas(S, S), h = S / 2, disc = (r, col) => { x.fillStyle = col; x.beginPath(); x.arc(h, h, r * h, 0, 7); x.fill(); };
  const petals = (r, n, size, col) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2; x.beginPath(); x.ellipse(h + cos(a) * r * h, h + sin(a) * r * h, size * h, size * h * 0.62, a, 0, 7); x.fill(); } };
  const [ground, a, b, d] = palette;
  disc(1, ground); petals(0.9, 26, 0.066, a); disc(0.78, b); disc(0.75, ground); petals(0.62, 16, 0.075, d); petals(0.44, 12, 0.07, a); disc(0.31, b); disc(0.28, ground); petals(0.13, 8, 0.1, d); disc(0.06, b);
  x.globalAlpha = 0.09; x.strokeStyle = '#7a4a3a'; for (let i = 2; i < 60; i++) { x.beginPath(); x.arc(h, h, i * h / 60, 0, 7); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/* ── The bed ──────────────────────────────────────────────────────────────── */
export function plaidArt() {
  const S = 256, [c, x] = TX.makeCanvas(S, S);
  x.fillStyle = '#f9dfd6'; x.fillRect(0, 0, S, S);
  const band = (at, w, col, k) => { x.globalAlpha = k; x.fillStyle = col; x.fillRect(at, 0, w, S); x.fillRect(0, at, S, w); };
  band(16, 72, '#eba9ad', 0.55); band(136, 72, '#b9cf9f', 0.5); band(44, 10, '#fffaf0', 0.8); band(168, 8, '#fffaf0', 0.8); band(108, 5, '#d98f7f', 0.6); band(236, 5, '#d98f7f', 0.6);
  x.globalAlpha = 0.07; x.strokeStyle = '#6b3b30'; for (let i = 0; i < S; i += 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.moveTo(0, i); x.lineTo(S, i); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
/* A bed for two, `top` high at the mattress, its headboard at z = 0. Returns { group, tuck }: tuck(i, how, dt, breath) moves the blanket on side i (0 left, 1 right): 'made', 'open' (thrown back, so someone can get in)
   or 'over' whoever lies there, with their hips at z = `hips` and `side` from the middle. `breath` lifts it a little. */
export function bed(parent, p, plaid, { w = 2.3, l = 2.14, top = 0.33, hips = 1.38, side = 0.55 } = {}) {
  const g = group(parent, p), hw = w / 2, linen = satin(LINEN, { bumpScale: 0.5, glow: 0.14 });
  const head = [[-hw - 0.08, 0], [hw + 0.08, 0], [hw + 0.08, 0.74]];
  for (let i = 0; i <= 30; i++) { const t = i / 30, x = (hw + 0.08) * (1 - 2 * t); head.push([x, 0.8 + 0.32 * sin(PI * t) + 0.05 * abs(sin(PI * 3 * t))]); }
  head.push([-hw - 0.08, 0.74]);
  add(g, slab(cutShape(head, [heartPts(0.22, 0, 0.94).reverse()]), 0.1, { bevel: 0.04, seg: 4 }), oak());
  for (const s of [-1, 1]) { add(g, rod(0.055, 0.96, 16), honey(), { p: [s * (hw + 0.05), 0, 0.05] }); add(g, ball(0.072), oak(), { p: [s * (hw + 0.05), 0.99, 0.05] }); add(g, rod(0.055, 0.34, 16), honey(), { p: [s * (hw + 0.03), 0, l - 0.02] }); add(g, ball(0.066), oak(), { p: [s * (hw + 0.03), 0.37, l - 0.02] }); add(g, rbox(0.06, 0.13, l - 0.1, 0.026), oak(), { p: [s * (hw - 0.01), 0.14, l / 2 + 0.04] }); }
  add(g, slab(cutShape(roundRectPts(w + 0.02, 0.18, 0.05), [-0.66, -0.22, 0.22, 0.66].map((x) => heartPts(0.1, x, -0.005).reverse())), 0.07, { bevel: 0.025, seg: 3 }), oak(), { p: [0, 0.16, l - 0.04] });
  add(g, rbox(w, 0.22, l - 0.12, 0.09, 6), linen, { p: [0, top - 0.11, l / 2 + 0.03] });
  // a big soft pillow for each: as wide as a head
  for (const s of [-1, 1]) { add(g, cushion(w * 0.475, 0.62, 0.25), linen, { p: [s * w * 0.243, top + 0.13, 0.4], r: [-1.2, 0, s * -0.02] }); add(g, cushion(w * 0.4, 0.34, 0.17), satin(s < 0 ? CLAY.lavender : CLAY.sage, { bumpScale: 0.5 }), { p: [s * w * 0.243, top + 0.27, 0.19], r: [-0.35, 0, s * 0.03] }); }

  /* The blanket: over the mattress, round its edges and down both sides. It is worked out again whenever it moves. */
  const r = 0.085, drop = 0.2, flat = hw - r + 0.045, arc = r * PI / 2, half = flat + arc + drop, end = l - 0.1, MADE = 0.74, OPEN = l - 0.55, OVER = hips - 0.27, NX = 72, NZ = 36;
  const now = [0, 1].map(() => ({ edge: MADE, lump: 0, breath: 0 })), bent = [NaN, NaN, NaN, NaN, NaN, NaN];
  // how high someone under it reaches, by how far it is from their hips: chest, lap, knees, toes
  const BODY = [[-0.5, 0.62], [-0.3, 0.52], [-0.12, 0.44], [0.06, 0.42], [0.24, 0.40], [0.36, 0.38], [0.47, 0.34], [0.58, 0.15], [0.68, 0]];
  const over = (d) => { let i = 0; while (i < BODY.length - 2 && d > BODY[i + 1][0]) i++; const [a, h] = BODY[i], [b, k] = BODY[i + 1]; return h + (k - h) * smooth(a, b, d); };
  function point(u, v, up, out, j, band) {
    const s = (u - 0.5) * 2 * half, a = abs(s), sg = Math.sign(s), m = smooth(-0.14, 0.14, s), edge = now[0].edge + (now[1].edge - now[0].edge) * m, z = band ? edge - 0.03 + 0.2 * v : edge + (end - edge) * v, slack = 1 - (end - edge) / (end - MADE);
    const folds = max(0, slack - 0.25) * (0.05 + 0.055 * sin((z - edge) / max(0.1, end - edge) * 15 + s * 2)) * smooth(end, end - 0.1, z), soft = 0.012 * sin(s * 5 + z * 3) + 0.01 * sin(z * 6 + s), rip = 0.013 * sin(z * 15) + 0.008 * sin(z * 27 + 1);
    let x = s, y;
    if (a <= flat) { y = r * 0.2 + up + folds + soft * smooth(flat, flat * 0.6, a); let lift = 0; for (const i of [0, 1]) { const q = now[i]; if (!q.lump) continue; const e = (s - (i ? side : -side)) / 0.47; if (abs(e) < 1) { const d = z - hips, h = over(d) * (1 + q.breath * smooth(0.2, -0.3, d)); lift = max(lift, q.lump * h * (1 - e * e) ** 0.62); } } y = max(y, lift + up + 0.3 * soft); }
    else if (a <= flat + arc) { const t = (a - flat) / r; x = sg * (flat + sin(t) * (r + up)); y = r * 0.2 - r + cos(t) * (r + up) + folds * cos(t); }
    else { const k = (a - flat - arc) / drop; x = sg * (flat + r + up + k * 0.02 + rip * k * 1.8); y = r * 0.2 - r - k * drop + 0.012 * sin(z * 9) * k; }
    out.setXYZ(j, x, top + y, z);
  }
  const cloth = (nz, mat, scale, up, band) => {
    const geo = new THREE.BufferGeometry(), n = (NX + 1) * (nz + 1), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage), uv = [], ix = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= NX; i++) { uv.push((i / NX - 0.5) * 2 * half * scale, j / nz * (band ? 0.2 : end - MADE) * scale); if (i < NX && j < nz) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; ix.push(a, c, b, b, c, d); } }
    geo.setAttribute('position', pos); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix); const mesh = add(g, geo, mat); mesh.userData.keep = true; mesh.frustumCulled = false;
    return () => { for (let j = 0; j <= nz; j++) for (let i = 0; i <= NX; i++) point(i / NX, j / nz, up, pos, j * (NX + 1) + i, band); pos.needsUpdate = true; geo.computeVertexNormals(); };
  };
  const layers = [cloth(NZ, plaid, 1.55, 0.012, false), cloth(6, satin(LINEN, { bumpScale: 0.5, glow: 0.14, side: THREE.DoubleSide }), 1, 0.032, true)];             // and the turned-down sheet
  const shape = () => { const want = now.flatMap((q) => [q.edge, q.lump, q.breath * q.lump]); if (want.every((v, i) => abs(v - bent[i]) < 4e-4)) return false; want.forEach((v, i) => { bent[i] = v; }); layers.forEach((f) => f()); return true; };
  shape(); contact(g, w + 0.8, l + 0.7, { p: [0, 0, l / 2], strength: 0.45 });
  return { group: g, tuck(i, how, dt, breath = 0) { const q = now[i], k = 1 - Math.exp(-dt * (how === 'open' ? 11 : 5)); q.edge += ((how === 'made' ? MADE : how === 'open' ? OPEN : OVER) - q.edge) * k; q.lump += ((how === 'over' ? 1 : 0) - q.lump) * k; if (q.lump < 0.002 && how !== 'over') q.lump = 0; q.breath = breath; return i ? shape() : false; } };
}

/* ── Cabinets ─────────────────────────────────────────────────────────────── */
/* An open bookcase, w wide and h high, with its shelves filled by `fill(shelf, y, width)`. */
export function bookcase(parent, p, ry, { w = 1.2, h = 0.8, d = 0.3, shelves = 2, fill, mat = oak(), back = honey() } = {}) {
  const g = group(parent, p, ry), o = mat, t = 0.04;
  add(g, rbox(w + 0.06, 0.05, d + 0.04, 0.02), o, { p: [0, h, 0] }); add(g, rbox(w, 0.05, d, 0.015), o, { p: [0, 0.075, 0] }); add(g, rbox(w, h, 0.025, 0.008), back, { p: [0, h / 2 + 0.03, -d / 2 + 0.013] });
  for (const s of [-1, 1]) add(g, rbox(t, h - 0.02, d, 0.014), o, { p: [s * (w / 2 - t / 2), h / 2, 0] });
  for (let i = 0; i < shelves; i++) { const y = 0.1 + i * ((h - 0.1) / shelves); if (i) add(g, rbox(w - t, 0.032, d - 0.02, 0.01), o, { p: [0, y - 0.016, 0] }); if (fill) fill(group(g, [-w / 2 + t + 0.02, y, 0]), i, w - t * 2 - 0.04); }
  contact(g, w + 0.45, d + 0.5, { strength: 0.4 });
  return g;
}
export function dresser(parent, p, ry, { w = 1.1, h = 0.72, d = 0.4, color = CREAM } = {}) {
  const g = group(parent, p, ry), m = satin(color, { glow: 0.14 }), rows = 2, cols = 2, iw = w - 0.1, ih = h - 0.16;
  add(g, rbox(w, h - 0.1, d, 0.045, 4), m, { p: [0, (h - 0.1) / 2 + 0.09, 0] }); add(g, rbox(w + 0.07, 0.05, d + 0.05, 0.022), oak(), { p: [0, h + 0.005, 0] });
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const x = (j - 0.5) * iw / cols, y = 0.13 + (i + 0.5) * ih / rows; add(g, rbox(iw / cols - 0.035, ih / rows - 0.035, 0.03, 0.013), satin(LINEN, { glow: 0.14 }), { p: [x, y, d / 2 + 0.004] }); add(g, ball(0.018), gold(), { p: [x, y, d / 2 + 0.03] }); }
  for (const sx of [-1, 1]) for (const z of [-1, 1]) add(g, turned([[0, 0], [0.02, 0], [0.032, 0.1], [0, 0.11]], 12), honey(), { p: [sx * (w / 2 - 0.08), 0, z * (d / 2 - 0.07)] });
  contact(g, w + 0.45, d + 0.5, { strength: 0.4 });
  return g;
}
export { gold, circlePts };
