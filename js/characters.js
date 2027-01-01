// The two of us. Settings are in character-looks.js; this file does the modelling and gives each figure its joints.
// What they do with them is in life.js.
// Faces are drawn: eyes, brows and mouths are flat shapes laid on the head. Hair is cut from panels.
// Each moving part is one mesh with its colours painted on the vertices, so a whole figure costs very few draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noiseTexture } from './textures.js';
import { satin, swatch, group, tube, turned, rbox, slab, soften, polyShape, roundRectPts, heartPts, contact, CLAY } from './kit.js';
import { BUILD, LOOKS, PAIR } from './character-looks.js';

const { sin, cos, PI, abs, max, min, sqrt, pow, exp, sign } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const rad = (d) => d * PI / 180, lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const spow = (v, e) => sign(v) * pow(abs(v), e);
const HEAD = BUILD.head;

/* ── Painted matte clay ───────────────────────────────────────────────────── */
let paint, ink;
function matte(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.12, ...o });
  // the faint inner glow every clay piece has here, in the piece's own colour
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
  return m;
}
const clayPaint = () => (paint = paint || matte({ bumpMap: noiseTexture(), bumpScale: 0.06 }));
const facePaint = () => (ink = ink || matte({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
const tint = new Map();
const hue = (c) => { if (!tint.has(c)) tint.set(c, swatch(c, 1.16)); return tint.get(c); };

/* Collects shapes, then bakes them into one mesh. `color` is a swatch, or a function (x, y, z, out) that paints each point. */
class Lump {
  constructor() { this.geos = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, loose = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const scale = typeof s === 'number' ? V(s, s, s) : V(...s);
    g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), scale));
    const at = g.attributes.position, out = new Float32Array(at.count * 3), c = new THREE.Color();
    for (let i = 0; i < at.count; i++) {
      if (typeof color === 'function') color(at.getX(i), at.getY(i), at.getZ(i), c); else c.copy(hue(color));
      out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 3));
    if (loose) { const n = this.geos.reduce((k, o) => k + o.attributes.position.count, 0); (this.loose ||= []).push([n, n + at.count]); }
    this.geos.push(g);
    return this;
  }
  into(parent, cast = true) {
    const m = new THREE.Mesh(mergeGeometries(this.geos), clayPaint());
    m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
}

/* ── Soft-boxed solids ────────────────────────────────────────────────────── */
/* Between a ball and a box. e = 2 is a ball, higher is squarer. `shape` may push each point (x, y, z in -1…1). */
function pebble(w, h, d, e = 2.6, shape = null, seg = 28, rows = 18) {
  const g = new THREE.SphereGeometry(1, seg, rows), at = g.attributes.position, k = 2 / e, v = V();
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i), r = sqrt(max(0, 1 - y * y)), c = r > 1e-6 ? at.getX(i) / r : 0, s = r > 1e-6 ? at.getZ(i) / r : 0;
    v.set(spow(c, k) * pow(r, k), spow(y, k), spow(s, k) * pow(r, k));
    if (shape) shape(v);
    at.setXYZ(i, v.x * w, v.y * h, v.z * d);
  }
  return soften(g, 1.0);
}
/* A garment turned from a profile, then squared off, flattened and folded. fold(angle, y) scales the radius. */
function cut(pts, { depth = 0.84, square = 2.35, fold = null, seg = 48, rows = 26, crease = 0.75 } = {}) {
  const g = turned(pts, seg, rows), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), r = Math.hypot(x, z); if (r < 1e-5) continue;
    const c = x / r, s = z / r, q = pow(pow(abs(c), square) + pow(abs(s), square), -1 / square) * (fold ? fold(Math.atan2(s, c), y) : 1);
    at.setXYZ(i, c * r * q, y, s * r * q * depth);
  }
  return soften(g, crease);
}

/* ── The head ─────────────────────────────────────────────────────────────── */
const EH = 2.35, box = (y) => (y < 0 ? 2.95 : 2.25);                                                       // how boxy it is seen from above and from the side
const jowl = (h) => 1 + HEAD.jowl * exp(-(((h + 0.42) / 0.45) ** 2)) - 0.05 * smooth(0.1, 1, h);        // h: -1 at the chin, 1 at the crown
/* Height of the face at (x, y): the drawn features are laid on this. */
function faceZ(x, y) {
  const e = box(y), R = pow(max(0, 1 - pow(abs(y / HEAD.h), e)), 1 / e), k = abs(x) / (HEAD.w * jowl(y / HEAD.h));
  return HEAD.d * pow(max(0, pow(R, EH) - pow(k, EH)), 1 / EH);
}
function faceNormal(x, y) {
  const e = 0.004; return V(faceZ(x - e, y) - faceZ(x + e, y), faceZ(x, y - e) - faceZ(x, y + e), 2 * e).normalize();
}
const onFace = (x, y, lift = 0) => V(x, y, faceZ(x, y)).addScaledVector(faceNormal(x, y), lift);
/* The head at a height (theta from the crown) and angle around it. */
function skull(a, theta, grow, out) {
  const e = box(cos(theta)), y = spow(cos(theta), 2 / e), R = pow(max(0, sin(theta)), 2 / e), j = jowl(y), s = sin(a), c = cos(a);
  const k = pow(pow(abs(s), EH) + pow(abs(c), EH), -1 / EH);
  return out.set(s * k * R * (HEAD.w * j + grow), y * (HEAD.h + grow), c * k * R * (HEAD.d + grow));
}
function headShape() {
  const g = new THREE.SphereGeometry(1, 52, 36), at = g.attributes.position, v = V();
  for (let i = 0; i < at.count; i++) { skull(Math.atan2(at.getX(i), at.getZ(i)), Math.acos(min(1, max(-1, at.getY(i)))), 0, v); at.setXYZ(i, v.x, v.y, v.z); }
  return soften(g, 1.2);
}

