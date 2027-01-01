// The clay-modelling kit: materials and reusable geometry helpers shared by the
// cottage, the garden and the props. Everything is procedural.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { mulberry32 } from './util.js';

export const PAL = { navy: 0x202a49, dusty: 0x7184a5, cream: 0xf8eedf, blush: 0xf6c6b6, gold: 0xffdda3, lavender: 0xb5a3d9 };

/* The pastel clay palette used by the cottage and garden. */
export const CLAY = {
  vanilla: 0xfff2d8, sage: 0xb8d69b, pink: 0xf4b6c2, butter: 0xf5d58b, white: 0xfff9ef, peach: 0xf4c5a1, lavender: 0xc9b9e9,
  leaf: 0x9cc489, leafDeep: 0x7fae7c, gold: 0xe2b65c,
};

/* ── Materials ────────────────────────────────────────────────────────────── */
let bump;
export function clay(color, o = {}) {
  bump = bump || TX.noiseTexture();
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, bumpMap: bump, bumpScale: 0.35, ...o });
}
/* Polymer clay: satin rather than chalky, with a faint inner glow of its own
   colour so pastels stay pastel at night. Cached, so pieces that share a colour
   share a material and can be merged into one draw call. */
/* Filmic tone mapping greys pastels out, so pre-compensate to land on the intended
   swatch. Yellows are already near the edge of the gamut and need no help. */
export function swatch(color, k) {
  const c = new THREE.Color(color), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  const yellow = Math.min(c.r, c.g) - c.b, boost = k ?? (yellow > 0.3 && c.r >= c.g ? 1.12 : 1.32);
  return c.setRGB(...[c.r, c.g, c.b].map((v) => Math.max(0, l + (v - l) * boost)));
}
const satinCache = new Map();
let mottled;
export function satin(color, { glow = 0.1, rough = 0.92, bumpScale = 0.22, side = THREE.FrontSide } = {}) {
  const key = [color, glow, rough, bumpScale, side].join('|');
  if (!satinCache.has(key)) {
    bump = bump || TX.noiseTexture();
    mottled = mottled || TX.mottleTexture();
    const c = swatch(color);
    satinCache.set(key, new THREE.MeshStandardMaterial({
      color: c, roughness: rough, roughnessMap: mottled, metalness: 0, bumpMap: bump, bumpScale, side,
      emissive: c, emissiveIntensity: glow,
    }));
  }
  return satinCache.get(key);
}
export const brass = (o = {}) => new THREE.MeshStandardMaterial({ color: 0xc8a15c, roughness: 0.36, metalness: 0.92, ...o });
export const lit = (color, intensity = 1.6, o = {}) =>
  new THREE.MeshStandardMaterial({ color: 0x1a1410, emissive: color, emissiveIntensity: intensity, roughness: 0.6, ...o });

/* ── Placing things ───────────────────────────────────────────────────────── */
export function add(parent, geo, mat, { p = [0, 0, 0], r = [0, 0, 0], s = 1, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(p[0], p[1], p[2]);
  m.rotation.set(r[0], r[1], r[2]);
  if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]);
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}
export function hitBox(parent, w, h, d, p = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(p[0], p[1], p[2]);
  m.userData.keep = true;
  parent.add(m);
  return m;
}
export function group(parent, p = [0, 0, 0], ry = 0) {
  const g = new THREE.Group();
  g.position.set(p[0], p[1], p[2]); g.rotation.y = ry;
  parent.add(g);
  return g;
}

/* ── Basic rounded solids ─────────────────────────────────────────────────── */
/* The same few sizes are asked for again and again (every board and every key), and working one out is slow: each is made once and handed out as a copy. */
const boxes = new Map();
export const rbox = (w, h, d, rad = 0.03, seg = 3) => {
  const r = Math.max(0.002, Math.min(rad, Math.min(w, h, d) / 2 - 0.002)), key = [w, h, d, r, seg].join();
  if (!boxes.has(key)) boxes.set(key, new RoundedBoxGeometry(w, h, d, seg, r)); return new THREE.BufferGeometry().copy(boxes.get(key));
};
export const forgetBoxes = () => boxes.clear();
export const cyl = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const ball = (r, w = 18, h = 12) => new THREE.SphereGeometry(r, w, h);
/* Upright rounded rod of total height h, standing on y = 0. */
export const rod = (r, h, seg = 12) => { const g = new THREE.CapsuleGeometry(r, Math.max(0.001, h - r * 2), 4, seg); g.translate(0, h / 2, 0); return g; };
/* Smooth turned shape from [radius, height] control points. */
export function turned(pts, seg = 24, samples = 28) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  const line = curve.getPoints(samples).map((v) => new THREE.Vector2(Math.max(0, v.x), v.y));
  // profiles may be written top-down or bottom-up; wind them so the surface always faces outward
  // (closed along the axis, so concave profiles such as a mountainside are judged correctly too)
  const loop = [...line, new THREE.Vector2(0, line[line.length - 1].y), new THREE.Vector2(0, line[0].y)];
  let area = 0;
  for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; area += a.x * b.y - b.x * a.y; }
  return new THREE.LatheGeometry(area < 0 ? line.reverse() : line, seg);
}
export const tube = (pts, r = 0.02, seg = 24, rad = 8, closed = false) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rad, closed);

