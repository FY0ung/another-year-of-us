// The pastel clay cottage: a storybook house modelled piece by piece.
//
// Local space: the front faces +z, the ridge runs along x, y = 0 is the ground.
// Only the front door moves. It opens on a glimpse of the hall; the rooms
// themselves are in js/house.js.
import * as THREE from 'three';
import * as TX from './textures.js';
import { mulberry32, clamp, lerp } from './util.js';
import {
  CLAY, PAL, swatch, satin, clay, brass, lit, add, group, hitBox, contact, rbox, cyl, ball, rod, turned, slab, soften,
  polyShape, cutShape, roundRectPts, archPts, horseshoePts, circlePts, heartPts, scallopTile, bloom, puff, mergeStatic,
} from './kit.js';

const W = 4.4, D = 3.5, H = 2.3, F = 0.3, T = 0.15;     // width, depth, wall height, floor height, wall thickness
const WALL = F + H;                                     // where walls end and roof begins
const DOOR_X = 0.92, WINDOW_X = -1.1, HINGE = W / 2 - 0.1;             // HINGE: the outer end of each half of the front wall
const PETALS = [CLAY.pink, CLAY.white, CLAY.lavender, CLAY.peach];

/* ── Roof profile ─────────────────────────────────────────────────────────────
   A bell-cast curve: steep at the ridge, relaxing outward at the eaves. Every
   roof part (shell, tiles, trim, gable walls) is derived from this one line.  */
const ROOF = (() => {
  const TH = 0.17, P0 = [0, 2.12], P1 = [0.92, 0.7], P2 = [2.16, -0.02], N = 48;
  const raw = Array.from({ length: N + 1 }, (_, i) => {
    const t = i / N, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t;
    const dz = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]), dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    const l = Math.hypot(dz, dy);
    return { z: a * P0[0] + b * P1[0] + c * P2[0], y: a * P0[1] + b * P1[1] + c * P2[1], tz: dz / l, ty: dy / l };
  });
  const under = raw.map((p) => ({ z: p.z + p.ty * TH, y: p.y - p.tz * TH })).filter((p) => p.z > 0.001);
  const interp = (list, z) => {
    if (z <= list[0].z) { const [a, b] = list; return a.y + ((z - a.z) * (b.y - a.y)) / (b.z - a.z); }
    for (let i = 1; i < list.length; i++) if (z <= list[i].z) { const a = list[i - 1], b = list[i]; return a.y + ((z - a.z) / (b.z - a.z)) * (b.y - a.y); }
    return list[list.length - 1].y;
  };
  // settle the roof so its underside just touches the top of the front wall
  const shift = 0.0 - interp(under, D / 2);
  raw.forEach((p) => (p.y += shift)); under.forEach((p) => (p.y += shift));
  let s = 0;
  raw.forEach((p, i) => { if (i) s += Math.hypot(p.z - raw[i - 1].z, p.y - raw[i - 1].y); p.s = s; });
  const at = (d) => {
    const v = clamp(d, 0, s);
    let i = 1; while (i < raw.length - 1 && raw[i].s < v) i++;
    const a = raw[i - 1], b = raw[i], k = (v - a.s) / (b.s - a.s), q = {};
    for (const f of ['z', 'y', 'tz', 'ty']) q[f] = a[f] + (b[f] - a[f]) * k;
    q.z += (d - v) * q.tz; q.y += (d - v) * q.ty;       // run straight on past the eave
    return q;
  };
  return { TH, top: raw, under, length: s, at, ridge: raw[0].y, eave: raw[N], underAt: (z) => interp(under, Math.abs(z)), topAt: (z) => interp(raw, Math.abs(z)) };
})();
const ROOF_LEN = W + 0.72;

/* Extrude a (z, y) outline along x, centred on x = 0. */
const alongX = (pts, len, o) => { const g = slab(polyShape(pts), len, o); g.rotateY(-Math.PI / 2); g.translate(len / 2, 0, 0); return g; };
/* The strip between two offsets from the roof line, on both slopes. */
function roofBand(above, below) {
  const off = (p, d) => [p.z - p.ty * d, p.y + p.tz * d];
  const outer = ROOF.top.map((p) => off(p, above)).filter(([z]) => z > 0.02);
  const inner = ROOF.top.map((p) => off(p, -below)).filter(([z]) => z > 0.02);
  const tip = (list) => [0, list[0][1] - (list[0][0] * (list[1][1] - list[0][1])) / (list[1][0] - list[0][0])];
  const mirror = (list) => list.map(([z, y]) => [-z, y]);
  return [...outer.slice().reverse(), tip(outer), ...mirror(outer), ...mirror(inner).reverse(), tip(inner), ...inner];
}

/* ── Wall panelling ───────────────────────────────────────────────────────── */
/* Slim rounded battens that break around openings. `blocks` are [x0, x1, y0, y1]. */
function battens(parent, x0, x1, topAt, blocks, step = 0.31) {
  const n = Math.max(1, Math.round((x1 - x0) / step)), mat = satin(0xfff6e0, { glow: 0.28 });
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    let spans = [[0.2, topAt(x) - 0.06]].filter(([lo, hi]) => hi - lo > 0.3);
    for (const [a, b, c, d] of blocks) {
      if (x < a || x > b) continue;
      spans = spans.flatMap(([lo, hi]) => (d <= lo || c >= hi ? [[lo, hi]] : [[lo, c], [d, hi]])).filter(([lo, hi]) => hi - lo > 0.4);
    }
    for (const [lo, hi] of spans) add(parent, rbox(0.062, hi - lo, 0.05, 0.024), mat, { p: [x, (lo + hi) / 2, T + 0.004] });
  }
}

