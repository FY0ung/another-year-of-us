// The kitchen beside the living room: its cabinets, what stands on them, and the fridge with the lychees.
// js/house.js places it against the living room's left-hand wall, lights it, and opens the door.
//
// Local space, as in the other rooms: x runs across the view, the far wall is at z = BACK, nothing is built behind the
// camera. The door is in the right-hand wall. Sizes come from the two of them: hands at 0.45, elbows at 0.6, eyes at 1.2, 1.62 tall.
import * as THREE from 'three';
import * as TX from './textures.js';
import { clamp, lerp, mulberry32, smooth } from './util.js';
import {
  CLAY, satin, lit, swatch, add, group, contact, mergeStatic, rbox, cyl, ball, rod, turned, slab, tube, puff,
  polyShape, cutShape, roundRectPts, archPts, horseshoePts, heartPts, soften,
} from './kit.js';
import * as F from './furniture.js';
import { KITCHEN, FRIDGE } from './life-places.js';

const { sin, cos, PI, max } = Math;
const ROSE = 0xf3bcc8, BLUSH = 0xfbe0df, MINT = 0xbfe2d3, STONE = 0xfff4e6;
const TOP = 0.62, DEEP = 0.56;                                // the counter: how high and how deep

/* ── Lychees ──────────────────────────────────────────────────────────────── */
export const LYCHEE = 0.056;                                  // about half a hand
/* The shell: a ball covered in small blunt points, pink at their tips and darker in between. `cut`: only what is below this height, for a half-peeled one. */
function shell(detail, cut = Infinity) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, n = 74, knobs = Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r]; });
  const v = new THREE.Vector3(), c = new THREE.Color(), deep = swatch(0xb8344f, 1.1), tip = swatch(0xf0657f, 1.1), colour = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let a = -1; for (const [x, y, z] of knobs) a = max(a, v.x * x + v.y * y + v.z * z);
    const k = 1 - smooth(0, 0.021, 1 - a); v.multiplyScalar((0.94 + 0.10 * k) * (1 - 0.03 * v.y)); v.y *= 1.04; p.setXYZ(i, v.x, v.y, v.z); c.lerpColors(deep, tip, smooth(0.1, 0.9, k)); colour.push(c.r, c.g, c.b);
  }
  let out = g; out.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  if (cut < Infinity) { const keep = [], col = [], a = out.attributes; for (let f = 0; f < p.count; f += 3) { const x = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3; if (y > cut + 0.13 * sin(x * 9)) continue; for (let i = f; i < f + 3; i++) { keep.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i)); } } out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); }
  return soften(out, 2.6);                                     // smooth all over: no facets
}
/* A heap in something round of radius r: where each one lies. */
function heap(r, n, seed) {
  const rnd = mulberry32(seed), R = LYCHEE * 0.97, out = [];
  for (let level = 0; out.length < n && level < 4; level++) { const across = r - R - level * R * 1.05; if (across < 0) break; const rings = across < R ? [0] : [across, max(0, across - 2 * R)]; for (const q of rings) { const m = q < R * 0.6 ? 1 : Math.floor(2 * PI * q / (2.02 * R)); for (let i = 0; i < m && out.length < n; i++) { const a = (i + level * 0.5) / m * 2 * PI + level; out.push([cos(a) * q, R + level * R * 1.45, sin(a) * q, rnd() * 6, rnd() * 6]); } } }
  return out;
}