/* Area-weighted normals with a crease limit. Big flat faces keep their own
   normal while bevels roll smoothly between them, which is what makes a soft
   edge look moulded instead of faceted. */
export function soften(geo, crease = 0.95) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position, n = pos.count, faces = n / 3;
  const cross = new Float32Array(n), unit = new Float32Array(n), buckets = new Map(), keys = new Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let f = 0; f < faces; f++) {
    a.fromBufferAttribute(pos, f * 3); b.fromBufferAttribute(pos, f * 3 + 1); c.fromBufferAttribute(pos, f * 3 + 2);
    c.sub(b); a.sub(b); c.cross(a);
    cross[f * 3] = c.x; cross[f * 3 + 1] = c.y; cross[f * 3 + 2] = c.z;
    c.normalize();
    unit[f * 3] = c.x; unit[f * 3 + 1] = c.y; unit[f * 3 + 2] = c.z;
  }
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 5e3)},${Math.round(pos.getY(i) * 5e3)},${Math.round(pos.getZ(i) * 5e3)}`;
    keys[i] = k;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(Math.floor(i / 3));
  }
  const cos = Math.cos(crease), out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = Math.floor(i / 3) * 3;
    let x = 0, y = 0, z = 0;
    for (const h of buckets.get(keys[i])) {
      const o = h * 3;
      if (unit[f] * unit[o] + unit[f + 1] * unit[o + 1] + unit[f + 2] * unit[o + 2] >= cos) { x += cross[o]; y += cross[o + 1]; z += cross[o + 2]; }
    }
    const l = Math.hypot(x, y, z);
    if (l > 1e-12) { out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l; } else { out[i * 3] = unit[f]; out[i * 3 + 1] = unit[f + 1]; out[i * 3 + 2] = unit[f + 2]; }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

/* Extrude a 2D shape into a pillow-edged slab occupying z = 0 … depth. */
export function slab(shape, depth, { bevel = 0.03, seg = 3, curve = 14, crease = 0.95 } = {}) {
  const b = Math.min(bevel, depth / 2 - 0.001);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve,
  });
  g.translate(0, 0, b);
  return soften(g, crease);
}

/* ── 2D shapes ────────────────────────────────────────────────────────────── */
const trace = (s, pts) => { pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
export const polyShape = (pts) => trace(new THREE.Shape(), pts);
/* Outline of a rounded rectangle centred on (cx, cy). */
export function roundRectPts(w, h, r, cx = 0, cy = 0, n = 6) {
  const pts = [], x = w / 2 - r, y = h / 2 - r;
  [[x, y, 0], [-x, y, 1], [-x, -y, 2], [x, -y, 3]].forEach(([ox, oy, q]) => {
    for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; pts.push([cx + ox + Math.cos(a) * r, cy + oy + Math.sin(a) * r]); }
  });
  return pts;
}
/* Outline of an arched opening: flat bottom at y0, half-round top, total height h. */
export function archPts(w, h, cx = 0, y0 = 0, n = 18) {
  const r = w / 2, pts = [[cx - r, y0], [cx + r, y0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; pts.push([cx + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]); }
  return pts;
}
/* An open arch (no threshold bar) between an outer and an inner arched outline. */
export function horseshoePts(w, h, t, y0 = 0, n = 22) {
  const arc = (r) => { const o = [[r, y0]]; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; o.push([Math.cos(a) * r, h - w / 2 + Math.sin(a) * r]); } o.push([-r, y0]); return o; };
  return [...arc(w / 2 + t), ...arc(w / 2).reverse()];
}
export const circlePts = (r, cx = 0, cy = 0, n = 32) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]);
export function heartPts(size, cx = 0, cy = 0, n = 36) {
  const raw = Array.from({ length: n }, (_, i) => {
    const t = Math.PI * 1.5 - (i / n) * Math.PI * 2;            // start on a flank so both points are mid-list
    return [(16 * Math.sin(t) ** 3) / 32, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 32 + 0.07, Math.cos(t)];
  });
  // the true curve has a needle at the tip and a slit at the notch; blunt both so bevels stay soft
  const out = [];
  let tipped = false, notched = false;
  for (const [x, y, c] of raw) {
    if (c < 0 && Math.abs(x) < 0.09) { if (!tipped) { tipped = true; out.push([-0.05, -0.362], [0, -0.385], [0.05, -0.362]); } continue; }
    if (c > 0 && Math.abs(x) < 0.05) { if (!notched) { notched = true; out.push([0, 0.262]); } continue; }
    out.push([x, y]);
  }
  return out.map(([x, y]) => [cx + x * size, cy + y * size]);
}
/* Shape from an outline with outlines cut out of it. */
export function cutShape(outer, holes = []) {
  const s = polyShape(outer);
  for (const h of holes) s.holes.push(trace(new THREE.Path(), h));
  return s;
}

/* ── Decorative pieces ────────────────────────────────────────────────────── */
/* A scalloped roof tile: x across, -y pointing down the slope, z away from the roof. */
export function scallopTile(w = 0.42, l = 0.5, th = 0.085, seg = 3) {
  const r = w / 2, pts = [[-r, l / 2], [-r, -l / 2 + r]];
  for (let i = 1; i < 12; i++) { const a = Math.PI + (i / 12) * Math.PI; pts.push([Math.cos(a) * r, -l / 2 + r + Math.sin(a) * r]); }
  pts.push([r, -l / 2 + r], [r, l / 2]);
  return slab(polyShape(pts), th, { bevel: th * 0.46, seg });
}

/* A five-petal clay flower facing +y. Petals and centre are separate so they can take two colours. */
export function flowerGeo(r = 0.06, detail = 8) {
  const petals = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.SphereGeometry(r * 0.56, detail, Math.max(5, detail - 2)); p.scale(1, 0.5, 0.86);
    p.rotateZ(0.28); p.translate(r * 0.62, 0, 0); p.rotateY((i / 5) * Math.PI * 2);
    petals.push(p);
  }
  const heart = new THREE.SphereGeometry(r * 0.36, detail, Math.max(5, detail - 2)); heart.scale(1, 0.75, 1); heart.translate(0, r * 0.2, 0);
  return { petals: mergeGeometries(petals), heart };
}
let bloomGeo;
export function bloom(parent, color, p, { size = 1, tilt = [0, 0, 0] } = {}) {
  bloomGeo = bloomGeo || flowerGeo(0.06);
  add(parent, bloomGeo.petals, satin(color, { glow: 0.14, bumpScale: 0 }), { p, r: tilt, s: size, receive: false });
  add(parent, bloomGeo.heart, satin(CLAY.butter, { glow: 0.2, bumpScale: 0 }), { p, r: tilt, s: size, cast: false, receive: false });
}

/* Lumpy but smooth-shaded clay ball, for foliage. */
export function puff(radius, seed = 1, detail = 4, lump = 0.07) {
  let geo = new THREE.IcosahedronGeometry(radius, detail);
  geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
  geo = mergeVertices(geo, radius * 1e-3);
  const r = mulberry32(seed), a = r() * 6, b = r() * 6, c = r() * 6, p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const x = v.x / radius, y = v.y / radius, z = v.z / radius;
    v.multiplyScalar(1 + lump * Math.sin(x * 3.6 + a) * Math.cos(y * 3.1 + b) + lump * 0.7 * Math.sin(z * 4.1 + c));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Soft dark patch where an object meets the ground. */
let contactTex;
export function contact(parent, w, d, { p = [0, 0, 0], ry = 0, strength = 0.5 } = {}) {
  contactTex = contactTex || TX.contactTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: contactTex, color: 0x1a2140, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(p[0], p[1] + 0.012, p[2]);
  m.renderOrder = 1; m.userData.keep = true;
  parent.add(m);
  return m;
}

/* ── Merging ──────────────────────────────────────────────────────────────────
   Bakes every static mesh under `root` into one mesh per material. Anything
   flagged userData.keep (and everything beneath it) is left as it is.        */
export function mergeStatic(root) { const steps = merging(root); while (!steps.next().done); return root; }
/* The same, a few meshes at a time. */
export function* merging(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), used = [];
  function* walk(o) {
    if (o !== root && o.userData.keep) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const key = o.material.uuid + o.castShadow + o.receiveShadow;
      if (!bins.has(key)) bins.set(key, { mat: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
      const src = o.geometry, g = src.index ? src.toNonIndexed() : src.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.morphAttributes = {}; g.clearGroups();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      bins.get(key).geos.push(g); used.push(o); yield;
    }
    for (const c of [...o.children]) yield* walk(c);
  }
  yield* walk(root);
  for (const o of used) o.parent && o.parent.remove(o);
  for (const o of used) for (const c of [...o.children]) if (!used.includes(c)) root.attach(c);
  for (const { mat, cast, receive, geos } of bins.values()) {
    const m = new THREE.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], mat);
    m.castShadow = cast; m.receiveShadow = receive;
    root.add(m); yield;
  }
  return root;
}