/* ── Windows ──────────────────────────────────────────────────────────────── */
let pane;
function glass(pts) {
  const g = new THREE.ShapeGeometry(polyShape(pts), 16), p = g.attributes.position, uv = g.attributes.uv;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
  return g;
}
/* A frame ring that is proud of the wall on both faces. */
const ring = (outer, inner, depth, bevel = 0.04) => { const g = slab(cutShape(outer, [inner]), depth, { bevel, seg: 4 }); g.translate(0, 0, -depth / 2); return g; };

/* Arched casement, y = 0 at the bottom of the opening, wall centre at z = 0. */
function archWindow(parent, w, h, { shutters = true, box = true, curtains = true, R } = {}) {
  const white = satin(CLAY.white, { glow: 0.16 });
  add(parent, glass(archPts(w, h)), pane, { cast: false, receive: false });
  if (curtains) for (const sgn of [-1, 1]) {
    const c = [[-sgn * w * 0.52, h * 1.0], [0.02 * -sgn, h * 1.0], [-sgn * w * 0.2, h * 0.7], [-sgn * w * 0.36, h * 0.46], [-sgn * w * 0.38, h * 0.36], [-sgn * w * 0.52, h * 0.34]];
    const curve = new THREE.CatmullRomCurve3(c.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.25).getPoints(30).slice(0, -1).map((v) => [v.x, v.y]);
    add(parent, slab(polyShape(sgn > 0 ? curve : curve.reverse()), 0.03, { bevel: 0.012, seg: 2 }), satin(CLAY.pink, { glow: 0.42 }), { p: [0, 0, 0.004], cast: false });
  }
  const f = 0.1;
  add(parent, ring(archPts(w + f * 2, h + f * 2, 0, -f), archPts(w - 0.02, h - 0.02, 0, 0.01), T + 0.14, 0.045), white);
  add(parent, rbox(0.05, h - 0.02, 0.07, 0.022), white, { p: [0, h / 2, 0.02] });
  add(parent, rbox(w - 0.02, 0.05, 0.07, 0.022), white, { p: [0, h * 0.47, 0.02] });
  // a sill that bows gently outward
  const sill = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; sill.push([-(w / 2 + 0.2) + t * (w + 0.4), 0.17 + Math.sin(t * Math.PI) * 0.07]); }
  const sg = slab(polyShape([[-(w / 2 + 0.2), 0], ...sill, [w / 2 + 0.2, 0]].reverse()), 0.085, { bevel: 0.036, seg: 4 });
  sg.rotateX(Math.PI / 2);
  add(parent, sg, white, { p: [0, -0.055, T / 2 - 0.01] });
  if (shutters) for (const sgn of [-1, 1]) {
    const s = group(parent, [sgn * (w / 2 + 0.235), 0, T / 2]);
    add(s, slab(polyShape(roundRectPts(0.24, h * 0.78, 0.07, 0, h * 0.4)), 0.06, { bevel: 0.024 }), satin(CLAY.lavender, { glow: 0.14 }));
    add(s, slab(polyShape(heartPts(0.12, 0, h * 0.42)), 0.03, { bevel: 0.012 }), white, { p: [0, 0, 0.052] });
  }
  if (box) flowerBox(parent, w + 0.16, [0, -0.2, T / 2 + 0.17], R);
}

function flowerBox(parent, w, p, R, { color = CLAY.peach, scale = 1 } = {}) {
  const b = group(parent, p);
  b.scale.setScalar(scale);
  add(b, rbox(w, 0.17, 0.21, 0.07, 4), satin(color));
  add(b, rbox(w + 0.05, 0.05, 0.25, 0.024), satin(CLAY.butter), { p: [0, 0.075, 0] });
  const n = Math.round(w / 0.15);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.08 + ((w - 0.16) * i) / (n - 1);
    add(b, ball(0.075, 12, 9), satin(i % 2 ? CLAY.leaf : CLAY.leafDeep), { p: [x, 0.115 + R(-0.01, 0.015), R(-0.03, 0.02)], s: [1, 0.86, 1] });
    if (i % 3 !== 2 || n < 5) bloom(b, PETALS[i % 4], [x + R(-0.02, 0.02), 0.175 + R(0.03), 0.045 + R(-0.01, 0.02)], { size: R(0.95, 1.2), tilt: [0.75 + R(-0.2, 0.2), R(1), 0] });
    if (i % 4 === 1) add(b, ball(0.05, 10, 8), satin(CLAY.leaf), { p: [x, 0.03, 0.11], s: [1, 1.5, 0.7] });     // trailing leaves
  }
}

