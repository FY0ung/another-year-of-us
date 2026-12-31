// The scrapbook's pop-up scenes. One small renderer is shared: whichever spread is
// open borrows the canvas, so adding more pop-ups doesn't add more WebGL contexts.
import * as THREE from 'three';
import { motion, clamp } from './util.js';
import { glowTexture } from './textures.js';
import { rbox, rod, ball, turned, puff, slab, polyShape, heartPts, scallopTile, mergeStatic } from './kit.js';

const col = { cream: 0xfff2d8, white: 0xfff9ef, sage: 0xb5d596, leaf: 0x8fbf7f, deep: 0x76a874, pink: 0xf2a9b8, lav: 0xc0adE8, butter: 0xf5d07c, peach: 0xf2bb92, dusty: 0x8598bd, wood: 0xcf9a6b, ink: 0x4a4468 };
const mats = new Map();
const M = (c, o = {}) => { const k = c + JSON.stringify(o); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o })); return mats.get(k); };
const glow = (c, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: true });
function put(parent, geo, mat, p = [0, 0, 0], { r = [0, 0, 0], s = 1, cast = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r); if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(...s);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
const sub = (parent) => { const g = new THREE.Group(); parent.add(g); return g; };
const moving = (parent) => { const g = sub(parent); g.userData.keep = true; return g; };
const hill = (r, h) => turned([[0, h], [r * 0.3, h * 0.94], [r * 0.62, h * 0.58], [r * 0.9, h * 0.16], [r, 0]], 26, 20);
const tree = (g, x, y, z, s, c = col.deep) => { put(g, rod(0.022 * s, 0.14 * s, 6), M(col.wood), [x, y, z]); put(g, turned([[0, 0.34], [0.05, 0.26], [0.12, 0.05], [0.1, 0], [0, 0]], 12, 10), M(c), [x, y + 0.08 * s, z], { s }); };
const base = (g, top = 0xc9ddb0, edge = 0xf5e9d3) => { put(g, turned([[0, 0.075], [1.72, 0.075], [1.8, 0.05], [1.8, 0], [0, 0]], 48), M(edge)); put(g, turned([[0, 0.105], [1.58, 0.105], [1.64, 0.085], [1.64, 0.06], [0, 0.06]], 48), M(top)); };

/* ── Shared pieces for the scenes ─────────────────────────────────────────── */
/* Soft little buildings with lit windows: [x, z, width, height] */
function block(g, list, tones, lit = 0.62) {
  const win = [glow(0xffd58c, 1.15), glow(0xffe7bd, 1.1), glow(0xffc1b0, 1.05)];
  list.forEach(([x, z, w, h], i) => {
    const d = w * 0.86;
    put(g, rbox(w, h, d, 0.045, 3), M(tones[i % tones.length]), [x, 0.09 + h / 2, z]);
    put(g, rbox(w * 0.5, 0.07, d * 0.5, 0.025), M(tones[(i + 1) % tones.length]), [x, 0.11 + h, z]);
    const nx = Math.max(2, Math.round(w / 0.12)), ny = Math.max(2, Math.floor((h - 0.1) / 0.14)), sx = (w * 0.8) / nx;
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const r = Math.abs(Math.sin((i * 37 + a * 12.9 + b * 78.2) * 43.7)) % 1; if (r < lit) put(g, rbox(sx * 0.58, 0.068, 0.016, 0.007, 2), win[Math.floor(r * 97) % 3], [x - w * 0.4 + sx * (a + 0.5), 0.2 + b * 0.14, z + d / 2 + 0.002], { cast: false }); }
  });
}
function lamp(g, x, z) { put(g, rod(0.014, 0.42, 7), M(col.ink), [x, 0.09, z]); put(g, ball(0.045, 12, 9), glow(0xffdf9c, 1.35), [x, 0.54, z], { cast: false }); }
function plate(g, x, z, s) {
  put(g, turned([[0, 0.05], [0.34, 0.05], [0.46, 0.09], [0.48, 0.075], [0.36, 0.01], [0, 0]], 36), M(col.white), [x, 0.1, z], { s }); put(g, new THREE.TorusGeometry(0.455, 0.012, 7, 44), M(0xf0a3b2), [x, 0.1 + 0.085 * s, z], { r: [Math.PI / 2, 0, 0], s });
  for (const [o, c] of [[-0.15, 0xf0917a], [0.15, 0xf5b49a]]) { put(g, rbox(0.2, 0.11, 0.36, 0.05, 4), M(0xfffaf0), [x + o * s, 0.2, z], { s }); put(g, rbox(0.235, 0.06, 0.42, 0.028, 4), M(c), [x + o * s, 0.268, z], { s }); for (const k of [-0.1, 0.02, 0.13]) put(g, rbox(0.21, 0.008, 0.02, 0.003, 2), M(0xfde0d4), [x + o * s, 0.299, z + k * s], { r: [0, 0.35, 0], cast: false }); }
}
function clouds(root, list) {
  const all = list.map(([x, y, z, s]) => { const m = moving(root), b = sub(m); for (const [dx, dy, k] of [[-0.22, -0.02, 0.72], [0, 0.03, 1], [0.24, -0.01, 0.78]]) put(b, ball(0.16 * k, 16, 12), M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.28 }), [dx, dy, 0], { s: [1.15, 0.8, 0.85], cast: false }); mergeStatic(b); m.scale.setScalar(s); m.position.set(x, y, z); return [m, x]; });
  return (t) => all.forEach(([m, x], i) => { m.position.x = x + Math.sin(t * 0.25 + i * 1.8) * 0.09; });
}
/* A little plane, nose along +x, that can follow a curve */
function airplane(root, size = 1) {
  const craft = moving(root), b = sub(craft), dir = new THREE.Vector3();
  put(b, turned([[0, -0.3], [0.03, -0.28], [0.075, -0.12], [0.085, 0.1], [0.06, 0.24], [0, 0.29]], 18, 18), M(col.white), [0, 0, 0], { r: [0, 0, -Math.PI / 2] });
  put(b, rbox(0.15, 0.022, 0.66, 0.01), M(col.lav), [0.02, -0.01, 0]); put(b, rbox(0.08, 0.018, 0.26, 0.008), M(col.lav), [-0.24, 0.03, 0]); put(b, rbox(0.1, 0.15, 0.02, 0.009), M(col.pink), [-0.25, 0.09, 0], { r: [0, 0, 0.35] });
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(b, ball(0.013, 8, 6), M(col.dusty), [0.12 - i * 0.07, 0.025, s * 0.079], { cast: false });
  mergeStatic(b);
  craft.rotation.order = 'YZX';
  return { follow(path, k) { const e = clamp(k, 0.04, 0.96); craft.position.copy(path.getPoint(e)); path.getTangent(e, dir); craft.rotation.set(0, -Math.atan2(dir.z, dir.x), Math.asin(clamp(dir.y, -1, 1))); craft.scale.setScalar(Math.max(0.001, size * Math.min(1, Math.sin(k * Math.PI) * 5))); } };
}
/* A tiny cousin of the cottage outside, with its lights on */
function home(root, { roof, door, trim, side }) {
  const g = sub(root), warm = glow(0xffd894, 1.25), wall = M(col.cream, { emissive: 0xffe2b8, emissiveIntensity: 0.2 }), white = M(col.white), t = M(trim), W = 1.1, D = 0.82;
  put(g, turned([[0, 0.24], [0.7, 0.22], [1.25, 0.13], [1.55, 0.02], [1.58, 0]], 48), M(0xa9cb95)); const Y = 0.22;
  put(g, rbox(W + 0.14, 0.09, D + 0.14, 0.04, 3), M(0xe6dcee), [0, Y + 0.03, -0.1]); put(g, rbox(W, 0.62, D, 0.05, 3), wall, [0, Y + 0.36, -0.1]);
  const gable = slab(polyShape([[-D / 2 + 0.02, 0], [D / 2 - 0.02, 0], [0, 0.52]]), W - 0.02, { bevel: 0.02 }); gable.rotateY(-Math.PI / 2); put(g, gable, wall, [W / 2 - 0.01, Y + 0.64, -0.1]);
  const tilt = Math.atan2(0.54, 0.47), L = 0.8, tile = scallopTile(0.176, 0.24, 0.045, 2);
  for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(0, Y + 1.25, -0.1); p.rotation.set(tilt - Math.PI / 2, s > 0 ? 0 : Math.PI, 0, 'YXZ'); g.add(p); put(p, rbox(W + 0.26, L, 0.07, 0.03, 3), M(roof), [0, -L / 2, 0]); for (let r = 0; r < 5; r++) for (let c = 0; c < 7 + (r % 2 ? 1 : 0); c++) { const x = -(W + 0.2) / 2 + 0.093 + (c - (r % 2 ? 0.5 : 0)) * 0.186; if (Math.abs(x) > (W + 0.24) / 2) continue; put(p, tile, M(new THREE.Color(roof).multiplyScalar(0.96 + ((r * 7 + c * 3) % 5) * 0.022).getHex()), [x, -L + 0.08 + r * 0.155, 0.045], { r: [-0.14, 0, 0] }); } }
  const cap = new THREE.CapsuleGeometry(0.055, W + 0.18, 5, 12); cap.rotateZ(Math.PI / 2); put(g, cap, t, [0, Y + 1.27, -0.1]);
  put(g, rbox(0.15, 0.36, 0.15, 0.04, 3), wall, [0.3, Y + 1.2, -0.34]); put(g, rbox(0.2, 0.06, 0.2, 0.025), M(door), [0.3, Y + 1.39, -0.34]);
  const arch = (w, h) => [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * (w / 2), h - w / 2 + Math.sin((i / 12) * Math.PI) * (w / 2)])], fz = D / 2 - 0.1;
  put(g, slab(polyShape(arch(0.34, 0.5)), 0.05, { bevel: 0.02 }), white, [0.22, Y + 0.06, fz - 0.015]); put(g, slab(polyShape(arch(0.25, 0.44)), 0.05, { bevel: 0.015 }), M(door), [0.22, Y + 0.06, fz + 0.005]); put(g, slab(polyShape(heartPts(0.09)), 0.02, { bevel: 0.008 }), white, [0.22, Y + 0.34, fz + 0.05]); put(g, ball(0.017, 10, 8), t, [0.15, Y + 0.24, fz + 0.062]);
  put(g, slab(polyShape(arch(0.36, 0.38)), 0.05, { bevel: 0.02 }), white, [-0.24, Y + 0.18, fz - 0.015]); put(g, slab(polyShape(arch(0.27, 0.3)), 0.03, { bevel: 0.01 }), warm, [-0.24, Y + 0.22, fz + 0.015], { cast: false }); put(g, rbox(0.022, 0.29, 0.02, 0.008), white, [-0.24, Y + 0.365, fz + 0.045]); put(g, rbox(0.26, 0.022, 0.02, 0.008), white, [-0.24, Y + 0.36, fz + 0.045]);
  put(g, rbox(0.36, 0.06, 0.09, 0.025), t, [-0.24, Y + 0.15, fz + 0.04]); for (let i = 0; i < 4; i++) put(g, ball(0.034, 10, 8), M([col.pink, col.white, col.lav, col.pink][i]), [-0.37 + i * 0.087, Y + 0.2, fz + 0.05]);
  [[0.24, 0.62], [0.32, 0.84], [0.22, 1.06]].forEach(([x, z], i) => put(g, turned([[0, 0.02], [0.11, 0.018], [0.13, 0]], 18), M(0xefe2dc), [x, Y - 0.005 - i * 0.03, z], { s: [1, 1, 0.75] }));
  if (side === 'palm') { put(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.03, 0.4, 0), new THREE.Vector3(-0.12, 0.82, 0)), 12, 0.034, 8), M(col.wood), [-0.95, Y - 0.05, 0.05]); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; put(g, ball(0.24, 12, 8), M(i % 2 ? col.leaf : col.deep), [-1.07 + Math.cos(a) * 0.19, Y + 0.76, 0.05 + Math.sin(a) * 0.19], { s: [1, 0.2, 0.36], r: [0, -a, -0.36] }); } } else { put(g, turned([[0.075, 0], [0.05, 0.2], [0.045, 0.62]], 12), M(0xe6d6cb), [-0.98, Y - 0.04, 0.02]); [[0, 0.8, 0, 0.27], [0.2, 0.68, 0.05, 0.17], [-0.2, 0.7, 0.02, 0.19], [0.03, 1.0, -0.03, 0.17]].forEach(([x, y, z, r], i) => put(g, puff(r, 130 + i, 3, 0.05), M(i % 2 ? 0xa7c9a4 : 0x93bd9a), [-0.98 + x, Y + y - 0.04, 0.02 + z], { s: [1.1, 0.8, 1] })); }
  [[0.92, 0.35, 0.17], [1.08, 0.08, 0.13], [-0.72, 0.62, 0.12]].forEach(([x, z, r], i) => { put(g, puff(r, 140 + i, 2, 0.05), M(col.leaf), [x, Y + r * 0.35, z]); for (let k = 0; k < 4; k++) { const a = k * 1.7 + i; put(g, ball(0.024, 8, 6), M(i % 2 ? col.white : col.pink), [x + Math.cos(a) * r * 0.75, Y + r * 0.35 + r * 0.72, z + Math.sin(a) * r * 0.75]); } });
  mergeStatic(g);
  const puffs = [0, 1, 2].map(() => put(moving(root), ball(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), [0.3, 1.7, -0.34], { cast: false }));
  return (time, calm) => puffs.forEach((s, i) => { const k = calm ? (i + 1) / 4 : (time * 0.2 + i / 3) % 1; s.position.set(0.3 + Math.sin(k * 4 + i) * 0.05 + k * 0.1, Y + 1.46 + k * 0.5, -0.34); s.scale.setScalar(0.5 + k * 1.2); s.material.opacity = Math.sin(k * Math.PI) * 0.42; });
}