/* ── Hair ─────────────────────────────────────────────────────────────────── */
const THICK = 0.034, HANG = 0.30;
const keyed = (keys, s) => {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (s <= keys[i][0]) {                      // one flowing curve through the points
    const [x0, y0] = keys[i - 1], [x1, y1] = keys[i], b = keys[i - 2] || keys[i - 1], a = keys[i + 1] || keys[i], h = x1 - x0, k = (s - x0) / h;
    const m0 = i > 1 ? (y1 - b[1]) / (x1 - b[0]) * h : 0, m1 = i < keys.length - 1 ? (a[1] - y0) / (a[0] - x0) * h : 0;
    return y0 * (1 + 2 * k) * (1 - k) ** 2 + m0 * k * (1 - k) ** 2 + y1 * k * k * (3 - 2 * k) + m1 * k * k * (k - 1);
  }
  return keys[keys.length - 1][1];
};
const FINE = [0, 0.015, 0.05, 0.11, 0.25, 0.5, 0.75, 0.89, 0.95, 0.985, 1], ROUND = [0, 0.03, 0.09, 0.18, 0.29, 0.40, 0.5, 0.60, 0.71, 0.82, 0.91, 0.97, 1];
/* One panel: a slab of even thickness with a small rounded edge, blunt at the end.
   With `wave`, `tip`, `arc`, `full` or `over` it becomes a soft lock instead (see character-looks.js). */