/* A potted topiary with a few blooms pressed into it. */
function topiary(parent, p, color, bloomColor, seed) {
  const g = group(parent, p), r = mulberry32(seed);
  add(g, turned([[0, 0], [0.1, 0.005], [0.125, 0.05], [0.155, 0.2], [0.175, 0.225], [0.17, 0.26], [0.13, 0.262], [0, 0.24]], 22), satin(color));
  add(g, rod(0.026, 0.4), satin(CLAY.peach), { p: [0, 0.2, 0] });
  add(g, puff(0.23, seed, 3, 0.05), satin(CLAY.leaf), { p: [0, 0.68, 0] });
  add(g, puff(0.12, seed + 1, 3, 0.05), satin(CLAY.leafDeep), { p: [0, 0.29, 0], s: [1.15, 0.5, 1.15] });
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r() * 0.4, y = 0.75 - i * 0.19;
    v.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    e.setFromQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
    bloom(g, bloomColor, [v.x * 0.235, 0.68 + v.y * 0.235, v.z * 0.235], { size: 0.85, tilt: [e.x, e.y, e.z] });
  }
  return g;
}

/* ── Porch chair ──────────────────────────────────────────────────────────── */
function chair(parent, p, ry, color) {
  const g = group(parent, p, ry), m = satin(color, { glow: 0.12 }), white = satin(CLAY.white, { glow: 0.14 });
  add(g, slab(cutShape(archPts(0.4, 0.44), [heartPts(0.17, 0, 0.25).reverse()]), 0.06, { bevel: 0.025 }), m, { p: [0, 0.27, -0.2], r: [-0.1, 0, 0] });
  add(g, rbox(0.42, 0.075, 0.4, 0.036, 4), m, { p: [0, 0.27, 0] });
  add(g, rbox(0.34, 0.07, 0.32, 0.034, 4), white, { p: [0, 0.325, 0.015] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, rod(0.026, 0.27, 10), m, { p: [sx * 0.155, 0, sz * 0.145] });
  return g;
}

export function buildCottage(world, updaters, Q) {
  const rng = mulberry32(214), R = (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a));
  const g = new THREE.Group();
  const vanilla = satin(CLAY.vanilla, { glow: 0.27 }), butter = satin(CLAY.butter), white = satin(CLAY.white, { glow: 0.14 }), pink = satin(CLAY.pink, { glow: 0.13 }), peach = satin(CLAY.peach);
  const gold = brass({ color: 0xe2b65c, roughness: 0.42, metalness: 0.75 });
  const glow = TX.windowGlowTexture();
  pane = new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(1.12, 1.02, 0.84), side: THREE.DoubleSide });
  world.parts.pane = pane;
  const porch = lit(0xffcf85, 1.5), reading = lit(0xffcf98, 1.05, { side: THREE.DoubleSide });

  const shell = group(g);          // everything that never moves
  const left = group(shell, [-HINGE, F, D / 2 - T]), right = group(shell, [HINGE, F, D / 2 - T]);

  /* Base: a soft plinth with a row of clay pebbles pressed into it */
  add(shell, rbox(W + 0.3, F, D + 0.3, 0.12, 5), satin(0xe6dcee), { p: [0, F / 2, 0] });
  const pebble = ball(1, 12, 8);
  for (const [n, fn] of [[11, (t) => [W / 2 + 0.12, -D / 2 + 0.1 + t * (D - 0.2)]], [11, (t) => [-W / 2 - 0.12, -D / 2 + 0.1 + t * (D - 0.2)]]]) {
    for (let i = 0; i < n; i++) { const [x, z] = fn(i / (n - 1)); add(shell, pebble, satin([0xd9cfe6, 0xefe3dc, 0xcfc4e2][i % 3]), { p: [x, 0.11 + (i % 2) * 0.03, z], s: [0.09, 0.09 + R(0.03), 0.15] }); }
  }

  /* Back and side walls */
  const wall = (outline, holes = []) => slab(cutShape(outline, holes), T, { bevel: 0.022, seg: 2 });
  {
    const back = group(shell, [0, F, -D / 2 + T], Math.PI);
    add(back, wall([[-W / 2 + 0.05, 0], [W / 2 - 0.05, 0], [W / 2 - 0.05, H], [-W / 2 + 0.05, H]]), vanilla);
    battens(back, -W / 2 + 0.25, W / 2 - 0.25, () => H, []);
  }
  const SW = 0.92, SH = 1.08, SY = 0.72;
  for (const sgn of [-1, 1]) {
    const side = group(shell, [sgn * (W / 2 - T), F, 0], sgn * Math.PI / 2);
    const l = D / 2 - 0.04, edge = [];
    for (let i = 0; i <= 40; i++) { const z = l - (i / 40) * l * 2; edge.push([z, H + ROOF.underAt(z) + 0.05]); }
    add(side, wall([[-l, 0], [l, 0], ...edge], [archPts(SW, SH, 0, SY).reverse(), circlePts(0.25, 0, H + 0.62).reverse()]), vanilla);
    battens(side, -l + 0.22, l - 0.22, (z) => H + ROOF.underAt(z), [[-SW / 2 - 0.42, SW / 2 + 0.42, SY - 0.36, SY + SH + 0.14], [-3, 3, H - 0.08, H + 0.1], [-0.42, 0.42, H + 0.24, H + 1.3]]);
    archWindow(group(side, [0, SY, T / 2]), SW, SH, { R });
    // gable: a round window, a soft band and a small heart
    const gw = group(side, [0, H + 0.62, T / 2]);
    add(gw, glass(circlePts(0.25)), pane, { cast: false, receive: false });
    add(gw, ring(circlePts(0.34), circlePts(0.24).reverse(), T + 0.13, 0.04), white);
    add(gw, rbox(0.045, 0.48, 0.06, 0.02), white, { p: [0, 0, 0.02] }); add(gw, rbox(0.48, 0.045, 0.06, 0.02), white, { p: [0, 0, 0.02] });
    add(side, slab(polyShape(heartPts(0.24, 0, H + 1.17)), 0.07, { bevel: 0.03, seg: 4 }), pink, { p: [0, 0, T - 0.01] });
    add(side, rbox(D + 0.06, 0.13, 0.1, 0.045, 4), butter, { p: [0, H, T + 0.005] });
    add(side, rbox(D - 0.1, 0.17, 0.08, 0.036, 4), butter, { p: [0, 0.09, T + 0.005] });
  }
  /* Rounded corner columns and the beam above the opening */
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(shell, rod(0.135, H + 0.12, 20), butter, { p: [sx * (W / 2 - 0.045), F - 0.05, sz * (D / 2 - 0.045)] });
  add(shell, rbox(W - 0.1, 0.17, 0.24, 0.075, 4), butter, { p: [0, WALL - 0.06, D / 2 - T / 2 + 0.01] });

  /* ── Front, left half: the big window ─────────────────────────────────── */
  const hw = HINGE - 0.012, PH = H - 0.15;
  {
    const w = 1.0, h = 1.14, y0 = 0.7, x = HINGE + WINDOW_X;
    add(left, wall([[0, 0], [hw, 0], [hw, PH], [0, PH]], [archPts(w, h, x, y0).reverse()]), vanilla);
    battens(left, 0.2, hw - 0.07, () => PH + 0.03, [[x - w / 2 - 0.42, x + w / 2 + 0.42, y0 - 0.36, y0 + h + 0.14]]);
    add(left, rbox(hw - 0.12, 0.17, 0.08, 0.036, 4), butter, { p: [hw / 2 + 0.03, 0.09, T + 0.005] });
    archWindow(group(left, [x, y0, T / 2]), w, h, { R });
  }

  /* ── Front, right half: the door ──────────────────────────────────────── */
  let leaf;                        // swings into the house, on the right-hand side of its frame
  {
    const w = 0.9, h = 1.48, x = DOOR_X - HINGE;
    add(right, wall([[-hw, 0], [0, 0], [0, PH], [-hw, PH]], [archPts(w, h, x, 0.05).reverse()]), vanilla);
    battens(right, -hw + 0.07, -0.2, () => PH + 0.03, [[x - w / 2 - 0.18, x + w / 2 + 0.18, 0, h + 0.2]]);
    const near = x - w / 2 - 0.17, far = x + w / 2 + 0.17;
    add(right, rbox(near + hw, 0.17, 0.08, 0.036, 4), butter, { p: [(near - hw) / 2, 0.09, T + 0.005] });
    add(right, rbox(-far - 0.1, 0.17, 0.08, 0.036, 4), butter, { p: [(far - 0.1) / 2, 0.09, T + 0.005] });
    const d = group(right, [x, 0.05, T / 2]);
    // cream surround, proud on both faces, so the door reads as solid from inside too
    const surround = slab(polyShape(horseshoePts(w - 0.03, h - 0.015, 0.135, -0.05)), T + 0.17, { bevel: 0.05, seg: 4 }); surround.translate(0, 0, -(T + 0.17) / 2);
    add(d, surround, satin(0xfff0d2, { glow: 0.14 }));
    const door = slab(polyShape(archPts(w, h)), 0.11, { bevel: 0.03, seg: 4 }); door.translate(0, 0, -0.055);
    leaf = group(g, [DOOR_X + w / 2 - 0.02, F + 0.05, D / 2 - T / 2]); leaf.userData.keep = true;
    const body = group(leaf, [-(w / 2 - 0.02), 0, 0]);
    add(body, door, pink);
    for (const side of [1, -1]) {
      const f = group(body, [0, 0, side * 0.045], side > 0 ? 0 : Math.PI);
      const raised = satin(0xf8c8d1, { glow: 0.14 });
      add(f, slab(polyShape(roundRectPts(0.56, 0.44, 0.1, 0, 0.36)), 0.05, { bevel: 0.022 }), raised);
      add(f, slab(polyShape(archPts(0.56, 0.62, 0, 0.71)), 0.05, { bevel: 0.022, curve: 10 }), raised);
      add(f, slab(polyShape(heartPts(0.3, 0, 1.03)), 0.05, { bevel: 0.024, seg: 4 }), white, { p: [0, 0, 0.03] });
      add(f, cyl(0.055, 0.06, 0.02, 20), gold, { p: [-side * 0.335, 0.66, 0.02], r: [Math.PI / 2, 0, 0] });
      add(f, ball(0.048, 18, 14), gold, { p: [-side * 0.335, 0.66, 0.07] });
    }
    mergeStatic(leaf);
    // porch light: a little glass globe under a gold cap
    const lan = group(right, [x - w / 2 - 0.29, 1.36, T + 0.02]);
    add(lan, ball(0.05), gold, { p: [0, 0.13, 0], s: [1, 1, 0.5] });
    add(lan, new THREE.TorusGeometry(0.065, 0.014, 8, 16, Math.PI), gold, { p: [0, 0.13, 0.065], r: [0, Math.PI / 2, 0] });
    add(lan, turned([[0, 0.075], [0.03, 0.07], [0.075, 0.025], [0.08, 0]], 18), gold, { p: [0, 0.055, 0.13] });
    add(lan, ball(0.07), porch, { p: [0, 0, 0.13], cast: false });
  }

  /* ── Roof ─────────────────────────────────────────────────────────────── */
  const roof = group(shell, [0, WALL, 0]);
  add(roof, alongX(roofBand(0, ROOF.TH), ROOF_LEN, { bevel: 0.05, seg: 3 }), satin(0xa3c486));
  for (const sgn of [-1, 1]) {
    const b = alongX(roofBand(0.105, ROOF.TH + 0.06), 0.13, { bevel: 0.045, seg: 4 });
    add(roof, b, butter, { p: [sgn * (ROOF_LEN / 2 + 0.03), 0, 0] });
  }
  const tiles = [];                                     // [matrix, colour]
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), O = new THREE.Vector3(), M = new THREE.Matrix4(), J = new THREE.Matrix4();
  const greens = [0xb8d69b, 0xb8d69b, 0xc3dea6, 0xaccd90, 0xbfd9a9, 0xb2d199];
  // `up` points up the slope and `n` away from it; the lower lip kicks out over the row below
  function layTile(pos, up, n, sx = 1, sy = 1) {
    Y.copy(up).normalize(); Z.copy(n).normalize(); X.crossVectors(Y, Z);
    O.copy(pos).addScaledVector(Z, 0.028);
    M.makeBasis(X, Y, Z).setPosition(O);
    J.makeRotationFromEuler(new THREE.Euler(-0.17 + R(-0.02, 0.02), R(-0.025, 0.025), R(-0.028, 0.028)));
    M.multiply(J).scale(new THREE.Vector3(sx * R(0.97, 1.01), sy * R(0.97, 1.03), R(0.94, 1.08)));
    tiles.push([M.clone(), swatch(greens[Math.floor(R(greens.length))], 1.34).multiplyScalar(R(0.96, 1.04))]);
  }
  {
    const span = ROOF_LEN - 0.12, cols = 12, cw = span / cols, pitch = 0.335, rows = Math.floor((ROOF.length - 0.15 - 0.2) / pitch);
    for (const side of [1, -1]) for (let r = 0; r <= rows; r++) {
      const p = ROOF.at(ROOF.length + 0.1 - 0.25 - r * pitch);
      const up = new THREE.Vector3(0, -p.ty, -p.tz * side), n = new THREE.Vector3(0, p.tz, -p.ty * side);
      const put = (x, sx) => layTile(new THREE.Vector3(x, WALL + p.y, p.z * side), up, n, sx);
      if (r % 2) { for (let c = 1; c < cols; c++) put(-span / 2 + c * cw, 1); put(-span / 2 + cw * 0.25, 0.5); put(span / 2 - cw * 0.25, 0.5); } else for (let c = 0; c < cols; c++) put(-span / 2 + (c + 0.5) * cw, 1);
    }
    // ridge: a row of fat rounded caps
    const capGeo = new THREE.CapsuleGeometry(0.165, 0.24, 6, 18); capGeo.rotateZ(Math.PI / 2);
    const nCaps = 12;
    for (let i = 0; i < nCaps; i++) add(roof, capGeo, satin(i % 2 ? 0xc3dea6 : 0xaccd90), { p: [-ROOF_LEN / 2 + 0.2 + (i * (ROOF_LEN - 0.4)) / (nCaps - 1), ROOF.ridge + 0.03, 0], s: [1, 0.95, 1.12] });
    for (const sgn of [-1, 1]) add(roof, ball(0.17, 22, 16), butter, { p: [sgn * (ROOF_LEN / 2 + 0.05), ROOF.ridge + 0.14, 0] });
  }

  /* ── Dormer ───────────────────────────────────────────────────────────── */
  {
    const dx = -0.42, faceZ = 1.36, base = ROOF.topAt(faceZ) - 0.12, w = 1.02, h = 1.06, rr = w / 2, cy = h - rr;
    const dm = group(roof, [dx, base, 0]);
    const body = slab(cutShape(archPts(w, h, 0, 0), []), 1.2, { bevel: 0.03 }); body.translate(0, 0, faceZ - 1.2);
    add(dm, body, vanilla);
    // barrel roof: an arched shell with its own trim and tiles
    const arc = (ro, ri, a0, a1, n = 26) => { const o = [], i2 = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; o.push([Math.cos(a) * ro, cy + Math.sin(a) * ro]); i2.push([Math.cos(a) * ri, cy + Math.sin(a) * ri]); } return [...o, ...i2.reverse()]; };
    const a0 = -0.24, a1 = Math.PI + 0.24;
    const cap = slab(polyShape(arc(rr + 0.12, rr - 0.03, a0, a1)), 1.36, { bevel: 0.04 }); cap.translate(0, 0, faceZ + 0.13 - 1.36);
    add(dm, cap, satin(0xa3c486));
    const trim = slab(polyShape(arc(rr + 0.2, rr - 0.045, a0 - 0.03, a1 + 0.03)), 0.12, { bevel: 0.045, seg: 4 }); trim.translate(0, 0, faceZ + 0.08);
    add(dm, trim, butter);
    const ro = rr + 0.12;
    for (const side of [1, -1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const a = Math.PI / 2 - side * (1.42 - r * 0.52), z = faceZ - 0.12 - c * 0.36 - (r % 2) * 0.18;
      const n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), up = new THREE.Vector3(-Math.sin(a) * side, Math.cos(a) * side, 0);
      layTile(new THREE.Vector3(dx + Math.cos(a) * ro, WALL + base + cy + Math.sin(a) * ro, z), up, n, 0.88, 0.78);
    }
    const capGeo = new THREE.CapsuleGeometry(0.085, 0.2, 5, 14); capGeo.rotateX(Math.PI / 2);
    for (let c = 0; c < 4; c++) add(dm, capGeo, satin(c % 2 ? 0xc3dea6 : 0xaccd90), { p: [0, cy + ro + 0.05, faceZ - 0.06 - c * 0.3] });
    add(dm, ball(0.095), butter, { p: [0, cy + ro + 0.09, faceZ + 0.15] });
    const win = group(dm, [0, 0.36, faceZ + 0.02]);
    add(win, glass(archPts(0.46, 0.52)), pane, { p: [0, 0, 0.012], cast: false, receive: false });
    add(win, ring(archPts(0.6, 0.66, 0, -0.07), archPts(0.44, 0.5, 0, 0.01).reverse(), 0.12, 0.035), white, { p: [0, 0, 0.02] });
    add(win, rbox(0.035, 0.5, 0.05, 0.016), white, { p: [0, 0.25, 0.035] }); add(win, rbox(0.44, 0.035, 0.05, 0.016), white, { p: [0, 0.24, 0.035] });
    flowerBox(dm, 0.62, [0, 0.235, faceZ + 0.12], R, { color: CLAY.pink, scale: 0.86 });
  }

  /* All tiles in one instanced draw */
  {
    const inst = new THREE.InstancedMesh(scallopTile(0.405, 0.5, 0.09, Q.mobile ? 2 : 3), satin(0xffffff, { glow: 0, rough: 0.95, bumpScale: 0.3 }).clone(), tiles.length);
    inst.material.emissive.copy(swatch(CLAY.sage, 1.4)); inst.material.emissiveIntensity = 0.09;
    tiles.forEach(([m, c], i) => { inst.setMatrixAt(i, m); inst.setColorAt(i, c); });
    inst.castShadow = inst.receiveShadow = true;
    g.add(inst);
  }

  /* ── Chimney ──────────────────────────────────────────────────────────── */
  const CH = [1.4, WALL + ROOF.ridge + 0.42, -0.42];
  add(shell, rbox(0.52, 1.5, 0.52, 0.11, 5), vanilla, { p: [CH[0], CH[1] - 0.75, CH[2]] });
  add(shell, rbox(0.6, 0.1, 0.6, 0.045, 4), butter, { p: [CH[0], CH[1] - 0.2, CH[2]] });
  add(shell, rbox(0.7, 0.17, 0.7, 0.08, 5), pink, { p: [CH[0], CH[1] + 0.02, CH[2]] });
  add(shell, turned([[0.09, 0], [0.12, 0.02], [0.115, 0.1], [0.14, 0.15], [0.13, 0.18], [0.08, 0.17], [0.07, 0.06]], 20), peach, { p: [CH[0], CH[1] + 0.09, CH[2]] });
  {
    const tex = TX.glowTexture(64), puffs = [];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd8d2ee, transparent: true, opacity: 0, depthWrite: false }));
      g.add(s); puffs.push([s, i / 6]);
    }
    const place = (t) => {
      for (const [s, ph] of puffs) {
        const k = (t * 0.07 + ph) % 1;
        s.position.set(CH[0] + Math.sin(k * 5 + ph * 9) * 0.18 + k * 0.6, CH[1] + 0.3 + k * 2.1, CH[2] + Math.cos(k * 4 + ph * 5) * 0.12);
        s.scale.setScalar(0.34 + k * 0.95);
        s.material.opacity = Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - k) * 0.2;
      }
    };
    place(3);
    updaters.push((t, dt, calm) => { if (!calm) place(t); });
  }

  /* ── Porch ────────────────────────────────────────────────────────────── */
  const DECK = 0.24, PZ = 3.12;                         // deck height, front edge
  {
    const cz = (D / 2 + PZ) / 2, dz = PZ - D / 2 + 0.1;
    add(shell, rbox(W + 0.06, DECK - 0.03, dz, 0.08, 5), peach, { p: [0, (DECK - 0.03) / 2, cz] });
    const n = 11, bw = (W - 0.04) / n;
    for (let i = 0; i < n; i++) add(shell, rbox(bw - 0.018, 0.055, dz - 0.06, 0.024), satin(i % 2 ? 0xfbe3c4 : 0xf8dab8), { p: [-W / 2 + 0.02 + bw * (i + 0.5), DECK - 0.028, cz] });
    add(shell, rbox(1.22, 0.16, 0.46, 0.065, 5), satin(0xfbe3c4), { p: [DOOR_X, 0.08, PZ + 0.2] });
    add(shell, rbox(1.42, 0.08, 0.46, 0.036, 4), satin(0xf8dab8), { p: [DOOR_X, 0.04, PZ + 0.52] });
    add(shell, rbox(0.72, 0.022, 0.4, 0.01), satin(CLAY.lavender), { p: [DOOR_X, DECK + 0.008, D / 2 + 0.34] });          // doormat
  }

  /* Striped awning, each stripe its own bowed strip of clay with a scalloped hem */
  {
    const AW = 1.98, depth = 1.18, drop = 0.4, n = 9, sw = AW / n, y0 = F + 2.13;
    const f = group(shell, [DOOR_X, y0, D / 2 + 0.03]);
    const top = [], P1 = [0.72, -0.05];
    for (let i = 0; i <= 16; i++) { const t = i / 16, a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; top.push([b * P1[0] + c * depth, b * P1[1] - c * drop]); }
    const under = top.map(([z, y], i) => { const q = top[Math.min(16, i + 1)], o = top[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]); return [z + ((q[1] - o[1]) / l) * 0.055, y - ((q[0] - o[0]) / l) * 0.055]; });
    const strip = alongX([...top.slice().reverse(), ...under], sw + 0.004, { bevel: 0.018, seg: 2 });
    const hem = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; hem.push([Math.cos(a) * sw / 2, -0.07 + Math.sin(a) * sw / 2]); }
    const flap = slab(polyShape([[-sw / 2, 0.03], ...hem, [sw / 2, 0.03]]), 0.05, { bevel: 0.02 });
    for (let i = 0; i < n; i++) {
      const m = i % 2 ? white : pink, x = -AW / 2 + sw * (i + 0.5);
      add(f, strip, m, { p: [x, 0, 0] });
      add(f, flap, m, { p: [x, -drop + 0.0, depth - 0.045] });
    }
    add(f, rbox(AW + 0.1, 0.09, 0.09, 0.04, 4), butter, { p: [0, 0.0, 0.02] });
    for (const s of [-1, 1]) {
      const h = y0 - drop - DECK - 0.02;
      add(f, rod(0.05, h, 14), white, { p: [s * (AW / 2 - 0.09), DECK - y0, depth - 0.16] });
      add(f, turned([[0, 0], [0.085, 0.005], [0.095, 0.05], [0.06, 0.1], [0.05, 0.12]], 16), butter, { p: [s * (AW / 2 - 0.09), DECK - y0, depth - 0.16] });
    }
  }

  /* Rounded white fence with a gap for the steps */
  {
    const picket = slab(polyShape(archPts(0.095, 0.38)), 0.05, { bevel: 0.02, seg: 2, curve: 6 }); picket.translate(0, 0, -0.025);
    const fz = PZ - 0.1, sx = W / 2 - 0.08;
    const run = (f, a, b) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), n = Math.max(1, Math.round(len / 0.165));
      for (let i = 1; i < n; i++) add(f, picket, white, { p: [a[0] + (dx * i) / n, 0.03, a[1] + (dz * i) / n], r: [0, ry, 0] });
      for (const y of [0.13, 0.27]) add(f, rbox(len, 0.045, 0.035, 0.016), white, { p: [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2], r: [0, ry, 0] });
    };
    const newel = (f, x, z) => { add(f, rod(0.055, 0.44, 14), white, { p: [x, 0, z] }); add(f, ball(0.062), butter, { p: [x, 0.47, z] }); };
    const a = DOOR_X - 0.7, b = DOOR_X + 0.7;
    const L = group(shell, [0, DECK, 0]), Rr = group(shell, [0, DECK, 0]);
    run(L, [-sx, fz], [a, fz]); run(L, [-sx, D / 2 + 0.2], [-sx, fz]); newel(L, -sx, fz); newel(L, a, fz); newel(L, -sx, D / 2 + 0.2);
    run(Rr, [b, fz], [sx, fz]); run(Rr, [sx, D / 2 + 0.2], [sx, fz]); newel(Rr, sx, fz); newel(Rr, b, fz); newel(Rr, sx, D / 2 + 0.2);
  }

  /* Two tiny chairs and a tea table */
  {
    const c1 = group(shell, [-1.62, DECK, 2.46]), c2 = group(shell, [-0.5, DECK, 2.46]), t = group(shell, [-1.06, DECK, 2.6]);
    chair(c1, [0, 0, 0], 0.4, CLAY.pink); chair(c2, [0, 0, 0], -0.4, CLAY.lavender);
    add(t, turned([[0, 0.4], [0.19, 0.398], [0.215, 0.375], [0.19, 0.35], [0.05, 0.335], [0.032, 0.2], [0.04, 0.08], [0.12, 0.03], [0.125, 0], [0, 0]], 26, 40), white);
    add(t, turned([[0, 0], [0.04, 0.002], [0.055, 0.05], [0.05, 0.1], [0.035, 0.09], [0, 0.085]], 16), satin(CLAY.peach), { p: [0, 0.4, 0] });
    for (let i = 0; i < 3; i++) { const a = i * 2.1; add(t, rod(0.007, 0.09, 6), satin(CLAY.leafDeep), { p: [Math.cos(a) * 0.02, 0.47, Math.sin(a) * 0.02] }); bloom(t, PETALS[i], [Math.cos(a) * 0.045, 0.56 + i * 0.012, Math.sin(a) * 0.045], { size: 0.75, tilt: [0.5, a, 0] }); }
  }

  /* Topiaries either side of the steps */
  {
    const a = group(shell, [DOOR_X - 0.92, 0, PZ + 0.34]), b = group(shell, [DOOR_X + 0.92, 0, PZ + 0.34]);
    topiary(a, [0, 0, 0], CLAY.lavender, CLAY.pink, 5); topiary(b, [0, 0, 0], CLAY.butter, CLAY.white, 8);
  }

  /* ── The hall, as far as it shows through the open door ───────────────── */
  {
    const z = -0.35, w = 1.9, hall = group(shell, [DOOR_X - 0.1, F, 0]);
    add(hall, new THREE.PlaneGeometry(w, D / 2 - T - z), clay(0xffffff, { map: TX.woodTexture({ base: '#dcae80', dark: '#a9764c', light: '#efcda0', planks: 6, seed: 12 }) }), { p: [0, 0.006, (D / 2 - T + z) / 2], r: [-Math.PI / 2, 0, 0], cast: false });
    const paper = TX.wallpaperTexture(); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(1, 1.15);
    const papered = clay(0xffffff, { map: paper, bumpScale: 0.15, emissive: 0xffc98c, emissiveIntensity: 0.14 });
    add(hall, new THREE.PlaneGeometry(w, H), papered, { p: [0, H / 2, z], cast: false });
    for (const s of [-1, 1]) add(hall, new THREE.PlaneGeometry(D / 2 - T - z, H), papered, { p: [s * w / 2, H / 2, (D / 2 - T + z) / 2], r: [0, -s * Math.PI / 2, 0], cast: false });
    add(hall, rbox(w, 0.06, D / 2 - T - z, 0.02), white, { p: [0, H - 0.05, (D / 2 - T + z) / 2], cast: false });
    add(hall, rbox(w, 0.6, 0.05, 0.02), white, { p: [0, 0.3, z + 0.02], cast: false }); add(hall, rbox(w, 0.06, 0.08, 0.026), peach, { p: [0, 0.62, z + 0.035], cast: false });
    // a small table with a lamp left on
    add(hall, turned([[0, 0.63], [0.23, 0.628], [0.25, 0.6], [0.23, 0.57], [0.06, 0.55], [0.045, 0.3], [0.06, 0.1], [0.17, 0.04], [0.18, 0], [0, 0]], 28, 44), peach, { p: [0.2, 0, z + 0.32] });
    add(hall, turned([[0, 0], [0.085, 0.005], [0.105, 0.08], [0.05, 0.17], [0.02, 0.2], [0.018, 0.34]], 20), white, { p: [0.2, 0.63, z + 0.32] });
    add(hall, turned([[0.21, 0], [0.2, 0.05], [0.14, 0.2], [0.1, 0.27]], 24), reading, { p: [0.2, 0.9, z + 0.32], cast: false });
  }

  mergeStatic(shell);
  contact(g, W + 2.4, D + 2.6, { p: [0, 0, 0.1], strength: 0.75 });
  contact(g, W + 1.4, 2.6, { p: [0, 0, 2.9], strength: 0.6 });

  const hit = hitBox(g, W + 0.5, WALL + ROOF.ridge + 0.2, D + 1.7, [0, (WALL + ROOF.ridge) / 2, 0.65]);

  const home = new THREE.PointLight(0xffca8e, 1.7, 9, 2);                                 // the porch lamp
  home.position.set(DOOR_X - 0.42, F + 1.26, D / 2 + 0.78);
  g.add(home);
  world.parts.homeLight = home;

  let ajar = 0;
  const PANE = [new THREE.Color(0.62, 0.86, 1.35), pane.color.clone()];                  // sky in the glass by day, lamplight by night
  function setLamp(k) {
    home.intensity = 1.7 * lerp(0.12, 1, k);
    pane.color.lerpColors(PANE[0], PANE[1], k); porch.emissiveIntensity = lerp(0.35, 1.5, k); reading.emissiveIntensity = lerp(0.6, 1.05, k);
  }
  /* 0 shut, 1 wide open. */
  function setDoor(k) {
    if (k === ajar) return;
    ajar = k; leaf.rotation.y = -k * 1.65;
    if (world.parts.key) world.parts.key.shadow.needsUpdate = true;
  }

  const eave = ROOF.eave, ex = ROOF_LEN / 2 - 0.02;
  return {
    group: g, hit, setDoor, setLamp, get door() { return ajar; },
    eave: { x: ex, y: WALL + eave.y - 0.07, z: eave.z + 0.14 },
    knock: new THREE.Vector3(DOOR_X, F + 0.42, D / 2 + 0.3), steps: new THREE.Vector3(DOOR_X, 0, PZ + 0.95),
    look: new THREE.Vector3(DOOR_X, F + 0.95, D / 2 - 1.2), doorstep: new THREE.Vector3(DOOR_X - 0.06, F + 1.06, D / 2 + 1.05),      // someone about to walk in
    entry: { x: DOOR_X, wall: D / 2, porch: 3.12 },
    /* How high the floor is at a point of the ground plan: the hall, the sill, the porch and its two steps. */
    tread(x, z) { if (z < D / 2 - T - 0.04) return F + 0.006; if (z < D / 2 + 0.07) return F + 0.05; if (z < 3.17) return 0.245; if (Math.abs(x - DOOR_X) > 0.72) return 0; return z < 3.55 ? 0.16 : z < 3.87 ? 0.08 : 0; },
    chimney: new THREE.Vector3(CH[0], CH[1] + 0.4, CH[2]), height: WALL + ROOF.ridge,
  };
}