const SCENES = {
  /* A cable car strung high over green mountains */
  'cable-car'(root) {
    const g = sub(root); base(g);
    [[-0.95, -0.35, 0.62, 1.05, col.leaf], [-0.35, -0.7, 0.72, 1.3, col.deep], [0.45, -0.62, 0.78, 1.12, col.leaf], [1.05, -0.2, 0.52, 0.8, col.sage], [-0.5, 0.35, 0.56, 0.52, col.sage], [0.55, 0.42, 0.6, 0.44, col.sage], [-1.2, 0.3, 0.32, 0.4, col.leaf]].forEach(([x, z, r, h, c]) => put(g, hill(r, h), M(c), [x, 0.09, z]));
    [[-0.75, 0.95, 1], [-0.45, 1.12, 0.8], [0.1, 1.02, 1.1], [0.95, 0.95, 0.9], [1.2, 0.62, 0.8], [-1.2, 0.78, 0.8], [0.35, 1.2, 0.7]].forEach(([x, z, s]) => tree(g, x, 0.09, z, s * 1.1));
    for (const [x, y, z, s] of [[-1.05, 0.72, -0.2, 0.21], [1.12, 0.86, -0.3, 0.2]]) for (const [dx, dy, k] of [[-0.95, -0.15, 0.68], [-0.1, 0.12, 1], [0.85, -0.1, 0.78]]) put(g, ball(s * k, 16, 12), M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.3 }), [x + dx * s, y + dy * s, z], { s: [1.1, 0.88, 0.9], cast: false });
    const A = new THREE.Vector3(-1.32, 1.42, 0.42), B = new THREE.Vector3(1.3, 1.72, 0.3), mid = new THREE.Vector3(0, 1.4, 0.36);
    for (const [v, foot] of [[A, 0.09], [B, 0.09]]) { put(g, rod(0.045, v.y - foot + 0.06, 12), M(col.white), [v.x, foot, v.z]); put(g, rbox(0.1, 0.07, 0.34, 0.03), M(col.butter), [v.x, v.y + 0.02, v.z]); }
    const lines = [-0.11, 0.11].map((dz) => new THREE.QuadraticBezierCurve3(A.clone().add({ x: 0, y: 0, z: dz }), mid.clone().add({ x: 0, y: 0, z: dz }), B.clone().add({ x: 0, y: 0, z: dz })));
    lines.forEach((c) => put(g, new THREE.TubeGeometry(c, 30, 0.009, 6), M(col.ink), [0, 0, 0], { cast: false }));
    mergeStatic(g);
    const cabin = (c) => { const k = moving(root), b = sub(k); put(b, rod(0.012, 0.16, 6), M(col.ink), [0, -0.16, 0]); put(b, rbox(0.3, 0.24, 0.22, 0.08, 4), M(c), [0, -0.27, 0]); put(b, rbox(0.31, 0.1, 0.18, 0.035, 3), glow(0xffe7b0, 1.05), [0, -0.25, 0], { cast: false }); put(b, rbox(0.045, 0.24, 0.226, 0.015), M(c), [0, -0.27, 0]); put(b, rbox(0.32, 0.05, 0.24, 0.024), M(col.white), [0, -0.15, 0]); mergeStatic(b); b.traverse((o) => { o.castShadow = false; }); return k; };
    const cars = [[cabin(col.pink), 0], [cabin(col.lav), 1]];
    return (t) => cars.forEach(([k, i]) => { const u = 0.5 + 0.4 * Math.sin(t * 0.32 + i * Math.PI + 0.5); k.position.copy(lines[i].getPoint(u)); k.rotation.z = Math.sin(t * 1.3 + i) * 0.035; });
  },

  /* An original fairytale castle at midnight, with its own small fireworks */
  castle(root) {
    const g = sub(root); base(g, 0xb9b0dc, 0x8f86c0);
    const wall = M(col.cream, { emissive: 0xffe2b8, emissiveIntensity: 0.16 }), white = M(col.white, { emissive: 0xffe9cc, emissiveIntensity: 0.14 }), win = glow(0xffd58c, 1.35);
    const cone = (r, h) => turned([[0, h], [r * 0.12, h * 0.82], [r * 0.6, h * 0.24], [r * 1.08, 0.02], [r, -0.03], [0, -0.03]], 24, 20);
    const tower = (x, z, r, h, roof, rh) => { put(g, turned([[0, h], [r, h], [r, h - 0.03], [r * 0.93, h - 0.1], [r * 0.93, 0.06], [r * 1.06, 0], [0, 0]], 24, 30), white, [x, 0.09, z]); put(g, cone(r * 1.22, rh), M(roof), [x, 0.09 + h, z]); put(g, ball(0.028, 10, 8), M(col.butter), [x, 0.1 + h + rh, z]); for (const y of [h * 0.55, h * 0.8]) put(g, rbox(0.05, 0.1, 0.03, 0.014), win, [x, 0.09 + y, z + r * 0.93], { cast: false }); };
    put(g, rbox(1.2, 0.62, 0.62, 0.05, 3), wall, [0, 0.4, 0]);
    for (let i = 0; i < 7; i++) put(g, rbox(0.1, 0.1, 0.1, 0.025), white, [-0.54 + i * 0.18, 0.74, 0.28]);
    put(g, rbox(0.56, 0.72, 0.46, 0.05, 3), white, [0, 1.05, -0.04]); put(g, cone(0.46, 0.72), M(col.pink), [0, 1.43, -0.04]); put(g, ball(0.04, 12, 10), M(col.butter), [0, 2.17, -0.04]);
    tower(-0.72, 0.2, 0.19, 0.92, col.lav, 0.5); tower(0.72, 0.2, 0.19, 0.92, col.lav, 0.5); tower(-0.44, -0.3, 0.16, 1.36, col.dusty, 0.46); tower(0.46, -0.3, 0.16, 1.24, col.dusty, 0.46);
    put(g, slab(polyShape([[-0.15, 0], [0.15, 0], ...Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * Math.PI) * 0.15, 0.22 + Math.sin((i / 12) * Math.PI) * 0.15])]), 0.04, { bevel: 0.015 }), M(0x8a78bd), [0, 0.1, 0.3]);
    // a clock with both hands on twelve
    put(g, new THREE.CylinderGeometry(0.165, 0.165, 0.05, 32), M(col.butter), [0, 1.14, 0.19], { r: [Math.PI / 2, 0, 0] }); put(g, new THREE.CylinderGeometry(0.135, 0.135, 0.056, 32), glow(0xfff3d6, 1), [0, 1.14, 0.19], { r: [Math.PI / 2, 0, 0], cast: false });
    put(g, rbox(0.018, 0.115, 0.012, 0.005), M(col.ink), [0, 1.19, 0.225]); put(g, rbox(0.026, 0.075, 0.012, 0.005), M(col.ink), [0, 1.17, 0.228]);
    put(g, slab(polyShape(heartPts(0.13)), 0.03, { bevel: 0.012 }), M(col.pink), [0, 0.62, 0.31]);
    [[-1.15, 0.6, 1], [1.15, 0.62, 1], [-1.3, 0.1, 0.9], [1.3, 0.05, 0.9], [-0.45, 0.85, 0.8], [0.45, 0.86, 0.8]].forEach(([x, z, s]) => put(g, puff(0.15 * s, Math.round(x * 9) + 30, 2, 0.05), M(0x86b59a), [x, 0.2, z]));
    mergeStatic(g);
    const stars = [[-1.35, 1.55], [-1.0, 2.05], [1.05, 2.1], [1.42, 1.5], [0.62, 2.35], [-0.55, 2.4]].map(([x, y], i) => put(moving(root), new THREE.OctahedronGeometry(0.05), glow(0xffe2a0, 1.4), [x, y, -0.35], { cast: false, s: 0.7 + (i % 3) * 0.25 }));
    // fireworks: three shells taking turns
    const N = 40, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3 * 3), colr = new Float32Array(N * 3 * 4), dirs = Array.from({ length: N * 3 }, (_, i) => { const k = (i % N) + 0.5, ph = Math.acos(1 - (2 * k) / N), th = Math.PI * (1 + Math.sqrt(5)) * k; return [Math.cos(th) * Math.sin(ph), Math.sin(th) * Math.sin(ph), Math.cos(ph) * 0.6]; });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(colr, 4));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.46, map: glowTexture(64, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.62)'), vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })); pts.frustumCulled = false; pts.userData.keep = true; root.add(pts);
    const shells = [[-1.05, 2.1, new THREE.Color(0xffc05c)], [1.08, 2.15, new THREE.Color(0xff86a6)], [0.62, 2.62, new THREE.Color(0xb79bff)]];
    return (t, calm) => {
      stars.forEach((s, i) => { s.rotation.y = t * 0.8 + i; });
      shells.forEach(([x, y, c], j) => { const k = calm ? 0.42 : (t * 0.34 + j / 3) % 1, r = 0.62 * (1 - (1 - k) ** 3), f = 1 - Math.max(0, (k - 0.45) / 0.55) ** 1.6; for (let i = 0; i < N; i++) { const o = (j * N + i) * 3, d = dirs[i]; pos[o] = x + d[0] * r; pos[o + 1] = y + d[1] * r - k * k * 0.22; pos[o + 2] = -0.5 + d[2] * r; const q = (j * N + i) * 4; colr[q] = c.r; colr[q + 1] = c.g; colr[q + 2] = c.b; colr[q + 3] = f; } });
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
    };
  },

  /* Phetchabun: layered blue-green ridges with mist lying between them */
  mountains(root) {
    const g = sub(root); base(g, 0xbfd8a4);
    [[-0.7, -0.75, 0.75, 1.15, 0x8ea6c4], [0.1, -0.9, 0.85, 1.45, 0x7f98bb], [0.9, -0.7, 0.7, 1.05, 0x8ea6c4], [-1.0, -0.1, 0.55, 0.66, 0x86b48e], [-0.2, -0.2, 0.7, 0.78, 0x79a986], [0.75, -0.05, 0.66, 0.62, 0x86b48e], [-0.6, 0.55, 0.5, 0.3, 0xa7cd90], [0.35, 0.62, 0.62, 0.28, 0x9cc488]].forEach(([x, z, r, h, c]) => put(g, hill(r, h), M(c), [x, 0.09, z]));
    [[-1.2, 0.62, 1], [-0.95, 0.95, 0.9], [-0.15, 1.15, 1], [0.95, 0.85, 1], [1.22, 0.5, 0.9], [0.65, 1.12, 0.75], [-0.55, 1.2, 0.7]].forEach(([x, z, s]) => tree(g, x, 0.09, z, s * 1.15, s > 0.9 ? col.deep : col.leaf));
    put(g, rbox(0.26, 0.17, 0.2, 0.04, 3), M(col.cream), [0.2, 0.42, 0.66]); put(g, turned([[0, 0.17], [0.06, 0.13], [0.21, 0], [0, -0.01]], 4, 10), M(col.pink), [0.2, 0.5, 0.66], { r: [0, Math.PI / 4, 0] }); put(g, rbox(0.05, 0.06, 0.02, 0.01), glow(0xffd58c, 1.3), [0.2, 0.42, 0.765], { cast: false });
    mergeStatic(g);
    const mist = [[-0.75, 0.62, -0.42, 1], [0.5, 0.7, -0.45, 1.2], [0.05, 0.36, 0.22, 0.9], [1.0, 0.36, 0.25, 0.7]].map(([x, y, z, s]) => { const m = moving(root), b = sub(m); for (const [dx, k] of [[-0.26, 0.7], [0, 1], [0.28, 0.75], [0.5, 0.45]]) put(b, ball(0.17 * k, 14, 10), M(0xffffff, { roughness: 1, transparent: true, opacity: 0.88 }), [dx, 0, 0], { s: [1.5, 0.5, 0.8], cast: false }); mergeStatic(b); m.scale.setScalar(s); m.position.set(x, y, z); return [m, x]; });
    return (t) => mist.forEach(([m, x], i) => { m.position.x = x + Math.sin(t * 0.25 + i * 1.8) * 0.09; });
  },

  /* A little plane crossing from one island to the other */
  'flight-path'(root) {
    const g = sub(root); base(g, 0xbcd3ea, 0xf5e9d3);
    const land = (x, z, c) => { put(g, turned([[0, 0.2], [0.42, 0.19], [0.58, 0.13], [0.6, 0], [0, 0]], 30), M(c), [x, 0.08, z], { s: [1, 1, 0.86] }); };
    land(-0.92, 0.3, col.sage); land(0.92, -0.05, 0xf3cdd3);
    // departure side: hills, a palm and packed bags
    put(g, hill(0.26, 0.4), M(col.leaf), [-1.1, 0.26, 0.05]); put(g, hill(0.2, 0.28), M(col.deep), [-0.78, 0.26, 0.0]);
    put(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 0.2, 0), new THREE.Vector3(0.09, 0.38, 0)), 10, 0.022, 7), M(col.wood), [-1.18, 0.26, 0.42]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; put(g, ball(0.13, 10, 7), M(col.leaf), [-1.09 + Math.cos(a) * 0.1, 0.63, 0.42 + Math.sin(a) * 0.1], { s: [1, 0.24, 0.4], r: [0, -a, -0.35] }); }
    put(g, rbox(0.17, 0.15, 0.09, 0.035), M(col.pink), [-0.78, 0.35, 0.5]); put(g, rbox(0.13, 0.19, 0.09, 0.035), M(col.lav), [-0.62, 0.37, 0.44]);
    // arrival side: a blossom tree, a small gate and a paper lantern
    put(g, rod(0.035, 0.32, 9), M(col.wood), [1.16, 0.26, -0.2]); [[1.16, 0.66, -0.2, 0.2], [1.3, 0.57, -0.14, 0.13], [1.02, 0.57, -0.16, 0.14], [1.2, 0.78, -0.24, 0.12]].forEach(([x, y, z, r], i) => put(g, puff(r, 60 + i, 3, 0.05), M(0xf6b9c6), [x, y, z]));
    const red = M(0xe28a80); for (const s of [-1, 1]) put(g, rod(0.026, 0.4, 10), red, [0.78 + s * 0.15, 0.26, 0.2]); put(g, rbox(0.46, 0.05, 0.07, 0.022), red, [0.78, 0.67, 0.2]); put(g, rbox(0.34, 0.035, 0.045, 0.015), red, [0.78, 0.57, 0.2]);
    put(g, rod(0.014, 0.3, 7), M(col.ink), [1.2, 0.24, 0.24]); put(g, ball(0.075, 14, 10), glow(0xffd9a0, 1.05), [1.2, 0.6, 0.24], { s: [1, 1.15, 1], cast: false });
    const path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.86, 0.6, 0.25), new THREE.Vector3(0, 1.85, 0.35), new THREE.Vector3(0.95, 0.85, 0.02));
    for (let i = 1; i < 22; i++) put(g, ball(0.018, 8, 6), M(col.butter, { emissive: 0xf5d07c, emissiveIntensity: 0.4 }), path.getPoint(i / 22).toArray(), { cast: false });
    mergeStatic(g);
    const craft = moving(root), b = sub(craft);                   // nose along +x
    put(b, turned([[0, -0.3], [0.03, -0.28], [0.075, -0.12], [0.085, 0.1], [0.06, 0.24], [0, 0.29]], 18, 18), M(col.white), [0, 0, 0], { r: [0, 0, -Math.PI / 2] });
    put(b, rbox(0.15, 0.022, 0.66, 0.01), M(col.lav), [0.02, -0.01, 0]); put(b, rbox(0.08, 0.018, 0.26, 0.008), M(col.lav), [-0.24, 0.03, 0]); put(b, rbox(0.1, 0.15, 0.02, 0.009), M(col.pink), [-0.25, 0.09, 0], { r: [0, 0, 0.35] });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) put(b, ball(0.013, 8, 6), M(col.dusty), [0.12 - i * 0.07, 0.025, s * 0.079], { cast: false });
    mergeStatic(b);
    const dir = new THREE.Vector3();
    return (t, calm) => { const k = calm ? 0.52 : (t * 0.085 + 0.3) % 1, e = clamp(k, 0.04, 0.96), s = Math.min(1, Math.sin(k * Math.PI) * 5); craft.position.copy(path.getPoint(e)); path.getTangent(e, dir); craft.rotation.set(0, -Math.atan2(dir.z, dir.x), Math.asin(clamp(dir.y, -1, 1))); craft.rotation.order = 'YZX'; craft.scale.setScalar(Math.max(0.001, s)); };
  },

  /* Tokyo, the day we landed: a stylised tower, warm windows, a sushi plate and a plane coming in */
  skytree(root) {
    const g = sub(root); base(g, 0xd9d3e6, 0xf5e9d3);
    const steel = M(0xeaf0fb, { emissive: 0xbcd0ff, emissiveIntensity: 0.12 }), blue = M(0x9db4e0), warm = glow(0xffd58c, 1.3);
    // the tower: three splayed feet easing into one slim column, wrapped in a soft lattice
    const R = (y) => 0.075 + 0.23 * (1 - y) ** 2.6, Y = (y) => 0.1 + y * 1.95;
    put(g, turned([[0, Y(1)], ...Array.from({ length: 12 }, (_, i) => { const k = 1 - i / 11; return [R(k) * 0.72, Y(k)]; }), [0, 0.1]], 24, 40), steel, [-0.1, 0, -0.35]);
    for (let s = 0; s < 6; s++) for (const dir of [1, -1]) put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const k = i / 15, a = (s / 6) * Math.PI * 2 + dir * k * 2.3; return new THREE.Vector3(Math.cos(a) * R(k), Y(k), Math.sin(a) * R(k)); })), 30, 0.011, 5), blue, [-0.1, 0, -0.35], { cast: false });
    for (const [k, r, h] of [[0.7, 0.2, 0.12], [0.88, 0.155, 0.1]]) { put(g, turned([[0, h], [r * 0.8, h], [r, h * 0.7], [r * 0.92, h * 0.25], [r * 0.55, 0], [0, 0]], 28), M(col.white), [-0.1, Y(k), -0.35]); put(g, new THREE.CylinderGeometry(r * 1.005, r * 0.985, h * 0.3, 28, 1, true), warm, [-0.1, Y(k) + h * 0.5, -0.35], { cast: false }); }
    put(g, rod(0.02, 0.42, 8), steel, [-0.1, Y(1) - 0.03, -0.35]); put(g, ball(0.028, 10, 8), glow(0xffb3bf, 1.3), [-0.1, Y(1) + 0.4, -0.35], { cast: false });
    block(g, [[-1.12, -0.25, 0.34, 0.62], [-0.78, -0.72, 0.36, 0.86], [-0.62, 0.05, 0.28, 0.4], [0.42, -0.68, 0.36, 0.78], [0.86, -0.4, 0.34, 0.96], [1.18, 0.02, 0.28, 0.5], [0.52, -0.02, 0.28, 0.36], [-1.24, 0.24, 0.24, 0.34]], [col.peach, 0xe9c6d2, 0xc6cbe6, col.cream]);
    plate(g, 0.12, 0.98, 1); lamp(g, -0.72, 0.62); lamp(g, 0.98, 0.5);
    for (const [x, z] of [[-1.05, 0.72], [1.2, 0.78], [-0.42, 0.5]]) put(g, puff(0.12, Math.round(x * 20) + 50, 2, 0.05), M(0xf4b9c6), [x, 0.22, z]);
    mergeStatic(g);
    const jet = airplane(root, 0.62), path = new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.75, 1.95, -0.5), new THREE.Vector3(0.95, 1.95, 0.35), new THREE.Vector3(0.35, 1.32, 0.45));
    return (t, calm) => jet.follow(path, calm ? 0.45 : (t * 0.075 + 0.2) % 1);
  },

  /* A snow-capped mountain over a still lake */
  fuji(root) {
    const g = sub(root); base(g, 0xb9d6a2);
    const H = 1.62, prof = (y) => 0.13 + 1.12 * (1 - y) ** 1.75, side = Array.from({ length: 16 }, (_, i) => { const k = 1 - i / 15; return [prof(k), k * H]; });
    put(g, turned([[0, H - 0.05], [0.09, H - 0.045], ...side], 44, 44), M(0x8496c6), [0, 0.09, -0.42]);
    // the snow: a second skin whose lower edge runs down the mountain in soft drips
    const snow = turned([[0, H - 0.035], [0.1, H - 0.025], ...side.filter(([, y]) => y > H * 0.56).map(([r, y]) => [r + 0.018, y])], 60, 26), sp = snow.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i), low = Math.max(0, 1 - (y - H * 0.56) / (H * 0.18)); if (low <= 0) continue; const a = Math.atan2(z, x), ny = y + low * (0.13 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13 + 1)), r = (prof(ny / H) + 0.018) / Math.max(0.001, Math.hypot(x, z)); sp.setXYZ(i, x * r, ny, z * r); }
    snow.computeVertexNormals(); put(g, snow, M(0xffffff, { emissive: 0xe8eeff, emissiveIntensity: 0.22 }), [0, 0.09, -0.42]);
    put(g, turned([[0, 0.02], [0.86, 0.02], [0.92, 0]], 40), M(0xa9cbe8, { roughness: 0.35 }), [0.12, 0.1, 0.86], { s: [1.1, 1, 0.56] });
    put(g, turned([[0, 0.012], [0.4, 0.012], [0.44, 0]], 30), M(0xd9e6f6, { roughness: 0.4 }), [0.1, 0.112, 0.8], { s: [0.95, 1, 0.42], cast: false });
    [[-1.2, 0.35, 1.1], [-1.02, 0.7, 0.9], [-1.36, 0.02, 0.9], [1.28, 0.3, 1.1], [1.42, -0.05, 0.85], [1.1, 0.12, 0.8]].forEach(([x, z, s]) => tree(g, x, 0.09, z, s * 1.1));
    for (const [x, z, s] of [[-0.86, 0.98, 1], [1.24, 0.82, 0.9]]) { put(g, rod(0.026, 0.22, 7), M(col.wood), [x, 0.09, z]); put(g, puff(0.17 * s, Math.round(x * 9) + 40, 3, 0.05), M(0xf6b9c6), [x, 0.38, z]); }
    mergeStatic(g);
    const mist = clouds(root, [[-0.85, 0.78, 0.1, 0.95], [0.8, 0.92, 0.0, 0.85]]);
    return (t) => mist(t);
  },

  /* A small stretch of coast, and a charcoal grill to finish the day */
  kamakura(root) {
    const g = sub(root); base(g, 0xf3e0ba);
    put(g, turned([[0, 0.03], [1.5, 0.03], [1.57, 0]], 48), M(0x9ccbe0, { roughness: 0.4 }), [0, 0.095, 0]);
    const shore = (k, off = 0) => [1.44 - k * 2.96, 0.66 - 0.55 * k + Math.sin(k * 7 + 0.4) * 0.08 - off];
    const beach = []; for (let i = 0; i <= 26; i++) { const a = Math.PI * 1.03 - (i / 26) * Math.PI * 0.96; beach.push([Math.cos(a) * 1.55, Math.sin(a) * 1.55]); } for (let i = 0; i <= 18; i++) beach.push(shore(i / 18));
    const sand = slab(polyShape(beach.reverse()), 0.07, { bevel: 0.03 }); sand.rotateX(Math.PI / 2); put(g, sand, M(0xf6e4c0), [0, 0.185, 0]);
    put(g, hill(0.6, 0.6), M(col.leaf), [-1.0, 0.1, -0.55]); put(g, hill(0.42, 0.4), M(col.deep), [-0.5, 0.1, -0.95]); put(g, hill(0.34, 0.26), M(col.sage), [-1.3, 0.14, -0.02]);
    [[-1.18, 0.5, -0.36, 0.9], [-0.86, 0.5, -0.34, 0.75], [-1.34, 0.3, 0.12, 0.8]].forEach(([x, y, z, s]) => tree(g, x, y, z, s));
    for (const [x, z, c] of [[-0.92, 0.82, col.pink], [-0.62, 0.62, col.butter], [-0.5, 1.12, col.lav]]) put(g, ball(0.045, 12, 9), M(c), [x, 0.2, z], { s: [1.2, 0.6, 1] });
    // the grill: a round clay konro with glowing charcoal
    const gx = 0.46, gz = 0.95;
    put(g, turned([[0, 0], [0.3, 0], [0.34, 0.05], [0.42, 0.26], [0.45, 0.3], [0.44, 0.34], [0.37, 0.33], [0.34, 0.24], [0, 0.22]], 36, 40), M(0xc98d74), [gx, 0.17, gz]); put(g, new THREE.TorusGeometry(0.425, 0.022, 8, 40), M(0xe9c9a8), [gx, 0.49, gz], { r: [Math.PI / 2, 0, 0] });
    const coal = new THREE.MeshBasicMaterial({ color: 0xff8a4a }); for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.075 * Math.sqrt(i); put(g, puff(0.066, i + 9, 1, 0.09), i % 3 ? coal : M(0x5b4a55), [gx + Math.cos(a) * r, 0.42, gz + Math.sin(a) * r], { cast: false }); }
    for (let i = -3; i <= 3; i++) { const w = Math.sqrt(0.38 ** 2 - (i * 0.105) ** 2) * 2; put(g, rbox(w, 0.014, 0.014, 0.006), M(0x8d8798, { roughness: 0.4 }), [gx, 0.5, gz + i * 0.105]); }
    for (const [x, z, r, c] of [[-0.14, -0.1, 0.3, 0xd9887c], [0.13, 0.03, -0.5, 0xc97468], [-0.06, 0.17, 0.9, 0xd9887c]]) { put(g, rbox(0.2, 0.034, 0.11, 0.016), M(c), [gx + x, 0.525, gz + z], { r: [0, r, 0] }); put(g, rbox(0.17, 0.01, 0.02, 0.004), M(0xf6d6cd), [gx + x, 0.545, gz + z], { r: [0, r, 0], cast: false }); }
    put(g, puff(0.05, 4, 1, 0.06), M(0x9fcf86), [gx + 0.18, 0.535, gz + 0.17]);
    mergeStatic(g);
    const waves = [0, 1, 2].map((i) => put(moving(root), new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, q) => { const [x, z] = shore(0.1 + i * 0.07 + (q / 13) * (0.62 - i * 0.12), 0.09 + i * 0.17); return new THREE.Vector3(x, 0, z); })), 30, 0.016, 6), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.25 }), [0, 0.135, 0], { cast: false }));
    const boat = moving(root), b = sub(boat); put(b, ball(0.14, 16, 10), M(col.white), [0, 0, 0], { s: [1.25, 0.5, 0.62] }); put(b, rod(0.012, 0.42, 6), M(col.wood), [0, 0.02, 0]); put(b, slab(polyShape([[0, 0], [0.22, 0.02], [0, 0.34]]), 0.02, { bevel: 0.008 }), M(col.pink), [0.015, 0.08, -0.01]); mergeStatic(b);
    const smoke = [0, 1, 2].map(() => put(moving(root), ball(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false }), [gx, 0.6, gz], { cast: false }));
    return (t, calm) => {
      waves.forEach((w, i) => { w.position.z = Math.sin(t * 0.9 + i * 1.1) * 0.035; });
      boat.position.set(0.72 + Math.sin(t * 0.17) * 0.24, 0.17 + Math.sin(t * 1.4) * 0.012, -0.72); boat.rotation.z = Math.sin(t * 1.1) * 0.06;
      coal.color.setRGB(1, 0.46 + 0.1 * Math.sin(t * 5), 0.22 + 0.05 * Math.sin(t * 7.3));
      smoke.forEach((s, i) => { const k = calm ? (i + 1) / 4 : (t * 0.28 + i / 3) % 1; s.position.set(gx + Math.sin(k * 5 + i) * 0.06, 0.6 + k * 0.6, gz); s.scale.setScalar(0.6 + k * 1.5); s.material.opacity = Math.sin(k * Math.PI) * 0.34; });
    };
  },

  /* A crossing seen from above: stripes, soft signs without words, and people on their way */
  shibuya(root) {
    const g = sub(root); base(g, 0xe4ddeb, 0xf5e9d3);
    const road = M(0x8c89a6), white = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.12 });
    put(g, rbox(3.1, 0.03, 1.02, 0.014), road, [0, 0.105, 0.42]); put(g, rbox(1.02, 0.03, 2.0, 0.014), road, [0, 0.106, 0.36]);
    const stripes = (cx, cz, ang, len, n) => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.125; put(g, rbox(0.066, 0.012, len, 0.005), white, [cx + Math.cos(ang) * o, 0.127, cz - Math.sin(ang) * o], { r: [0, ang, 0], cast: false }); } };
    stripes(0, -0.2, 0, 0.24, 7); stripes(0, 1.04, 0, 0.24, 7); stripes(-0.66, 0.42, Math.PI / 2, 0.24, 7); stripes(0.66, 0.42, Math.PI / 2, 0.24, 7); stripes(0, 0.42, Math.PI / 4, 0.2, 9);
    block(g, [[-1.1, -0.52, 0.5, 1.16], [-0.66, -0.86, 0.42, 1.5], [0.68, -0.84, 0.46, 1.34], [1.14, -0.5, 0.48, 1.02], [-1.42, -0.12, 0.26, 0.56], [1.46, -0.1, 0.24, 0.5]], [0xd9d2ee, 0xf3d3da, col.cream, 0xc9d6ee]);
    const signs = [[-0.9, 0.86, -0.255, 0.3, 0.42, 0xff9db3, 'heart'], [-1.3, 0.62, -0.255, 0.13, 0.46, 0xffd27a, 'dots'], [0.98, 0.72, -0.245, 0.24, 0.32, 0xb79cff, 'dots'], [1.3, 0.76, -0.245, 0.12, 0.42, 0x9fd6ff, 'dots'], [0.7, 1.12, -0.595, 0.32, 0.3, 0xffc07a, 'heart'], [-0.66, 1.34, -0.635, 0.3, 0.2, 0xa9e0c4, 'dots']];
    signs.forEach(([x, y, z, w, h, c, k]) => { put(g, rbox(w + 0.04, h + 0.04, 0.03, 0.013), M(col.white), [x, y, z]); put(g, rbox(w, h, 0.03, 0.012), glow(c, 1.05), [x, y, z + 0.012], { cast: false }); if (k === 'heart') put(g, slab(polyShape(heartPts(0.16)), 0.016, { bevel: 0.006 }), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 }), [x, y, z + 0.026], { cast: false }); else for (let i = 0; i < 3; i++) put(g, ball(0.022, 10, 8), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.5 }), [x, y + (i - 1) * h * 0.27, z + 0.026], { cast: false }); });
    lamp(g, -0.62, -0.14); lamp(g, 0.62, -0.14); lamp(g, -0.64, 1.06); lamp(g, 0.64, 1.06);
    for (const [x, z] of [[-1.12, 1.06], [1.12, 1.06], [-0.92, 1.24], [0.96, 1.2]]) put(g, puff(0.11, Math.round(x * 30) + 70, 2, 0.05), M(col.leaf), [x, 0.2, z]);
    mergeStatic(g);
    // the walkers: two of them keep together
    const walk = (c, hair, a, b2, off, sp) => { const k = moving(root), b = sub(k); put(b, turned([[0, 0.17], [0.03, 0.165], [0.055, 0.06], [0.05, 0.01], [0, 0]], 14, 12), M(c), [0, 0.02, 0]); put(b, ball(0.043, 14, 10), M(0xf8d9c4), [0, 0.215, 0]); put(b, ball(0.046, 14, 10), M(hair), [0, 0.228, -0.008], { s: [1, 0.86, 1] }); mergeStatic(b); return { k, a, b: b2, off, sp }; };
    const crowd = [walk(col.pink, 0x5a4a5e, [-0.62, -0.18], [0.62, 1.0], 0, 0.06), walk(col.lav, 0x6b5148, [-0.52, -0.26], [0.72, 0.92], 0, 0.06), walk(col.butter, 0x5a4a5e, [0.6, -0.2], [-0.6, 1.02], 0.35, 0.07), walk(col.dusty, 0x4a4468, [-0.3, 1.04], [0.34, 1.04], 0.6, 0.09), walk(col.sage, 0x7a5a48, [0.3, -0.2], [-0.34, -0.2], 0.15, 0.08), walk(col.peach, 0x5a4a5e, [0.66, 0.1], [0.66, 0.76], 0.75, 0.075), walk(0xf7f1e6, 0x6b5148, [-0.66, 0.76], [-0.66, 0.08], 0.5, 0.07)];
    return (t, calm) => crowd.forEach(({ k, a, b, off, sp }, i) => { const u = calm ? 0.35 + (i % 3) * 0.12 : (t * sp + off) % 1, dx = b[0] - a[0], dz = b[1] - a[1], s = Math.min(1, Math.sin(u * Math.PI) * 6); k.position.set(a[0] + dx * u, 0.12 + (calm ? 0 : Math.abs(Math.sin(t * 6 + i)) * 0.014), a[1] + dz * u); k.rotation.set(0, Math.atan2(dx, dz), calm ? 0 : Math.sin(t * 6 + i) * 0.05); k.scale.setScalar(Math.max(0.001, s)); });
  },

  /* Our anniversary: a carousel of stars and hearts, a heart-hubbed wheel, and lights strung between */
  carousel(root) {
    const g = sub(root); base(g, 0xf3d6cf, 0xf0d79f);
    const cream = M(col.cream, { emissive: 0xffe2b8, emissiveIntensity: 0.12 }), gold = M(0xe9c06a, { roughness: 0.45, metalness: 0.35 }), bulb = glow(0xffe0a0, 1.35), cx = -0.42, cz = 0.32;
    put(g, turned([[0, 0.11], [0.84, 0.11], [0.9, 0.07], [0.9, 0]], 48), M(col.pink), [cx, 0.09, cz]); put(g, new THREE.TorusGeometry(0.87, 0.022, 8, 60), gold, [cx, 0.19, cz], { r: [Math.PI / 2, 0, 0] });
    // the wheel behind it
    const wx = 0.92, wy = 1.24, wz = -0.52; for (const s of [-1, 1]) for (const z of [-0.09, 0.09]) { const leg = rod(0.026, 1.2, 8); put(g, leg, cream, [wx + s * 0.4, 0.09, wz + z], { r: [0, 0, s * 0.33] }); }
    put(g, rbox(1.02, 0.07, 0.4, 0.03), M(col.lav), [wx, 0.12, wz]);
    [[-1.42, -0.42, 0.2], [-1.12, -0.86, 0.24], [0.22, -1.1, 0.2], [1.34, 0.42, 0.18], [1.06, 0.78, 0.14], [-1.28, 0.98, 0.15]].forEach(([x, z, r], i) => put(g, puff(r, 110 + i, 3, 0.05), M(i % 2 ? 0xf6b9c6 : 0xa6cf96), [x, 0.09 + r * 0.7, z]));
    // strings of lights on two gold posts
    const P = [[-1.5, 0.28], [1.42, 0.12]]; P.forEach(([x, z]) => { put(g, rod(0.028, 1.5, 9), cream, [x, 0.09, z]); put(g, ball(0.05, 12, 9), gold, [x, 1.62, z]); });
    const top = new THREE.Vector3(cx, 1.98, cz); P.forEach(([x, z]) => { const a = new THREE.Vector3(x, 1.56, z), c = new THREE.QuadraticBezierCurve3(a, a.clone().add(top).multiplyScalar(0.5).add(new THREE.Vector3(0, -0.34, 0)), top); put(g, new THREE.TubeGeometry(c, 20, 0.007, 5), M(col.ink), [0, 0, 0], { cast: false }); for (let i = 1; i < 9; i++) put(g, ball(0.027, 8, 6), bulb, c.getPoint(i / 9).toArray(), { cast: false }); });
    mergeStatic(g);
    // the turning part of the carousel
    const ride = moving(root), r = sub(ride); ride.position.set(cx, 0, cz);
    put(r, turned([[0, 1.36], [0.13, 1.34], [0.11, 0.8], [0.15, 0.24], [0.2, 0.2], [0, 0.2]], 20), cream); put(r, turned([[0, 1.95], [0.05, 1.9], [0.3, 1.66], [0.86, 1.42], [0.9, 1.36], [0, 1.34]], 48, 30), cream);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; if (i % 2) { const pts = [[0.07, 1.885], [0.3, 1.675], [0.58, 1.545], [0.86, 1.435]].map(([q, y]) => new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q)); put(r, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.045, 7), M(col.pink), [0, 0, 0], { cast: false }); } put(r, ball(0.075, 12, 9), i % 2 ? M(col.pink) : M(col.white), [Math.cos(a) * 0.86, 1.34, Math.sin(a) * 0.86], { s: [1, 1.1, 1], cast: false }); put(r, ball(0.02, 8, 6), bulb, [Math.cos(a) * 0.9, 1.44, Math.sin(a) * 0.9], { cast: false }); }
    put(r, slab(polyShape(heartPts(0.26)), 0.09, { bevel: 0.038, seg: 4 }), M(0xf08ca3, { emissive: 0xf08ca3, emissiveIntensity: 0.2 }), [0, 2.08, -0.045]);
    mergeStatic(r);
    const starPts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? 0.075 : 0.16; return [Math.cos(a) * q, Math.sin(a) * q]; });
    const seats = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2, k = moving(ride), b = sub(k); k.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62); k.rotation.y = -a; put(b, rod(0.013, 1.2, 7), gold, [0, 0.2, 0], { cast: false }); const s = sub(k); s.userData.keep = true; const shape = i % 2 ? starPts : heartPts(0.3); put(s, slab(polyShape(shape), 0.1, { bevel: 0.042, seg: 4 }), M([0xf08ca3, 0xf5cf7a, col.lav][i % 3]), [0, 0, -0.05]); mergeStatic(b); return s; });
    const wheel = moving(root), w = sub(wheel); wheel.position.set(wx, wy, wz); for (const z of [-0.06, 0.06]) { put(w, new THREE.TorusGeometry(0.72, 0.022, 8, 60), cream, [0, 0, z]); for (let i = 0; i < 8; i++) put(w, rbox(1.44, 0.016, 0.016, 0.006), cream, [0, 0, z], { r: [0, 0, (i / 8) * Math.PI] }); } for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; put(w, ball(0.018, 8, 6), bulb, [Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.09], { cast: false }); } put(w, slab(polyShape(heartPts(0.24)), 0.08, { bevel: 0.034 }), M(0xf08ca3), [0, 0, 0.05]); mergeStatic(w);
    const cabins = Array.from({ length: 8 }, (_, i) => { const k = moving(root), b = sub(k), c = [col.pink, col.butter, col.lav, col.sage][i % 4]; put(b, turned([[0, 0.02], [0.05, 0], [0.09, -0.05], [0.1, -0.15], [0.06, -0.19], [0, -0.19]], 16), M(c)); put(b, new THREE.CylinderGeometry(0.098, 0.1, 0.045, 16), glow(0xffe7b8, 1.05), [0, -0.09, 0], { cast: false }); mergeStatic(b); return k; });
    return (t) => { ride.rotation.y = -t * 0.32; seats.forEach((s, i) => { s.position.y = 0.72 + Math.sin(t * 1.5 + i * 1.05) * 0.13; }); wheel.rotation.z = t * 0.14; cabins.forEach((k, i) => { const a = t * 0.14 + (i / 8) * Math.PI * 2; k.position.set(wx + Math.cos(a) * 0.72, wy + Math.sin(a) * 0.72, wz); }); };
  },

  /* A city evening: rows of warm windows over one quiet street */
  'night-street'(root) {
    const g = sub(root); base(g, 0x9a94c4, 0x7f79ad);
    block(g, [[-1.3, -0.52, 0.3, 0.72], [-0.98, -0.86, 0.36, 1.2], [-0.56, -0.62, 0.36, 0.94], [-0.18, -1.0, 0.38, 1.62], [0.24, -0.66, 0.36, 1.06], [0.64, -0.94, 0.4, 1.42], [1.04, -0.6, 0.34, 0.88], [1.36, -0.34, 0.24, 0.6]], [0x8b84c0, 0x7680b8, 0xa394cc, 0x6f79b0], 0.78);
    put(g, rbox(3.0, 0.03, 0.44, 0.014), M(0x6a6691), [0, 0.105, 0.42]); for (let i = 0; i < 9; i++) put(g, rbox(0.14, 0.01, 0.022, 0.004), M(0xf5e6c8), [-1.24 + i * 0.31, 0.124, 0.42], { cast: false });
    // three little shopfronts with awnings
    [[-0.86, col.cream, col.pink], [-0.12, 0xe9d3e4, col.butter], [0.62, col.cream, 0xb7a5e0]].forEach(([x, c, a]) => { put(g, rbox(0.62, 0.42, 0.34, 0.05, 3), M(c), [x, 0.3, -0.12]); put(g, rbox(0.3, 0.2, 0.03, 0.012), glow(0xffd58c, 1.25), [x - 0.1, 0.28, 0.052], { cast: false }); put(g, rbox(0.12, 0.26, 0.03, 0.012), M(0xa77e74), [x + 0.2, 0.23, 0.052]); for (let i = 0; i < 6; i++) put(g, rbox(0.1, 0.028, 0.2, 0.012), M(i % 2 ? col.white : a), [x - 0.25 + i * 0.1, 0.45, 0.13], { r: [0.42, 0, 0] }); });
    [-1.2, -0.48, 0.26, 1.02].forEach((x) => lamp(g, x, 0.12)); [-0.84, 0.0, 0.84].forEach((x) => { put(g, rod(0.024, 0.2, 7), M(col.wood), [x, 0.09, 0.9]); put(g, puff(0.15, Math.round(x * 10) + 90, 2, 0.05), M(0x8fbfa0), [x, 0.38, 0.9]); });
    mergeStatic(g);
    const stars = [[-1.35, 1.72], [-0.72, 2.0], [0.3, 2.1], [1.05, 1.86], [1.45, 1.4]].map(([x, y], i) => put(moving(root), new THREE.OctahedronGeometry(0.035), glow(0xffe9b8, 1.2), [x, y, -0.8], { cast: false, s: 0.8 + (i % 3) * 0.2 }));
    const car = moving(root), b = sub(car); put(b, rbox(0.4, 0.1, 0.19, 0.045, 4), M(col.butter), [0, 0.08, 0]); put(b, rbox(0.22, 0.1, 0.17, 0.045, 4), M(col.white), [-0.01, 0.16, 0]); put(b, rbox(0.17, 0.05, 0.175, 0.016), glow(0xffe2a8, 0.95), [-0.01, 0.165, 0], { cast: false }); for (const x of [-0.12, 0.12]) for (const z of [-0.09, 0.09]) put(b, new THREE.CylinderGeometry(0.036, 0.036, 0.03, 14), M(col.ink), [x, 0.036, z], { r: [Math.PI / 2, 0, 0] }); put(b, ball(0.02, 8, 6), glow(0xfff1c8, 1.5), [0.2, 0.085, 0.05], { cast: false }); mergeStatic(b);
    return (t, calm) => { const u = calm ? 0.6 : (t * 0.07 + 0.3) % 1; car.position.set(-1.35 + u * 2.7, 0.12, 0.52); car.scale.setScalar(Math.max(0.001, Math.min(1, Math.sin(u * Math.PI) * 6))); stars.forEach((s, i) => { s.rotation.y = t + i; }); };
  },

  /* The last spread: one small lit cottage on each side */
  'home-thailand': (root) => home(root, { roof: 0xb5d596, door: 0xf2a9b8, trim: 0xf5d07c, side: 'palm' }),
  'home-townsville': (root) => home(root, { roof: 0xc3b2ea, door: 0xf5d07c, trim: 0xf2bb92, side: 'gum' }),
};
/* How far back each scene is viewed from, and the height it is centred on */
const VIEWS = { castle: [8, 0.99], 'cable-car': [6.15, 0.42], skytree: [7.5, 0.86], shibuya: [6.1, 0.44], fuji: [6.1, 0.5], carousel: [6.9, 0.72], 'night-street': [6.3, 0.62], 'home-thailand': [5.5, 0.52], 'home-townsville': [5.5, 0.52] };
export const DIORAMAS = Object.keys(SCENES);