function panel(P) {
  const { wave = null, tip = 0, arc = 0, full = 0, over = 0 } = P, N = wave ? 36 : 30, across = full ? ROUND : FINE;
  const taper = (k) => 1 - tip * pow(smooth(0.58, 1, k), 1.4);
  const rows = [...Array.from({ length: N }, (_, i) => (i / N) * 0.93), 0.945, 0.965, 0.982, 0.994, 1], U = across.length, v0 = V(), dU = V(), dV = V(), tmp = V();
  const at = (u, k, lift, out) => {
    const s = lerp(P.end[0], P.end[1], u) * k * (1 - arc * (2 * u - 1) ** 2), a0 = keyed(P.from, s), a1 = keyed(P.to, s), mid = (a0 + a1) / 2;
    const w = 1 - P.slit * smooth(0.52, 1, k) * (0.35 + 0.65 * smooth(0.6, 1, k)) * taper(k), a = rad(mid + (lerp(a0, a1, u) - mid) * w);
    skull(a, min(1, s) * PI / 2, (P.under ? 0.002 : 0.008) + over * smooth(0, 0.85, s) + lift, out);
    out.y += 0.016 * max(0, out.y / HEAD.h) ** 2;                               // a rounder crown than the head's own
    if (s > 1) {
      const fall = s - 1, front = smooth(0.1, 0.5, cos(a));                      // hangs from the widest part, drawing in under the jaw
      const inX = 1 - (0.20 + 0.10 * front) * smooth(0.25, 1.35, fall) + 0.035 * smooth(0.9, 1.6, fall), inZ = 1 - 0.20 * smooth(0.2, 1.3, fall);
      out.x *= inX; out.z = out.z * inZ + front * 0.030 * smooth(0.3, 1.2, fall); out.y -= fall * HANG;
    }
    if (wave) {                                                                 // a loose S, growing from the mid-lengths to the ends, sideways and in and out
      const m = rad(mid), g = smooth(wave.from, wave.from + 0.7, s), t = PI * 2 * (s - wave.from) / wave.length + wave.phase;
      const side = wave.size * g * sin(t) * (P.flip ? -1 : 1), away = wave.size * g * (wave.out * cos(t) + 0.55);
      out.x += cos(m) * side + sin(m) * away; out.z += -sin(m) * side + cos(m) * away;
    }
    return out;
  };
  const width = (k) => { const s = lerp(P.end[0], P.end[1], 0.5) * k; return max(0.004, abs(rad(keyed(P.to, s) - keyed(P.from, s))) * 0.27 * pow(sin(min(1, s) * PI / 2), 0.8) * taper(k)); };
  const length = lerp(P.end[0], P.end[1], 0.5) * 0.34;
  const lift = (u, k) => {
    const r = 0.013, side = min(u, 1 - u) * width(k), low = (1 - k) * length, open = smooth(0.30, 0.62, k) * (P.slit ? 1 : 0.0);
    const round = (d) => sqrt(max(0, 1 - (1 - min(1, d / r)) ** 2));
    return THICK * (P.under ? 0.5 : 1) * lerp(1, round(side), open) * round(low) + full * sin(PI * u) * smooth(0.25, 0.7, k) * round(low);
  };
  const thin = (u, k) => lift(u, k) * (tip ? lerp(1, 0.45, smooth(0.80, 1, k)) : 1);                 // a lock is finer at its tip
  const pos = [], nor = [], idx = [], shade = [], n = rows.length, E = 0.004;
  for (const outer of [true, false]) for (const k of rows) for (const u of across) {
    const f = (uu, kk, out) => at(uu, kk, outer ? thin(uu, kk) : 0, out);
    f(u, k, v0); pos.push(v0.x, v0.y, v0.z);
    const u0 = max(0, u - E), u1 = min(1, u + E), k0 = max(0, k - E), k1 = min(1, k + E);
    f(u1, k, dU).sub(f(u0, k, tmp)); f(u, k1, dV).sub(f(u, k0, tmp)); dV.cross(dU);
    if (k < 0.01 || dV.lengthSq() < 1e-16) dV.set(0, 1, 0); dV.normalize(); if (!outer) dV.negate();
    nor.push(dV.x, dV.y, dV.z); shade.push(outer ? 1 : 0.74);
  }
  for (const o of [0, 1]) for (let j = 0; j < n - 1; j++) for (let i = 0; i < U - 1; i++) {
    const a = o * n * U + j * U + i, b = a + 1, c = a + U, d = c + 1; if (o) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
  }
  for (let j = 0; j < n - 1; j++) for (const i of [0, U - 1]) {                   // the sides
    const a = j * U + i, c = a + U, b = a + n * U, d = c + n * U; if (i) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
function hair(lump, look) {
  const base = hue(look.colors.hair), shine = hue(look.colors.shine);
  look.hair.forEach((P, i) => lump.add(panel(P), (x, y, z, out) => {
    const lock = P.wave ? lerp(1, P.under ? 0.80 : P.over ? 1.05 : 0.93, smooth(0.5, -0.4, y / HEAD.h)) : 1;      // loose locks separate a little in tone
    // one soft band of light around the crown, a little different on each panel
    const h = y / HEAD.h, band = exp(-(((h - 0.62 - 0.05 * ((i * 7) % 3 - 1)) / 0.20) ** 2));
    out.copy(base).lerp(shine, 0.55 * band + 0.18 * smooth(-0.6, -2, h)).multiplyScalar(1 - 0.10 * smooth(0.2, -0.9, h) * smooth(0.12, -0.05, z)).multiplyScalar(lock);
  }, { loose: true }));
}

/* ── Drawing on the face ──────────────────────────────────────────────────── */
/* Flat shapes with their colours. `place` turns a point of the drawing into (x, y) on the face, and may move with the eyes. */
class Drawing {
  constructor() { this.pts = []; this.idx = []; this.col = []; }
  put(pts, idx, color, lift, tag) {
    const n = this.pts.length, c = typeof color === 'number' ? hue(color) : color;
    for (const [x, y, ...more] of pts) { this.pts.push({ x, y, more, lift, tag }); this.col.push(c.r, c.g, c.b); }
    for (const i of idx) this.idx.push(n + i);
    return this;
  }
  /* A filled shape from its outline (angle → [x, y]) around a centre. */
  fill(cx, cy, outline, color, lift, tag, rings = 4, seg = 44) {
    const pts = [[cx, cy, 0, 0]], idx = [];
    for (let r = 1; r <= rings; r++) for (let i = 0; i < seg; i++) { const o = outline((i / seg) * PI * 2), k = r / rings; pts.push([cx + o[0] * k, cy + o[1] * k, (o[2] || 0) * k, (o[3] || 0) * k]); }
    const at = (r, i) => 1 + (r - 1) * seg + (i % seg);
    for (let i = 0; i < seg; i++) { idx.push(0, at(1, i), at(1, i + 1)); for (let r = 1; r < rings; r++) idx.push(at(r, i), at(r + 1, i), at(r, i + 1), at(r, i + 1), at(r + 1, i), at(r + 1, i + 1)); }
    return this.put(pts, idx, color, lift, tag);
  }
  /* A pen line through points, round at the ends. */
  line(through, thick, color, lift, tag) {
    const curve = new THREE.CatmullRomCurve3(through.map(([x, y]) => V(x, y, 0))), n = 26, pts = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const k = i / n, p = curve.getPointAt(k), t = curve.getTangentAt(k), end = sqrt(max(0, 1 - max(0, 1 - min(k, 1 - k) / 0.07) ** 2)), w = (typeof thick === 'function' ? thick(k) : thick) * max(0.05, end);
      for (const s of [-1, 0, 1]) pts.push([p.x - t.y * w * s, p.y + t.x * w * s]);
      if (i < n) for (const s of [0, 1]) { const a = i * 3 + s, b = a + 1, c = a + 3, d = b + 3; idx.push(a, c, b, b, c, d); }
    }
    return this.put(pts, idx, color, lift, tag);
  }
  into(parent, place = null) {
    const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(this.pts.length * 3), 3), nor = pos.clone(), me = this;
    g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx);
    const xy = [0, 0];
    const lay = () => {
      me.pts.forEach((p, i) => {
        xy[0] = p.x; xy[1] = p.y; if (place) place(p, xy);
        const z = faceZ(xy[0], xy[1]); if (!p.n) p.n = faceNormal(p.x, p.y);
        pos.setXYZ(i, xy[0] + p.n.x * p.lift, xy[1] + p.n.y * p.lift, z + p.n.z * p.lift); nor.setXYZ(i, p.n.x, p.n.y, p.n.z);
      });
      pos.needsUpdate = nor.needsUpdate = true;
    };
    lay(); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.3;
    const m = new THREE.Mesh(g, facePaint()); m.receiveShadow = true; m.renderOrder = 1; m.userData.lay = lay; parent.add(m);
    m.userData.tone = (tag, c) => { const at = g.attributes.color; me.pts.forEach((p, i) => { if (p.tag && p.tag[tag]) at.setXYZ(i, c.r, c.g, c.b); }); at.needsUpdate = true; };
    return m;
  }
}
const oval = (w, h, e = 2.15) => (a) => [spow(cos(a), 2 / e) * w, spow(sin(a), 2 / e) * h];