/* ── Drawn surfaces ───────────────────────────────────────────────────────── */
const paint = (w, h, draw, repeat) => { const [c, x] = TX.makeCanvas(w, h); draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
const wallArt = () => paint(256, 256, (x) => { x.fillStyle = '#fff1e4'; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(246,200,204,.34)'; for (const a of [0, 128]) x.fillRect(a + 20, 0, 44, 256); x.fillStyle = 'rgba(232,160,172,.55)'; for (const [a, b] of [[106, 40], [234, 104], [106, 168], [234, 232]]) { x.beginPath(); for (const [u, v] of [[-5, -3], [5, -3], [0, 5]]) x.arc(a + u, b + v, 5.2, 0, 7); x.fill(); } }, [1.1, 1.1]);
const floorArt = () => paint(256, 256, (x) => { const r = mulberry32(4); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#f9dcd8' : '#fff3e4'; x.fillRect(i * 64, j * 64, 64, 64); x.fillStyle = `rgba(196,140,130,${0.03 + r() * 0.05})`; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = 'rgba(214,170,158,.5)'; x.lineWidth = 2; x.strokeRect(i * 64, j * 64, 64, 64); } }, [0.72, 0.72]);
const tileArt = () => paint(256, 256, (x) => { x.fillStyle = '#f3d3d0'; x.fillRect(0, 0, 256, 256); const r = mulberry32(9); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { x.fillStyle = ['#fffaf2', '#fff3ec', '#fdebe7'][(r() * 3) | 0]; x.beginPath(); x.roundRect(i * 128 + (j % 2) * 64 + 3, j * 64 + 3, 122, 58, 9); x.fill(); } }, [2.1, 2.1]);

/* ── The room ─────────────────────────────────────────────────────────────── */
/* `T` is the workshop shared with the other rooms in js/house.js. Returns the fridge and what has to change with the light. */
export function* buildKitchen(room, T) {
  yield; const { keep, wallOf, footing, wainscot, arched, flat, pool, shade, art, door: D } = T, { half: X, back: B, near: N, h: H } = KITCHEN;
  yield; const white = satin(CLAY.white, { glow: 0.14 }), rose = satin(ROSE, { glow: 0.12 }), blush = satin(BLUSH, { glow: 0.13 }), stone = satin(STONE, { glow: 0.15, rough: 0.7 }), mint = satin(MINT, { glow: 0.12 }), oak = F.oak(), gold = F.gold(), dark = satin(0x8b6a70, { glow: 0.1 });
  yield; const std = (map, o = {}) => keep(new THREE.MeshStandardMaterial({ map: keep(map), roughness: 0.95, ...o }));
  yield; const wall = std(wallArt()), floor = std(floorArt(), { roughness: 0.8, side: THREE.DoubleSide }), tiles = std(tileArt(), { roughness: 0.6 });
  yield; const glass = keep(new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.15, transparent: true, opacity: 0.34, depthWrite: false })), ember = keep(lit(0xffb877, 1));
  yield; const drape = keep(new THREE.MeshStandardMaterial({ color: 0xffe3df, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.9, emissive: 0xffe0d4, emissiveIntensity: 0.12 }));
  yield; const trim = { panel: blush, rail: white, skirt: white };

  /* Walls, floor and ceiling */
  yield; const far = group(room, [0, 0, B]), left = group(room, [-X, 0, 0], PI / 2), right = group(room, [X, 0, 0], -PI / 2), VIEW = { x: 0.34, y: 1.1, w: 1.1, h: 1.08 };
  yield; add(far, wallOf([[-X, 0], [X, 0], [X, H], [-X, H]], [archPts(VIEW.w, VIEW.h, VIEW.x, VIEW.y)]), wall, { cast: false });
  yield; add(left, wallOf([[-N, 0], [-B, 0], [-B, H], [-N, H]], []), wall, { cast: false }); add(right, wallOf([...footing(B, N, D), [N, H], [B, H]], []), wall, { cast: false });
  yield; wainscot(left, -N, -B, [], 0.72, trim); wainscot(right, B, N, [[D.x - D.w / 2 - 0.12, D.x + D.w / 2 + 0.12]], 0.72, trim);
  yield; add(room, flat(new THREE.ShapeGeometry(polyShape([[-X, -N], [X + 0.1, -N], [X + 0.1, -B], [-X, -B]]))), floor, { cast: false });
  yield; add(room, flat(slab(polyShape([[-X, -N], [X, -N], [X, -B], [-X, -B]]), 0.1, { bevel: 0.004, seg: 1 })), satin(0xffeedd, { glow: 0.16 }), { p: [0, H, 0], cast: false });
  yield; for (const z of [-1.0, 0.7, 2.4]) add(room, rbox(X * 2, 0.15, 0.15, 0.045, 3), F.honey(), { p: [0, H - 0.05, z], cast: false });
  yield; add(far, rbox(X * 2, 0.1, 0.09, 0.032), white, { p: [0, H - 0.05, 0.035], cast: false }); for (const [w, s] of [[left, -1], [right, 1]]) add(w, rbox(N - B, 0.1, 0.09, 0.032), white, { p: [s * (N + B) / 2, H - 0.05, 0.035], cast: false });
  yield; for (const s of [-1, 1]) add(room, rbox(0.1, H, 0.1, 0.035), white, { p: [s * (X - 0.02), H / 2, B + 0.02], cast: false });
  yield; arched(far, VIEW.x, VIEW.y, VIEW.w, VIEW.h, { sheer: drape, rail: white, reach: 0.9 });
  yield; { // soft shade in the corners
    yield; const e = 0.004, k = 0.55, i = 0.012, s = (...q) => T.shadeStrip(room, ...q);
    s([-X, e, B], [X, e, B], [X, e, B + k + 0.35], [-X, e, B + k + 0.35]); s([-X, H, B + i], [X, H, B + i], [X, H - k, B + i], [-X, H - k, B + i]);
    yield; for (const q of [-1, 1]) { s([q * X, e, B], [q * X, e, N], [q * (X - k), e, N], [q * (X - k), e, B]); s([q * (X - i), H, B], [q * (X - i), H, N], [q * (X - i), H - k, N], [q * (X - i), H - k, B]); s([q * (X - i), 0.76, B], [q * (X - i), H, B], [q * (X - i), H, B + k], [q * (X - i), 0.76, B + k]); }
  }

  /* The counter along the far wall: cupboards, the stove, the sink under the window */
  yield; const run = group(room, [0, 0, B + DEEP / 2 + 0.02]), FRONT = DEEP / 2, STOVE = -1.1, SINK = VIEW.x, END = X - 0.06, START = -1.56;
  /* A drawer or a cupboard door, with its knob. */
  const face = (parent, x, y, w, h, z = FRONT, knob = [0, h / 2 - 0.055]) => { add(parent, rbox(w - 0.03, h - 0.03, 0.035, 0.016), rose, { p: [x, y, z] }); add(parent, rbox(w - 0.115, h - 0.115, 0.016, 0.007, 2), blush, { p: [x, y, z + 0.019], cast: false }); add(parent, ball(0.022, 14, 10), gold, { p: [x + knob[0], y + knob[1], z + 0.045] }); };
  yield; for (const [a, b] of [[START, STOVE - 0.37], [STOVE + 0.37, END]]) { const w = b - a, m = (a + b) / 2; if (w < 0.12) { add(run, rbox(w, TOP - 0.05, DEEP - 0.03, 0.015), rose, { p: [m, (TOP - 0.05) / 2, 0] }); continue; } add(run, rbox(w, TOP - 0.13, DEEP - 0.03, 0.02), rose, { p: [m, (TOP - 0.13) / 2 + 0.08, 0] }); add(run, rbox(w, 0.09, DEEP - 0.1, 0.01), white, { p: [m, 0.045, -0.02] }); }
  yield; for (const [a, b, kind] of [[STOVE + 0.38, SINK - 0.38, 'drawers'], [SINK + 0.38, 1.32, 'drawers'], [1.32, 1.95, 'door'], [1.95, END, 'door']]) { const w = b - a, m = (a + b) / 2; if (kind === 'drawers') for (let i = 0; i < 2; i++) face(run, m, 0.2 + i * 0.24, w, 0.24, FRONT, [0, 0]); else face(run, m, 0.32, w, 0.47, FRONT, [-w / 2 + 0.09, 0.14]); }
  yield; for (const s of [-1, 1]) face(run, SINK + s * 0.18, 0.22, 0.36, 0.27, FRONT, [-s * 0.11, 0.05]);
  yield; for (const [a, b] of [[START, STOVE - 0.365], [STOVE + 0.365, SINK - 0.33], [SINK + 0.33, END]]) add(run, rbox(b - a, 0.055, DEEP + 0.05, 0.022, 4), stone, { p: [(a + b) / 2, TOP - 0.027, 0.018] });
  yield; add(far, new THREE.PlaneGeometry(X * 2 - 0.1, 0.44), tiles, { p: [0, TOP + 0.2, 0.014], cast: false }); add(far, rbox(X * 2 - 0.1, 0.035, 0.03, 0.012), white, { p: [0, TOP + 0.43, 0.014], cast: false });
  yield; { // a deep white sink with a round front, and a golden tap
    yield; const s = group(run, [SINK, TOP, 0]); for (const e of [-1, 1]) add(s, rbox(0.06, 0.25, DEEP + 0.05, 0.026, 4), white, { p: [e * 0.305, -0.1, 0.03] }); add(s, rbox(0.66, 0.25, 0.065, 0.03, 4), white, { p: [0, -0.1, FRONT + 0.035] }); add(s, rbox(0.66, 0.25, 0.09, 0.02), white, { p: [0, -0.1, -FRONT + 0.05] });
    yield; add(s, rbox(0.56, 0.02, 0.46, 0.008), satin(0xe6eef0, { glow: 0.1 }), { p: [0, -0.2, 0.02], cast: false }); add(s, cyl(0.03, 0.03, 0.012, 18), gold, { p: [0, -0.187, 0.02], cast: false });
    yield; add(s, cyl(0.032, 0.038, 0.035, 18), gold, { p: [0, 0.035, -0.2] }); add(s, tube([[0, 0.04, -0.2], [0, 0.22, -0.2], [0, 0.29, -0.14], [0, 0.27, -0.06], [0, 0.22, -0.05]], 0.015, 26, 10), gold); for (const e of [-1, 1]) { add(s, cyl(0.02, 0.024, 0.03, 14), gold, { p: [e * 0.12, 0.035, -0.2] }); add(s, ball(0.026, 14, 10), e < 0 ? rose : mint, { p: [e * 0.12, 0.066, -0.2] }); }
  }
  yield; { // the stove: two rings, four knobs, and an oven with something warm in it
    yield; const s = group(run, [STOVE, 0, 0.012]); add(s, rbox(0.72, TOP - 0.03, DEEP, 0.045, 4), white, { p: [0, (TOP - 0.03) / 2 + 0.02, 0] }); add(s, rbox(0.735, 0.04, DEEP + 0.045, 0.018), stone, { p: [0, TOP - 0.005, 0.01] });
    yield; add(s, slab(cutShape(roundRectPts(0.56, 0.3, 0.06), [roundRectPts(0.4, 0.17, 0.05).reverse()]), 0.04, { bevel: 0.016 }), rose, { p: [0, 0.255, FRONT - 0.008] }); add(s, new THREE.PlaneGeometry(0.44, 0.21), ember, { p: [0, 0.255, FRONT + 0.006], cast: false, receive: false }); add(s, tube([[-0.2, 0.425, FRONT + 0.01], [-0.19, 0.425, FRONT + 0.05], [0.19, 0.425, FRONT + 0.05], [0.2, 0.425, FRONT + 0.01]], 0.013, 24, 8), gold); add(s, slab(polyShape(heartPts(0.1)), 0.02, { bevel: 0.008, seg: 2 }), dark, { p: [0, 0.24, FRONT + 0.008], cast: false });
    yield; for (let i = 0; i < 4; i++) add(s, cyl(0.024, 0.027, 0.03, 16), i % 2 ? mint : rose, { p: [(i - 1.5) * 0.14, 0.505, FRONT + 0.014], r: [PI / 2, 0, 0], cast: false });
    yield; for (const e of [-1, 1]) { add(s, cyl(0.125, 0.13, 0.014, 26), dark, { p: [e * 0.17, TOP + 0.02, 0] }); add(s, new THREE.TorusGeometry(0.085, 0.009, 8, 26), stone, { p: [e * 0.17, TOP + 0.029, 0], r: [PI / 2, 0, 0], cast: false }); }
    yield; { const p = group(s, [-0.17, TOP + 0.03, 0]); add(p, turned([[0, 0], [0.1, 0.002], [0.118, 0.03], [0.118, 0.13], [0.124, 0.138], [0, 0.138]], 28), mint); add(p, turned([[0.122, 0.138], [0.1, 0.165], [0.03, 0.18], [0, 0.182]], 28), mint); add(p, ball(0.021, 14, 10), gold, { p: [0, 0.198, 0] }); for (const e of [-1, 1]) add(p, new THREE.TorusGeometry(0.026, 0.009, 8, 16), mint, { p: [e * 0.13, 0.1, 0] }); }
    yield; F.teapot(s, [0.17, TOP + 0.03, 0], 0.5, CLAY.pink, CLAY.white);
    // the hood above it
    yield; const h = slab(polyShape([[-0.42, 0], [0.42, 0], [0.42, 0.07], [0.2, 0.42], [-0.2, 0.42], [-0.42, 0.07]]), 0.42, { bevel: 0.035, seg: 4 }); add(far, h, blush, { p: [STOVE, 1.55, 0.01] }); add(far, rbox(0.38, H - 1.95, 0.34, 0.03), blush, { p: [STOVE, (H + 1.95) / 2, 0.19] }); add(far, rbox(0.88, 0.05, 0.46, 0.02), oak, { p: [STOVE, 1.56, 0.23] }); add(far, slab(polyShape(heartPts(0.15)), 0.03, { bevel: 0.012, seg: 3 }), white, { p: [STOVE, 1.76, 0.425], cast: false });
  }
  yield; { // on the counter: coffee, the blender, and a jar of wooden spoons
    yield; const y = TOP + 0.001, c = group(run, [1.16, y, -0.03], -0.1);
    yield; add(c, rbox(0.3, 0.05, 0.32, 0.022), white, { p: [0, 0.025, 0] }); add(c, rbox(0.29, 0.34, 0.15, 0.045, 4), rose, { p: [0, 0.2, -0.085] }); add(c, rbox(0.3, 0.13, 0.31, 0.05, 4), rose, { p: [0, 0.335, 0] }); add(c, turned([[0, 0.05], [0.08, 0.045], [0.11, 0.0], [0, 0]], 24), gold, { p: [0, 0.4, 0] }); add(c, cyl(0.036, 0.03, 0.05, 18), gold, { p: [0, 0.255, 0.055] }); add(c, rod(0.014, 0.12, 10), oak, { p: [0, 0.25, 0.08], r: [PI / 2, 0, 0] }); for (const e of [-1, 0, 1]) add(c, ball(0.015, 12, 8), e ? white : ember, { p: [e * 0.065, 0.35, 0.156], cast: false });
    F.cup(c, [0, 0.05, 0.06], CLAY.white, 0.6);
    yield; const b = group(run, [1.62, y, 0]); add(b, turned([[0, 0], [0.095, 0.002], [0.1, 0.03], [0.072, 0.13], [0, 0.135]], 26), mint); add(b, cyl(0.017, 0.017, 0.016, 14), gold, { p: [0, 0.06, 0.09], r: [PI / 2 - 0.25, 0, 0], cast: false });
    yield; add(b, turned([[0, 0.14], [0.05, 0.142], [0.062, 0.23], [0.066, 0.27], [0, 0.272]], 24), satin(0xf7a9b8, { glow: 0.16 }), { cast: false }); add(b, turned([[0.056, 0.135], [0.076, 0.25], [0.088, 0.39]], 26), glass, { cast: false }); add(b, turned([[0, 0.43], [0.03, 0.428], [0.034, 0.41], [0.09, 0.405], [0.092, 0.385], [0, 0.383]], 26), mint); add(b, tube([[0.078, 0.34, 0], [0.13, 0.33, 0], [0.13, 0.21, 0], [0.068, 0.2, 0]], 0.011, 20, 8), mint);
    yield; const j = group(run, [-0.36, y, -0.08]); add(j, turned([[0, 0], [0.06, 0.002], [0.068, 0.03], [0.062, 0.14], [0.07, 0.155], [0.055, 0.15], [0, 0.13]], 24), blush); for (const [x, z, r] of [[-0.02, 0, 0.16], [0.02, 0.01, -0.12], [0, -0.02, 0.02]]) { const w = group(j, [x, 0.08, z]); w.rotation.set(0.05, 0, r); add(w, rod(0.009, 0.2, 8), oak); add(w, ball(0.026, 14, 10), oak, { p: [0, 0.21, 0], s: [1, 1.35, 0.5] }); }
    F.posy(run, [2.32, y, -0.06], { r: 0.075, seed: 14, pot: CLAY.white, flower: CLAY.pink });
  }

  /* Open shelves, with the good cups */
  yield; const jar = (parent, x, colour, k = 1) => { const g = group(parent, [x, 0, 0]); g.scale.setScalar(k); add(g, turned([[0, 0.004], [0.05, 0.006], [0.054, 0.03], [0.054, 0.1], [0, 0.102]], 22), satin(colour, { glow: 0.14 }), { cast: false }); add(g, turned([[0, 0], [0.058, 0.002], [0.062, 0.02], [0.062, 0.13], [0.05, 0.145]], 22), glass, { cast: false }); add(g, cyl(0.053, 0.053, 0.028, 20), oak, { p: [0, 0.157, 0] }); };
  const plate = (parent, x, r, m) => { const g = group(parent, [x, r - 0.004, -0.06]); g.rotation.x = PI / 2 - 0.2; add(g, turned([[0, 0.008], [r * 0.6, 0.008], [r, 0.022], [r, 0.014], [r * 0.6, 0], [0, 0]], 30), m); };
  yield; for (const [i, y] of [1.24, 1.62].entries()) {
    yield; const s = group(far, [1.83, y, 0.14]); add(s, rbox(1.3, 0.04, 0.25, 0.016), oak); for (const e of [-1, 1]) add(s, tube([[e * 0.5, -0.02, 0.07], [e * 0.5, -0.05, 0.02], [e * 0.5, -0.14, -0.11]], 0.012, 12, 8), gold, { cast: false });
    yield; const on = group(s, [0, 0.02, 0]);
    if (i) { plate(on, -0.46, 0.13, blush); plate(on, -0.22, 0.11, mint); jar(on, 0.06, 0xd9a877); jar(on, 0.22, 0xf7b7c0, 0.86); F.posy(on, [0.48, 0, 0], { r: 0.066, seed: 33, flower: CLAY.butter, pot: MINT }); }
    else { F.cup(on, [-0.5, 0, 0], CLAY.pink, 0.7); F.cup(on, [-0.28, 0, 0.01], CLAY.lavender, 0.5); F.cup(on, [-0.06, 0, 0], CLAY.butter, 0.8); jar(on, 0.2, 0xfff0d8); jar(on, 0.36, 0xc8dca6, 0.9); jar(on, 0.52, 0xe9a7b6, 0.96); }
  }

  /* The island: soft at every corner, with room to walk all round it */
  yield; { const { x, z, w, d, h } = KITCHEN.island, g = group(room, [x, 0, z]);
    yield; add(g, flat(slab(polyShape(roundRectPts(w - 0.14, d - 0.14, 0.2, 0, 0, 9)), 0.07, { bevel: 0.012 })), white, { p: [0, 0, 0] }); add(g, flat(slab(polyShape(roundRectPts(w - 0.08, d - 0.08, 0.24, 0, 0, 9)), h - 0.1, { bevel: 0.03, seg: 4 })), rose, { p: [0, 0.05, 0] }); add(g, flat(slab(polyShape(roundRectPts(w, d, 0.28, 0, 0, 10)), 0.06, { bevel: 0.026, seg: 4 })), stone, { p: [0, h - 0.06, 0] });
    yield; for (const s of [-1, 0, 1]) { add(g, rbox(0.36, h - 0.2, 0.022, 0.01), blush, { p: [s * 0.38, h / 2, d / 2 - 0.036], cast: false }); add(g, slab(polyShape(heartPts(0.1)), 0.016, { bevel: 0.007, seg: 2 }), white, { p: [s * 0.38, h / 2, d / 2 - 0.028], cast: false }); }
    // a strawberry cake under way, a board, and flowers
    yield; const c = group(g, [0.36, h, 0.0]); add(c, turned([[0, 0.1], [0.16, 0.1], [0.172, 0.112], [0.165, 0.092], [0.03, 0.08], [0.026, 0.03], [0.08, 0.008], [0.08, 0], [0, 0]], 32), white); add(c, cyl(0.125, 0.125, 0.07, 32), satin(0xffe2b8, { glow: 0.14 }), { p: [0, 0.147, 0] }); add(c, turned([[0, 0.23], [0.1, 0.228], [0.13, 0.212], [0.134, 0.18], [0.126, 0.172], [0, 0.172]], 32), white); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; add(c, turned([[0, 0.05], [0.014, 0.036], [0.022, 0.014], [0.012, 0], [0, 0]], 14), satin(0xf0718a, { glow: 0.14 }), { p: [cos(a) * 0.085, 0.226, sin(a) * 0.085] }); }
    yield; const b = group(g, [-0.3, h, 0.06], 0.25); add(b, flat(slab(polyShape(roundRectPts(0.4, 0.24, 0.05)), 0.024, { bevel: 0.01 })), oak); add(b, puff(0.055, 4, 3, 0.05), satin(0xf6c76f, { glow: 0.14 }), { p: [-0.07, 0.075, 0] }); add(b, puff(0.05, 7, 3, 0.05), satin(0xf2a38e, { glow: 0.14 }), { p: [0.05, 0.07, 0.03] });
    F.posy(g, [0.0, h, -0.18], { r: 0.07, seed: 19, pot: CLAY.lavender, flower: CLAY.white }); contact(g, w + 0.5, d + 0.55, { strength: 0.42 });
    for (const s of [-1, 1]) F.lantern(room, [x + s * 0.42, H - 0.01, z], shade, 0.52, 0.17);
  }

  /* Along the left-hand wall: a low larder with baskets, and something green on it */
  yield; { const c = F.bookcase(room, [-X + 0.19, 0, 0.42], PI / 2, { w: 1.24, h: 0.78, d: 0.32, shelves: 2, mat: white, back: blush, fill: (s, i, w) => { if (i) { F.cup(s, [0.12, 0, 0.03], CLAY.lavender, 1); F.cup(s, [0.32, 0, 0.03], CLAY.pink, 1); const on = group(s, [0, 0, 0.02]); jar(on, w * 0.58, 0xf4cf8f); jar(on, w * 0.74, 0xd99a9f, 0.92); jar(on, w * 0.9, 0xfff0d8); } else { F.basket(s, [0.22, 0, 0.01], { r: 0.14, h: 0.17, fill: CLAY.butter }); F.basket(s, [0.58, 0, 0.01], { r: 0.14, h: 0.17, fill: CLAY.sage }); F.pile(s, [w - 0.2, 0, 0.02], [CLAY.pink, CLAY.sage, CLAY.butter], 0.1, 0.24); } } });
    yield; F.plant(c, [-0.36, 0.805, 0], { r: 0.095, h: 0.14, tall: 0.36, n: 9, seed: 28, pot: CLAY.peach }); F.teapot(c, [0.08, 0.805, 0.02], 0.3, 0xcfe6da, CLAY.white); F.posy(c, [0.42, 0.805, 0.02], { r: 0.07, seed: 5, flower: CLAY.lavender });
    yield; F.picture(left, [-0.1, 1.56, 0.02], art, 6, { w: 0.38, h: 0.42 }); F.picture(left, [-0.68, 1.62, 0.02], art, 0, { w: 0.34, h: 0.34 }); F.picture(right, [0.62, 1.55, 0.02], art, 5, { w: 0.36, h: 0.4 });
  }
  yield; F.plant(room, [2.34, 0, 0.62], { r: 0.15, h: 0.24, tall: 0.62, n: 12, seed: 37, stand: true, pot: CLAY.peach });
  yield; { const [c, x] = TX.makeCanvas(256, 128); x.fillStyle = '#fbe6df'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#f2b6c0'; for (let i = 0; i < 16; i++) x.fillRect(i * 16, 0, 8, 128); x.fillStyle = '#fff6ea'; x.fillRect(0, 22, 256, 84); x.fillStyle = '#f0a9b6'; for (let i = 0; i < 6; i++) { x.beginPath(); heartPts(26, 22 + i * 43, -64).forEach(([a, b], n) => (n ? x.lineTo(a, -b) : x.moveTo(a, -b))); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(room, rbox(1.5, 0.016, 0.62, 0.007), satin(ROSE, { bumpScale: 1 }), { p: [SINK, 0.009, -1.62], cast: false }); add(room, flat(new THREE.PlaneGeometry(1.44, 0.56).rotateX(0)), std(t, { roughness: 1 }), { p: [SINK, 0.0185, -1.62], cast: false }); }

  /* ── The fridge ─────────────────────────────────────────────────────────── */
  /* Its door is hinged on the left and swings towards the viewer, so nothing is in front of what is inside. */
  yield; const { w: W, h: HIGH, d: DEPTH } = FRIDGE, fridge = group(room, [FRIDGE.x, 0, FRIDGE.z]), LOW = 0.6, UPPER = HIGH - LOW - 0.085, IN = W - 0.15, mid = LOW + UPPER / 2, HALF = DEPTH / 2;
  yield; const liner = keep(new THREE.MeshStandardMaterial({ color: 0xfafdff, roughness: 0.8, emissive: 0xfff2dc, emissiveIntensity: 0.1 })), ledge = keep(new THREE.MeshStandardMaterial({ color: 0xe9f5f3, roughness: 0.4, emissive: 0xfff6e6, emissiveIntensity: 0.1 })), bulb = keep(new THREE.MeshBasicMaterial({ color: 0xfff3da }));
  yield; { const body = slab(cutShape(roundRectPts(W, HIGH - 0.05, 0.15, 0, (HIGH - 0.05) / 2 + 0.05, 9), [roundRectPts(IN, UPPER, 0.06, 0, mid).reverse()]), DEPTH - 0.06, { bevel: 0.03, seg: 4 }); body.translate(0, 0, -HALF); add(fridge, body, mint); add(fridge, rbox(W - 0.1, HIGH - 0.16, 0.05, 0.02), mint, { p: [0, HIGH / 2 + 0.03, -HALF + 0.03] }); }
  yield; { const lining = slab(cutShape(roundRectPts(IN + 0.01, UPPER + 0.01, 0.06, 0, mid), [roundRectPts(IN - 0.03, UPPER - 0.03, 0.045, 0, mid).reverse()]), DEPTH - 0.13, { bevel: 0.006, seg: 1 }); lining.translate(0, 0, -HALF + 0.055); add(fridge, lining, liner, { cast: false }); add(fridge, new THREE.PlaneGeometry(IN, UPPER), liner, { p: [0, mid, -HALF + 0.06], cast: false }); }
  yield; for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) add(fridge, cyl(0.035, 0.028, 0.07, 14), gold, { p: [s * (W / 2 - 0.13), 0.035, z] });
  yield; add(fridge, rbox(W - 0.05, LOW - 0.15, 0.075, 0.035, 4), mint, { p: [0, (LOW - 0.15) / 2 + 0.11, HALF - 0.03] }); add(fridge, tube([[-0.2, 0.44, HALF + 0.005], [-0.19, 0.44, HALF + 0.05], [0.19, 0.44, HALF + 0.05], [0.2, 0.44, HALF + 0.005]], 0.017, 24, 8), white);
  yield; const floorAt = LOW + 0.02, SHELF = [floorAt, floorAt + 0.4, floorAt + 0.8]; for (const y of SHELF.slice(1)) { add(fridge, rbox(IN - 0.04, 0.018, 0.47, 0.007), ledge, { p: [0, y - 0.009, -0.03], cast: false }); add(fridge, rbox(IN - 0.04, 0.03, 0.016, 0.007), white, { p: [0, y - 0.006, 0.21], cast: false }); }
  yield; add(fridge, rbox(0.34, 0.022, 0.08, 0.01), bulb, { p: [0, LOW + UPPER - 0.03, 0.12], cast: false, receive: false });
  // what is in it. The lychees have the middle shelf, where everyone's eyes are
  yield; const hull = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, emissive: 0xd8405c, emissiveIntensity: 0.07, side: THREE.DoubleSide })), flesh = keep(new THREE.MeshStandardMaterial({ color: 0xfffaf4, roughness: 0.22, emissive: 0xffeee4, emissiveIntensity: 0.16 })), whole = keep(shell(7)); yield; const half = keep(shell(7, 0.02)), leaf = satin(CLAY.leafDeep), twig = satin(0x9a6f52);
  const BOWL = [-0.165, SHELF[1], 0.0], BASKET = [0.18, SHELF[0], 0.0], DISH = [0.235, SHELF[1], 0.03];
  yield; add(fridge, turned([[0.06, 0], [0.085, 0.004], [0.15, 0.05], [0.196, 0.118], [0.203, 0.118], [0.19, 0.11], [0.14, 0.05], [0, 0.03]], 36), rose, { p: BOWL }); add(fridge, new THREE.TorusGeometry(0.2, 0.008, 8, 40), white, { p: [BOWL[0], BOWL[1] + 0.118, BOWL[2]], r: [PI / 2, 0, 0], cast: false });
  yield; F.basket(fridge, BASKET, { r: 0.165, h: 0.13, fill: null });
  yield; add(fridge, turned([[0, 0.012], [0.1, 0.012], [0.142, 0.032], [0.145, 0.026], [0.1, 0], [0, 0]], 32), white, { p: DISH });
  yield; const lying = [...heap(0.175, 24, 3).map(([x, y, z, a, b]) => [BOWL[0] + x, BOWL[1] + 0.055 + y, BOWL[2] + z, a, b]), ...heap(0.15, 15, 8).map(([x, y, z, a, b]) => [BASKET[0] + x, BASKET[1] + 0.06 + y, BASKET[2] + z, a, b]), [DISH[0] - 0.06, DISH[1] + LYCHEE + 0.012, DISH[2] - 0.05, 1, 2]];
  yield; const many = new THREE.InstancedMesh(whole, hull, lying.length), m4 = new THREE.Matrix4(), turn = new THREE.Quaternion(), e3 = new THREE.Euler(); lying.forEach(([x, y, z, a, b], i) => many.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y, z), turn.setFromEuler(e3.set(a, b, a * 0.7)), new THREE.Vector3().setScalar(LYCHEE * (0.95 + 0.1 * sin(a * 5)))))); many.castShadow = many.receiveShadow = true; many.userData.keep = true; many.computeBoundingSphere(); fridge.add(many);
  yield; for (const [x, z] of [[0.045, -0.05], [-0.02, 0.055], [0.085, 0.035]]) { add(fridge, ball(LYCHEE * 0.95, 26, 18), flesh, { p: [DISH[0] + x, DISH[1] + LYCHEE + 0.008, DISH[2] + z], s: [1, 1.05, 1] }); add(fridge, cyl(0.007, 0.01, 0.008, 10), satin(0xe9cdb8), { p: [DISH[0] + x, DISH[1] + LYCHEE * 2.03 + 0.008, DISH[2] + z], cast: false }); }
  yield; { const o = group(fridge, [0.36, SHELF[1] + LYCHEE, 0.135]); o.rotation.set(0.35, 0.3, 0.1); add(o, half, hull, { s: LYCHEE }).userData.keep = true; add(o, ball(LYCHEE * 0.9, 26, 18), flesh, { p: [0, 0.006, 0] }); }                       // one half out of its shell
  yield; for (const [[x, y, z], n] of [[BOWL, 3], [BASKET, 3]]) for (let i = 0; i < n; i++) { const a = i * 2.3 + 0.5, g = group(fridge, [x + cos(a) * 0.09, y + 0.2, z + sin(a) * 0.07], -a); add(g, tube([[0, 0, 0], [0.03, 0.03, 0], [0.07, 0.035, 0.01]], 0.0045, 10, 6), twig, { cast: false }); for (const s of [-1, 1]) add(g, ball(1, 14, 8), leaf, { p: [0.095, 0.036, s * 0.02], s: [0.05, 0.006, 0.02], r: [0, s * 0.5, 0.1], cast: false }); }
  yield; { // and a few ordinary things, to keep them company
    const top = SHELF[2]; for (const x of [-0.28, -0.16]) { add(fridge, turned([[0, 0], [0.045, 0.002], [0.048, 0.02], [0.048, 0.12], [0.024, 0.165], [0.024, 0.2], [0, 0.2]], 20), white, { p: [x, top, 0.02] }); add(fridge, cyl(0.027, 0.027, 0.022, 16), x < -0.2 ? rose : mint, { p: [x, top + 0.205, 0.02] }); }
    yield; const c = group(fridge, [0.06, top, 0]); add(c, rbox(0.17, 0.09, 0.13, 0.016), satin(0xffe2b8, { glow: 0.14 }), { p: [0, 0.046, 0] }); add(c, rbox(0.175, 0.03, 0.135, 0.014), white, { p: [0, 0.1, 0] }); add(c, turned([[0, 0.045], [0.014, 0.03], [0.02, 0.01], [0, 0]], 12), satin(0xf0718a, { glow: 0.14 }), { p: [0.03, 0.112, 0] });
    jar(group(fridge, [0.27, top, 0]), 0, 0xf4cf8f, 1.1); add(fridge, puff(0.1, 12, 4, 0.16), satin(0xbcd99a, { glow: 0.13 }), { p: [-0.25, SHELF[0] + 0.085, 0], s: [1, 0.85, 1] });
  }
  // the door, with its own small shelves
  yield; const swing = group(fridge, [-W / 2 + 0.03, 0, HALF - 0.035]), slabDoor = group(swing, [W / 2 - 0.03, 0, 0]); swing.userData.keep = true;
  yield; { const d = slab(polyShape(roundRectPts(W - 0.04, UPPER + 0.06, 0.12, 0, mid, 9)), 0.085, { bevel: 0.036, seg: 4 }); add(slabDoor, d, mint); add(slabDoor, slab(polyShape(roundRectPts(IN - 0.05, UPPER - 0.06, 0.05, 0, mid)), 0.02, { bevel: 0.006, seg: 1 }), liner, { p: [0, 0, -0.014], cast: false }); }
  yield; for (const y of [SHELF[0] + 0.06, SHELF[1] + 0.06]) { add(slabDoor, rbox(IN - 0.12, 0.02, 0.1, 0.008), ledge, { p: [0, y, -0.06], cast: false }); add(slabDoor, rbox(IN - 0.12, 0.06, 0.014, 0.006), ledge, { p: [0, y + 0.035, -0.105], cast: false }); for (const [x, c, h] of [[-0.24, 0xf7b7c0, 0.17], [-0.08, 0xfbe0a8, 0.13], [0.1, 0xcfe6b8, 0.18], [0.24, 0xe3d3f6, 0.14]]) { add(slabDoor, rod(0.034, h, 14), satin(c), { p: [x, y + 0.01, -0.06], cast: false }); add(slabDoor, cyl(0.02, 0.022, 0.022, 12), white, { p: [x, y + h + 0.012, -0.06], cast: false }); } }
  yield; { // its handle at the height of their hands, and what is pinned to it: a heart, a note, and a lychee, so nobody forgets
    const at = W / 2 - 0.11; add(slabDoor, tube([[at, 0.72, 0.08], [at, 0.73, 0.13], [at, 1.02, 0.13], [at, 1.03, 0.08]], 0.018, 26, 10), white); add(slabDoor, slab(polyShape(heartPts(0.1)), 0.018, { bevel: 0.008, seg: 2 }), rose, { p: [-0.24, 1.52, 0.082], cast: false }); add(slabDoor, rbox(0.17, 0.2, 0.006, 0.002, 1), satin(0xfff6dd, { glow: 0.16 }), { p: [0.02, 1.43, 0.088], r: [0, 0, -0.06], cast: false }); for (const i of [0, 1, 2]) add(slabDoor, rbox(0.11 - i * 0.02, 0.008, 0.004, 0.001, 1), satin(0xd9a8a8), { p: [0.015, 1.46 - i * 0.03, 0.092], r: [0, 0, -0.06], cast: false });
    const o = group(slabDoor, [0.02, 1.54, 0.088]); add(o, cyl(0.026, 0.026, 0.014, 18), satin(0xe0506c), { r: [PI / 2, 0, 0], cast: false }); add(o, ball(1, 10, 8), leaf, { p: [0.018, 0.026, 0], s: [0.018, 0.009, 0.006], r: [0, 0, 0.5], cast: false });
  }
  yield; mergeStatic(slabDoor); contact(fridge, W + 0.45, DEPTH + 0.5, { strength: 0.42 });
  yield; const glowing = pool(fridge, [0, mid, 0.16], 1.7, 1, 0xfff0d2, 1, true);

  /* One to hold: it is lifted out of the bowl when somebody takes it. */
  yield; const treat = new THREE.Mesh(whole, hull); treat.scale.setScalar(LYCHEE); treat.visible = false; treat.castShadow = true;
  yield; pool(room, [KITCHEN.island.x, 2.12, KITCHEN.island.z], 2.2, 0.75); pool(room, [STOVE, 0.3, B + DEEP + 0.14], 0.7, 0.8, 0xff9d5c, 0.5);

  let open = 0;
  return {
    fridge: {
      group: fridge, treat, size: LYCHEE, look: fridge.localToWorld(new THREE.Vector3(BOWL[0], BOWL[1] + 0.2, 0.1)), from: new THREE.Vector3(BOWL[0], BOWL[1] + 0.24, BOWL[2] + 0.08), inside: new THREE.Vector3(0, mid, 0.2), front: { w: W - 0.04, h: UPPER + 0.06, y: mid }, slabDoor,
      get open() { return open; },
      /* 0 shut, 1 open. It may go a little too far, and come back. */
      set(k) { open = k; swing.rotation.y = -k * 1.66; const l = clamp(k * 2.4, 0, 1); liner.emissiveIntensity = lerp(0.03, 0.13, l); ledge.emissiveIntensity = lerp(0.03, 0.12, l); bulb.color.set(0xfff3da).multiplyScalar(lerp(0.3, 1.1, l)); glowing.material.opacity = 0.05 * l; },
    },
    light(k, d) { ember.emissiveIntensity = lerp(1.25, 0.8, d); drape.emissiveIntensity = lerp(0.05, 0.3, d); },
  };
}