export function createDioramas() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'diorama-canvas';

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(27, 4 / 3, 0.1, 40);
  scene.add(new THREE.HemisphereLight(0xfff3e4, 0xa49bc9, 1.7));
  const sun = new THREE.DirectionalLight(0xffe9cc, 2.6);
  sun.position.set(2.6, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -2.6, right: 2.6, top: 2.8, bottom: -2.4, near: 1, far: 14 }); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.02;
  scene.add(sun);

  const built = new Map();
  let current = null, active = false, raf = 0, last = 0, time = 0, pop = 0, spin = 0, vel = 0, drag = false, lastX = 0;

  function choose(name) {
    if (!built.has(name)) { const root = new THREE.Group(); scene.add(root); built.set(name, { root, update: SCENES[name](root), view: VIEWS[name] || [5.7, 0.32] }); }
    current = built.get(name);
    for (const b of built.values()) b.root.visible = b === current;
  }
  function frame(now) {
    raf = active ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016), calm = motion.reduced; last = now;
    if (!calm) time += dt;
    pop = Math.min(1, pop + dt * (calm ? 5 : 1.25));
    const c = 1.5, k = pop - 1, up = calm ? pop : 1 + (c + 1) * k * k * k + c * k * k, w = 0.7 + 0.3 * Math.min(1, pop * 1.4);
    current.root.scale.set(w, Math.max(0.001, up), w);                                     // unfolds upward off the page
    if (!drag) { spin += vel; vel *= 0.92; }
    current.root.rotation.y = spin + (calm ? 0 : Math.sin(time * 0.35) * 0.3);            // sways rather than spins, so the best side stays in view
    current.update(time, calm);
    renderer.render(scene, camera);
  }
  canvas.addEventListener('pointerdown', (e) => { drag = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); e.stopPropagation(); });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; vel = (e.clientX - lastX) * 0.008; spin += vel; lastX = e.clientX; });
  const end = () => { drag = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  return {
    canvas,
    open(slot, name) {
      const fresh = canvas.parentNode !== slot;
      if (fresh) { slot.prepend(canvas); pop = 0; spin = 0; vel = 0; }
      choose(name);
      const w = Math.max(120, slot.offsetWidth), h = Math.max(90, slot.offsetHeight), a = w / h;
      renderer.setSize(w, h, false);
      camera.aspect = a;
      const [near, lookY] = current.view, d = near * Math.max(1, 1.42 / a);                 // narrower slots step back a little
      camera.position.set(0, d * 0.34 + 0.4, d * 0.94); camera.lookAt(0, lookY, 0); camera.updateProjectionMatrix();
      if (!active) { active = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    },
    stop() { active = false; if (raf) cancelAnimationFrame(raf); raf = 0; canvas.remove(); },
  };
}