function face(head, look) {
  const c = look.colors, f = look.face, E = BUILD.eyes, skin = hue(c.skin), warm = hue(c.warm), solid = new Lump();
  solid.add(headShape(), (x, y, z, out) => out.copy(skin).lerp(warm, 0.13 * smooth(-0.12, -0.23, y) + 0.10 * smooth(0.20, 0.30, abs(x))));
  // ears: a shallow cup, set level with the nose
  for (const s of [-1, 1]) {
    solid.add(pebble(0.036, 0.062, 0.046, 2.3, null, 22, 16), (x, y, z, out) => out.copy(skin).lerp(warm, 0.22), { p: [s * 0.330, -0.050, -0.012], r: [0, s * -0.45, s * -0.12] });
    solid.add(pebble(0.021, 0.036, 0.026, 2.2, null, 16, 12), (x, y, z, out) => out.copy(skin).lerp(warm, 0.62), { p: [s * 0.343, -0.050, 0.012], r: [0, s * -0.75, s * -0.12] });
  }
  // the nose: a small soft wedge, wider at the bottom
  solid.add(pebble(0.021, 0.0155, 0.020, 2.5, (v) => { v.x *= 1 - 0.32 * smooth(-0.6, 1, v.y); v.z *= 1 - 0.25 * smooth(-0.4, 1, v.y); }, 24, 16), c.nose, { p: onFace(0, BUILD.nose.y, 0.006).toArray(), r: [-0.10, 0, 0] });
  hair(solid, look);
  if (look.accessories.includes('glasses')) glasses(solid, look);
  const mesh = solid.into(head); swings(mesh, solid.loose, (x, y) => smooth(-0.04, -0.46, y) ** 1.2);                     // only what hangs below the cheeks

  // `live` is the expression of the moment. Everything drawn below is laid on the head again whenever its part of it changes.
  const live = { open: 1, x: 0, y: 0, lid: 0, lower: 0, wide: 0, brow: 0, worry: 0, skew: 0, blush: 0, curve: 0, width: 1, slant: 0, gap: 0, round: 0 };
  const F = { live, hair: mesh }, pen = new Drawing(), B = f.brow, cheeks = [skin.clone().lerp(hue(c.blush), 0.62), skin.clone().lerp(hue(c.blush), 1).lerp(new THREE.Color(0xe8506a), 0.16)], tone = new THREE.Color();
  // cheeks, brows, marks
  for (const s of [-1, 1]) {
    pen.fill(s * BUILD.blush.x, BUILD.blush.y, oval(0.032, 0.019, 2), cheeks[0], 0.0012, { cheek: true, cx: s * BUILD.blush.x });
    pen.line([-1, -0.35, 0.35, 1].map((k) => [s * (E.x + 0.004) + k * B.w, E.y + B.y + B.arch * (1 - k * k) - s * k * B.tilt]), (k) => B.thick * (0.7 + 0.5 * sin(PI * k)), c.hair, 0.0015, { brow: s, cx: s * (E.x + 0.004) });
  }
  for (const [x, y] of f.marks) pen.fill(x, y, oval(0.0042, 0.0042, 2), 0x8a5a48, 0.0016, null, 1, 12);
  const marks = pen.into(head, (p, xy) => {
    const g = p.tag; if (!g) return;
    if (g.cheek) { const k = 1 + 0.22 * live.blush; xy[0] = g.cx + (p.x - g.cx) * k; xy[1] = BUILD.blush.y + (p.y - BUILD.blush.y) * k; } else xy[1] += live.brow + g.brow * live.skew - g.brow * (p.x - g.cx) / B.w * live.worry;
  });

  // the eyes: outline, white, iris, pupil, one small light
  const eyes = new Drawing(), LINE = 0.0052;
  for (const s of [-1, 1]) {
    const cx = s * E.x, o = oval(E.w, E.h, 2.25);
    eyes.fill(cx, E.y, (a) => { const [x, y] = o(a), up = max(0, sin(a)); return [x, y, cos(a) * LINE * (0.62 + 0.4 * up), sin(a) * LINE * (0.55 + 0.85 * up)]; }, c.line, 0.0014, { cx, rim: true });
    eyes.fill(cx, E.y, o, 0xfffdf8, 0.0026, { cx });
    eyes.fill(cx - s * 0.003, E.y + 0.002, oval(E.w * 0.755, E.h * 0.80, 2.1), c.line, 0.0038, { cx, moves: true });
    eyes.fill(cx - s * 0.003, E.y + 0.002, oval(E.w * 0.68, E.h * 0.735, 2.1), c.iris, 0.0048, { cx, moves: true });
    eyes.fill(cx - s * 0.003, E.y + 0.002, oval(E.w * 0.42, E.h * 0.48, 2.1), c.pupil, 0.0058, { cx, moves: true });
    eyes.fill(cx - s * 0.003 - 0.0110, E.y + 0.0180, oval(0.0062, 0.0072, 2), 0xffffff, 0.0068, { cx, moves: true }, 2, 20);
    for (let i = 0; i < f.lashes; i++) {
      const a = rad(24 + i * 27), [x, y] = [cos(a) * (E.w + 0.003), sin(a) * (E.h + 0.004)];
      eyes.line([[cx + s * x, E.y + y], [cx + s * (x + 0.007), E.y + y + 0.0045], [cx + s * (x + 0.0135), E.y + y + 0.0115]], (k) => 0.0030 * (1 - 0.55 * k), c.line, 0.0016, { cx, lash: true });
    }
  }
  const lidY = f.lid * E.h, bow = (1 - f.lid) * 0.030;
  const open = eyes.into(head, (p, xy) => {
    const g = p.tag; let x = p.x - g.cx, y = p.y - E.y;
    if (g.moves) {
      x += live.x; y += live.y;
      const r = pow(pow(abs(x / (E.w * 0.97)), 2.25) + pow(abs(y / (E.h * 0.97)), 2.25), 1 / 2.25); if (r > 1) { x /= r; y /= r; }          // never leaves the white
    }
    if (!g.lash) {
      y = min(y, lerp(lidY, E.h, max(0, live.wide)) - live.lid * E.h * (1.25 + 0.42 * sign(g.cx) * x / E.w) - bow * (x / E.w) ** 2);                         // a relaxed, gently curved lid
      y = max(y, -E.h * (1 - 0.40 * live.lower) + 0.030 * live.lower * (1 - (x / E.w) ** 2) - 0.012 * live.lower);                                       // and the lower one, which a smile pushes up
    } else y -= live.lid * E.h * 0.9;
    const k = 1 + 0.09 * live.wide; x *= k; y *= k * live.open;
    if (g.rim) { x += p.more[0]; y += p.more[1]; }
    xy[0] = g.cx + x; xy[1] = E.y - E.h * 0.18 * (1 - live.open) + y;
  });

  // closed with a smile
  const joy = new Drawing();
  for (const s of [-1, 1]) joy.line([-1, -0.55, 0, 0.55, 1].map((k) => [s * E.x + k * E.w * 1.05, E.y - 0.016 + 0.034 * (1 - k * k)]), 0.0062, c.line, 0.0018);
  const shut = joy.into(head); shut.visible = false;
  // and asleep: the same arcs, resting the other way up
  const doze = new Drawing();
  for (const s of [-1, 1]) doze.line([-1, -0.55, 0, 0.55, 1].map((k) => [s * E.x + k * E.w * 1.0, E.y - 0.012 - 0.026 * (1 - k * k)]), 0.0056, c.line, 0.0018);
  const dream = doze.into(head); dream.visible = false;

  // one mouth for everything: a pen line that can bend, widen, and open into a laugh or a small "oh"
  const M = f.mouth, my = BUILD.mouth.y, lips = new Drawing();
  const layer = (color, lift, inX, inY, down) => lips.fill(0, 0, (a) => [spow(cos(a), 0.86), sin(a)], color, lift, { inX, inY, down });
  layer(c.line, 0.0014, 0, 0, 0); layer(0xd9535a, 0.0028, 0.0055, 0.0065, 0.0026);
  lips.fill(0, 0, (a) => [cos(a), sin(a)], 0xf49a94, 0.0042, { tongue: true }, 3, 28);
  { const pts = [], idx = [], n = 26; for (let i = 0; i <= n; i++) { for (const s of [-1, 0, 1]) pts.push([(i / n) * 2 - 1, s]); if (i < n) for (const s of [0, 1]) { const a = i * 3 + s, b = a + 1, e = a + 3, d = b + 3; idx.push(a, e, b, b, e, d); } } lips.put(pts, idx, c.line, 0.0052, { lip: true }); }
  const mouth = lips.into(head, (p, xy) => {
    const g = p.tag, w = M.w * live.width, bend = M.curve + live.curve, flat = (1 - 0.75 * live.round) * (1 - 0.72 * live.gap * (1 - live.round)), H = live.gap * 0.043, drop = 0.004 * live.gap;
    const lip = (k) => my + drop + (bend * (k * k - 0.5) + (M.slant + live.slant) * k) * flat;
    if (g.lip) {
      const end = sqrt(max(0, 1 - max(0, 1 - min(p.x + 1, 1 - p.x) / 0.14) ** 2)), slope = (2 * bend * p.x * flat) / w, l = Math.hypot(1, slope), t = p.y * 0.0036 * max(0.05, end) * (1 - smooth(0.05, 0.35, live.round * live.gap));
      xy[0] = p.x * w - slope / l * t; xy[1] = lip(p.x) + t / l;
    } else if (g.tongue) { xy[0] = p.x * w * 0.50; xy[1] = lip(0) - H * 0.62 + p.y * H * 0.24; }
    else {
      const k = p.x, up = p.y >= 0, half = max(0, H - g.inY * live.gap), across = max(0, w - g.inX * live.gap) / w;
      xy[0] = k * w * across; xy[1] = lip(k * across) - g.down * live.gap + (up ? live.round * half * 0.9 : half) * p.y;
    }
  });
  let was = ['', '', ''], blushed = 0;
  const key = (...v) => v.map((n) => n.toFixed(4)).join();
  /* Show an expression. `joy` closes the eyes into two happy arcs, `asleep` into two restful ones. */
  F.show = (e, joy, asleep = false) => {
    Object.assign(live, e); live.open = max(0.02, live.open);
    open.visible = !joy && !asleep; shut.visible = joy && !asleep; dream.visible = asleep;
    const now = [key(live.brow, live.worry, live.skew, live.blush), joy ? was[1] : key(live.open, live.x, live.y, live.lid, live.lower, live.wide), key(live.curve, live.width, live.slant, live.gap, live.round)];
    [marks, open, mouth].forEach((m, i) => { if (now[i] !== was[i]) m.userData.lay(); }); was = now;
    if (abs(live.blush - blushed) > 0.02) { blushed = live.blush; marks.userData.tone('cheek', tone.copy(cheeks[0]).lerp(cheeks[1], blushed)); }
  };
  return F;
}

/* ── Accessories ──────────────────────────────────────────────────────────── */
function glasses(lump, look) {
  const E = BUILD.eyes, r = 0.079, z = HEAD.d + 0.017, c = look.colors.metal;
  for (const s of [-1, 1]) {
    const cx = s * (E.x + 0.001), yaw = 0.24, rim = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * PI * 2, x = cos(a) * r; return [cx + x * cos(yaw), E.y - 0.002 + sin(a) * r * 0.99, z - 0.018 - s * x * sin(yaw)]; });
    lump.add(tube(rim, 0.0066, 72, 8, true), c);
    lump.add(tube([[s * 0.188, E.y + 0.012, z - 0.037], [s * 0.232, E.y + 0.014, 0.196], [s * 0.300, E.y + 0.010, 0.110], [s * 0.326, E.y + 0.002, 0.020]], 0.0066, 22, 8), c);
  }
  lump.add(tube([[-0.037, E.y + 0.008, z - 0.002], [0, E.y + 0.020, z + 0.006], [0.037, E.y + 0.008, z - 0.002]], 0.0070, 14, 8), c);
}
function handbag(lump, c) {
  const [x, y, z] = [0.012, -0.012, 0.004], body = pebble(0.066, 0.050, 0.030, 3.6, (v) => { v.x *= 1 + 0.10 * smooth(0.8, -1, v.y); }, 32, 22);
  lump.add(body, c.bag, { p: [x, y - 0.150, z] });
  lump.add(slab(polyShape(roundRectPts(0.112, 0.046, 0.018, 0, 0, 6)), 0.012, { bevel: 0.005, seg: 3 }), c.bag, { p: [x, y - 0.127, z + 0.022] });        // the flap
  lump.add(pebble(0.0095, 0.0095, 0.005, 2.4, null, 16, 10), c.metal, { p: [x, y - 0.147, z + 0.036] });
  lump.add(tube([[x - 0.046, y - 0.112, z], [x - 0.038, y - 0.040, z], [x, y - 0.012, z], [x + 0.038, y - 0.040, z], [x + 0.046, y - 0.112, z]], 0.0068, 30, 8), c.strap);
}

/* ── Legs and shoes ───────────────────────────────────────────────────────── */
/* Each leg hangs from the hip and each shoe stands on the ground, so a step can bend at both ends. */
const HIP = 0.29, ANKLE = 0.06, LEG_X = 0.056;
function leg(root, look, s) {
  const c = look.colors, jacket = look.clothing.top === 'jacket', x = s * LEG_X, out = s * 0.10, joint = group(root, [x, HIP, 0]), shoe = group(root, [x, 0, 0]), l = new Lump(), f = new Lump();
  l.add(turned([[0, 0.05], [0.034, 0.05], [0.036, 0.10], [0.042, 0.20], [0.046, 0.30], [0, 0.31]], 22, 16), c.skin, { p: [0, -HIP, 0] });
  // one small shoe: rounded toe, higher at the ankle, flat underneath
  const upper = pebble(0.047, 0.044, 0.078, 2.5, (v) => { const toe = smooth(-0.35, 1, v.z); v.x *= 0.88 + 0.16 * smooth(-0.6, 0.7, v.z); if (v.y > 0) v.y *= 1.16 - 0.50 * toe; else v.y *= 0.8; }, 26, 18);
  f.add(upper, c.shoe, { p: [0, 0.044, 0.018], r: [0, out, 0] });
  const sole = pebble(0.0505, 0.0125, 0.082, 3.2, (v) => { v.x *= 0.88 + 0.16 * smooth(-0.6, 0.7, v.z); }, 32, 10);
  f.add(sole, c.sole, { p: [0, 0.0125, 0.018], r: [0, out, 0] });
  if (jacket) {
    l.add(cut([[0.030, 0.066], [0.043, 0.068], [0.045, 0.080], [0.043, 0.118], [0.036, 0.122]], { depth: 1, square: 2, seg: 26, rows: 14 }), c.sock, { p: [0, -HIP, 0] });
    for (const k of [0, 1]) f.add(rbox(0.040, 0.0075, 0.010, 0.0035, 2), c.sole, { p: [sin(out) * (0.045 + k * 0.022), 0.082 - k * 0.0095, 0.043 + k * 0.022], r: [0.46, out, 0] });
    l.add(cut([[0, 0.135], [0.058, 0.134], [0.064, 0.139], [0.064, 0.150], [0.062, 0.21], [0.066, 0.30], [0, 0.31]], { depth: 1.04, square: 2.4, seg: 30, rows: 20 }), c.bottom, { p: [s * 0.005, -HIP, 0] });   // shorts to the knee
  } else {
    f.add(tube([[-0.040, 0.060, 0.006], [s * 0.002, 0.082, 0.030], [0.040, 0.060, 0.006]], 0.0062, 16, 8), c.sole);
  }
  const mesh = l.into(joint); f.into(shoe);
  return { s, joint, shoe, fold: knee(mesh) };
}
/* A knee, for sitting. fold(bend, dir, x) bends the leg by `bend` at a rounded knee, so that the ankle lies in the direction `dir` from the hip, measured forwards from straight down; `x` is how
   far the ankle is to the side. The leg is as long bent as it is straight: it is only ever bent, never stretched. fold() makes it straight again. The shape is worked out when it changes. */
const SHIN = 32, kneeAt = (k) => smooth(0.30, 0.70, k);
/* How far the ankle is from the hip with the knee bent this much, as a share of the leg, and the other way round. */
const reachOf = (bend) => { let u = 0, v = 0; for (let i = 0; i < SHIN; i++) { const a = bend * (0.5 - kneeAt((i + 0.5) / SHIN)); u += sin(a); v += cos(a); } return sqrt(u * u + v * v) / SHIN; };
const REACH = Array.from({ length: 65 }, (_, i) => reachOf(i / 64 * 2.6));
export const legReach = (bend) => { const f = clamp(bend / 2.6, 0, 1) * 64, n = min(63, Math.floor(f)); return REACH[n] + (REACH[n + 1] - REACH[n]) * (f - n); };
export const legBend = (reach) => { let n = 0; while (n < 64 && REACH[n + 1] > reach) n++; if (n > 63) return 2.6; return (n + clamp((REACH[n] - reach) / (REACH[n] - REACH[n + 1]), 0, 1)) / 64 * 2.6; };
function knee(mesh) {
  const at = mesh.geometry.attributes.position, no = mesh.geometry.attributes.normal, P = at.array.slice(), N = no.array.slice(), L = HIP - ANKLE, line = new Float32Array((SHIN + 1) * 3); let last = '';
  return (bend, dir, x) => {
    const key = bend === undefined ? '' : [bend, dir, x].map((n) => n.toFixed(4)).join(); if (key === last) return; last = key;
    if (!key) { at.array.set(P); no.array.set(N); } else {
      const ds = L / SHIN, turn = (k) => dir + bend * (0.5 - kneeAt(k)); let u = 0, v = 0;                     // u forwards, v up
      for (let i = 0; i <= SHIN; i++) { line.set([u, v, turn(i / SHIN)], i * 3); const a = turn((i + 0.5) / SHIN); u += sin(a) * ds; v -= cos(a) * ds; }
      for (let i = 0; i < at.count; i++) {
        const j = i * 3, k = -P[j + 1] / L, f = clamp(k, 0, 1) * SHIN, n = min(SHIN - 1, Math.floor(f)), t = f - n, q = n * 3, a = line[q + 2] + (line[q + 5] - line[q + 2]) * t, over = (k - f / SHIN) * L, s = sin(a), c = cos(a);
        at.array[j] = P[j] + x * clamp(k, 0, 1);
        at.array[j + 2] = line[q] + (line[q + 3] - line[q]) * t + P[j + 2] * c + over * s; at.array[j + 1] = line[q + 1] + (line[q + 4] - line[q + 1]) * t + P[j + 2] * s - over * c;
        no.array[j + 2] = N[j + 2] * c - N[j + 1] * s; no.array[j + 1] = N[j + 2] * s + N[j + 1] * c;
      }
    }
    at.needsUpdate = no.needsUpdate = true; mesh.geometry.boundingSphere = null;
  };
}

/* ── Clothes ──────────────────────────────────────────────────────────────── */
function clothes(lump, look) {
  const c = look.colors;
  if (look.clothing.top === 'jacket') {
    // straight and a little boxy, with a gathered band at the hem and a collar the chin rests in
    lump.add(cut([[0, 0.272], [0.118, 0.270], [0.134, 0.276], [0.136, 0.300], [0.130, 0.308], [0.141, 0.322], [0.138, 0.400], [0.124, 0.500], [0.102, 0.590], [0.074, 0.640], [0, 0.655]], { depth: 0.80, square: 2.6, rows: 40, crease: 0.6 }), c.top);
    lump.add(cut([[0.060, 0.612], [0.098, 0.610], [0.106, 0.620], [0.104, 0.662], [0.096, 0.668], [0.080, 0.660]], { depth: 0.86, square: 2.3, rows: 22, crease: 0.6 }), c.top);
    const front = (y) => 0.80 * keyed([[0.27, 0.136], [0.31, 0.138], [0.40, 0.138], [0.50, 0.124], [0.59, 0.102], [0.66, 0.107]], y);
    lump.add(tube([0.276, 0.32, 0.40, 0.48, 0.56, 0.61, 0.655].map((y) => [0, y, front(y) + 0.0005]), 0.0052, 36, 6), c.trim);                 // zip
    lump.add(rbox(0.012, 0.026, 0.008, 0.0036, 2), c.trim, { p: [0, 0.600, front(0.6) + 0.006], r: [-0.2, 0, 0] });
    for (const s of [-1, 1]) lump.add(tube([[s * 0.058, 0.392, 0.107], [s * 0.076, 0.345, 0.106]], 0.0040, 8, 6), c.trim);                                                         // pockets
  } else {
    // one white dress: fitted above, box pleats below, a scalloped lace edge
    const pleats = (a, y) => { const k = (a / (PI * 2)) * 14, w = abs((k - Math.floor(k)) * 2 - 1); return 1 + 0.115 * smooth(0.425, 0.20, y) * (smooth(0.18, 0.46, w) - 0.5); };
    lump.add(cut([[0, 0.205], [0.170, 0.200], [0.186, 0.204], [0.184, 0.222], [0.160, 0.310], [0.126, 0.405], [0.112, 0.436], [0, 0.44]], { depth: 0.86, square: 2.15, fold: pleats, seg: 112, rows: 22, crease: 0.55 }), c.bottom);
    lump.add(cut([[0, 0.200], [0.150, 0.190], [0.178, 0.188], [0.181, 0.196], [0.170, 0.215], [0, 0.22]], { depth: 0.86, square: 2.15, fold: (a, y) => 1 + 0.030 * abs(sin(a * 14)), seg: 112, rows: 12, crease: 0.55 }), c.trim);
    const ribs = (a) => 1 + 0.012 * smooth(-0.4, 0.4, cos(a * 26));
    lump.add(cut([[0, 0.418], [0.113, 0.420], [0.118, 0.432], [0.117, 0.500], [0.104, 0.580], [0.078, 0.636], [0, 0.65]], { depth: 0.82, square: 2.4, fold: ribs, seg: 104, rows: 18, crease: 0.6 }), c.top);
    lump.add(cut([[0.100, 0.414], [0.120, 0.413], [0.1235, 0.424], [0.120, 0.436], [0.100, 0.436]], { depth: 0.84, square: 2.3, rows: 12 }), c.trim);                              // waistband
    lump.add(cut([[0.060, 0.640], [0.084, 0.648], [0.124, 0.622], [0.129, 0.612], [0.122, 0.608], [0.080, 0.622]], { depth: 0.84, square: 2.1, fold: (a, y) => 1 + 0.05 * smooth(0.64, 0.61, y) * abs(sin(a * 7)), seg: 112, rows: 18 }), c.trim);   // collar
  }
}
/* A dress has to make room for a lap: the front of the skirt folds forward over the legs, and the back flattens onto the seat. */
function lap(mesh) {
  const g = mesh.geometry, at = g.attributes.position, no = g.attributes.normal, move = new Float32Array(at.count * 3), turn = new Float32Array(at.count * 3), Y = 0.335, Z = 0.02;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i); if (y > 0.43) continue;
    const front = smooth(-0.09, 0.06, z), a = 1.22 * front * smooth(0.43, 0.32, y), dy = y - Y, dz = z - Z, cs = cos(a), sn = sin(a);
    const ny = max(Y + dy * cs + dz * sn * 0.62, 0.238), nz = Z - dy * sn + dz * cs * (1 - 0.1 * front);
    move.set([x * 0.06 * front, ny - y, nz - z], i * 3);
    const u = no.getY(i), w = no.getZ(i); turn.set([0, u * cs + w * sn - u, -u * sn + w * cs - w], i * 3);
  }
  g.morphAttributes.position = [new THREE.BufferAttribute(move, 3)]; g.morphAttributes.normal = [new THREE.BufferAttribute(turn, 3)]; g.morphTargetsRelative = true;
  mesh.updateMorphTargets();
}
/* Lets part of a mesh swing: one shape moved a whole unit sideways, one a whole unit forwards, as far as `weight` (x, y, z) says for each point. life-motion.js mixes in a few hundredths of them. */
function swings(mesh, parts, weight) {
  const g = mesh.geometry, at = g.attributes.position, M = g.morphAttributes, flat = (a) => new THREE.BufferAttribute(a, 3);
  for (const axis of [0, 2]) { const move = new Float32Array(at.count * 3); for (const [from, to] of parts) for (let i = from; i < to; i++) move[i * 3 + axis] = weight(at.getX(i), at.getY(i), at.getZ(i)); (M.position ||= []).push(flat(move)); if (M.normal) M.normal.push(flat(new Float32Array(at.count * 3))); }
  g.morphTargetsRelative = true; mesh.updateMorphTargets();
}
/* Slim straight arms with a big round hand. The arm hangs straight down from its joint, which holds it a little away from the body. */
function arm(parent, look, s) {
  const c = look.colors, A = BUILD.arm, L = A.length, joint = group(parent, [s * A.x, A.y, 0]), l = new Lump(), carries = s > 0 && look.accessories.includes('handbag');
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0, s * rad(carries ? 36 : 27)));
  const skin = hue(c.skin), warm = hue(c.warm);
  l.add(turned([[0, 0.02], [0.026, 0.01], [0.030, -0.03], [0.026, -L * 0.7], [0.0235, -L], [0, -L - 0.01]], 20, 18), c.skin);
  const hand = V(0, -L - 0.026, 0.002);
  l.add(pebble(0.046, 0.048, 0.045, 2.15, null, 26, 18), (x, y, z, out) => out.copy(skin).lerp(warm, 0.14), { p: hand.toArray() });
  if (look.clothing.top === 'jacket') {
    l.add(turned([[0, 0.034], [0.030, 0.028], [0.046, 0.004], [0.050, -0.04], [0.048, -0.12], [0.050, -L + 0.052], [0.044, -L + 0.040], [0, -L + 0.045]], 26, 30), c.top);
    l.add(cut([[0.030, -L + 0.018], [0.043, -L + 0.016], [0.046, -L + 0.024], [0.045, -L + 0.044], [0.036, -L + 0.050]], { depth: 1, square: 2, seg: 26, rows: 12 }), c.trim);                   // cuff
    l.add(tube([0.018, -0.02, -0.08, -0.14, -L + 0.056].map((y, i) => [s * [0.040, 0.0495, 0.0490, 0.0488, 0.0495][i], y, 0]), 0.0050, 24, 6), c.trim);                                     // one plain line, no brand stripes
  } else {
    l.add(cut([[0, 0.036], [0.034, 0.030], [0.052, 0.002], [0.057, -0.040], [0.051, -0.066], [0.046, -0.070], [0, -0.060]], { depth: 1, square: 2, fold: (a, y) => 1 + 0.045 * smooth(0.0, -0.06, y) * cos(a * 9), seg: 72, rows: 22 }), c.top);
    l.add(new THREE.TorusGeometry(0.0445, 0.0058, 8, 30), c.trim, { p: [0, -0.069, 0], r: [PI / 2, 0, 0] });
  }
  l.into(joint); joint.quaternion.copy(rest);
  let bag = null;
  if (carries) { bag = group(parent); const b = new Lump(); handbag(b, c); b.into(bag); }                     // hangs from the hand, always straight down
  return { s, joint, rest, hand, bag };
}

/* ── One whole figure ─────────────────────────────────────────────────────── */
/* What life-motion.js moves: `root` (place and direction), `legs` (hip joint and shoe), `body` (from the hips up), `chest`, `arms`, `head`, and `lap` for sitting down. */
function figure(parent, look) {
  const root = group(parent), size = look.scale * PAIR.size; root.scale.setScalar(size);
  const legs = [-1, 1].map((s) => leg(root, look, s));
  const body = group(root, [0, BUILD.hip, 0]), chest = group(body, [0, -BUILD.hip, 0]);
  const l = new Lump(); clothes(l, look); const outfit = l.into(chest);
  if (look.clothing.top === 'dress') { lap(outfit); swings(outfit, [[0, outfit.geometry.attributes.position.count]], (x, y) => smooth(0.41, 0.20, y)); }
  const arms = [-1, 1].map((s) => arm(chest, look, s));
  const head = group(body, [0, HEAD.y - BUILD.hip, 0]);
  const shadow = contact(root, 0.66 / look.scale, 0.54 / look.scale, { strength: 0.62 });
  const front = face(head, look);
  return { look, size, root, legs, body, chest, arms, head, shadow, outfit, hair: front.hair, face: front, hip: HIP, ankle: ANKLE, legX: LEG_X, headY: HEAD.y - BUILD.hip, thigh: look.clothing.top === 'dress' ? 0.050 : 0.068 };
}

export function buildCharacters(scene) {
  const pair = group(scene), me = figure(pair, LOOKS.me), love = figure(pair, LOOKS.partner);
  const heart = new THREE.Mesh(slab(polyShape(heartPts(0.17 * PAIR.size)), 0.06 * PAIR.size, { bevel: 0.028 * PAIR.size, seg: 4 }), satin(0xf27d9d, { glow: 0.45, bumpScale: 0 }));
  heart.visible = false; pair.add(heart);
  return { pair, me, love, heart };
}
