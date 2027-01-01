// The gaming room behind the green door: what it is made of and where everything stands.
// js/house.js places it against the living room's far wall, lights it, and opens the door.
//
// Local space, as in the other rooms: x runs across the view, the far wall is at z = BACK, nothing is built behind the
// camera. The green door is in the left-hand wall. Every picture on a screen or a wall here is drawn below.
import * as THREE from 'three';
import * as TX from './textures.js';
import { lerp } from './util.js';
import {
  CLAY, satin, lit, add, group, contact, mergeStatic, rbox, cyl, ball, rod, turned, slab, tube, puff,
  polyShape, cutShape, roundRectPts, archPts, horseshoePts, heartPts,
} from './kit.js';
import * as F from './furniture.js';
import { GAMER } from './life-places.js';

const { sin, cos, PI } = Math;
export const DEN = { x: 2.7, back: -2.7, near: 5.4, h: 2.75 };                // half width, far wall, how far the side walls run, ceiling
const LILAC = 0xd9ccf5, MIST = 0xf4edff, SKY = 0xb9cdf3, PLUM = 0x54467c;
const css = (c) => '#' + c.toString(16).padStart(6, '0');

/* ── Shapes ───────────────────────────────────────────────────────────────── */
/* A soft five-pointed star, one point up. */
export const starPts = (r, cx = 0, cy = 0, n = 40, inner = 0.52) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * PI * 2, k = r * (inner + (1 - inner) * Math.pow((1 + cos(5 * a)) / 2, 1.35));
  return [cx - sin(a) * k, cy + cos(a) * k];
});
const moonPts = (r, n = 22) => [
  ...Array.from({ length: n + 1 }, (_, i) => { const a = 0.878 + (i / n) * (PI * 2 - 1.756); return [cos(a) * r, sin(a) * r]; }),
  ...Array.from({ length: n - 1 }, (_, i) => { const a = -1.295 - ((i + 1) / n) * (PI * 2 - 2.59); return [r * (0.42 + 0.8 * cos(a)), r * 0.8 * sin(a)]; }),
];

/* A star stuffed like a cushion: fullest in the middle, soft to the very edge. */
function puffStar(r, deep) {
  const N = 60, M = 9, rim = starPts(r, 0, 0, N, 0.56), v = [], ix = [];
  for (const s of [1, -1]) { const at = v.length / 3; for (let j = 0; j <= M; j++) { const t = sin(j / M * PI / 2); for (const [x, y] of rim) v.push(x * t, y * t, s * deep * Math.pow(1 - t * t, 0.55)); } for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = at + j * N + i, b = at + j * N + (i + 1) % N, c = a + N, d = b + N; s > 0 ? ix.push(a, c, d, a, d, b) : ix.push(a, d, c, a, b, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(v.flatMap((_, i) => (i % 3 ? [] : [v[i] / r / 2 + 0.5, v[i + 1] / r / 2 + 0.5])), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* ── Drawn pictures ───────────────────────────────────────────────────────── */
const texture = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
function pen(x) {
  const path = (pts, cx, cy) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(cx + a, cy - b) : x.moveTo(cx + a, cy - b))); x.closePath(); };
  const P = {
    fill(c, a = 1) { x.globalAlpha = a; x.fillStyle = c; return P; },
    disc(cx, cy, r, c, a = 1) { P.fill(c, a); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.globalAlpha = 1; },
    star(cx, cy, r, c, a = 1) { P.fill(c, a); path(starPts(r, 0, 0, 30), cx, cy); x.fill(); x.globalAlpha = 1; },
    heart(cx, cy, s, c, a = 1) { P.fill(c, a); path(heartPts(s), cx, cy); x.fill(); x.globalAlpha = 1; },
    moon(cx, cy, r, c, a = 1) { P.fill(c, a); path(moonPts(r), cx, cy); x.fill(); x.globalAlpha = 1; },
    box(a, b, w, h, r, c, k = 1) { P.fill(c, k); x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); x.globalAlpha = 1; },
    down(a, b, w, h, ...stops) { const g = x.createLinearGradient(0, b, 0, b + h); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); x.fillStyle = g; x.fillRect(a, b, w, h); },
    cloud(cx, cy, s, c, a = 1) { P.fill(c, a); x.beginPath(); for (const [u, v, r] of [[-0.9, 0, 0.42], [-0.35, -0.3, 0.55], [0.35, -0.2, 0.5], [0.9, 0.02, 0.38]]) { x.moveTo(cx + u * s + r * s, cy + v * s); x.arc(cx + u * s, cy + v * s, r * s, 0, 7); } x.rect(cx - 0.9 * s, cy - 0.05 * s, 1.8 * s, 0.45 * s); x.fill(); x.globalAlpha = 1; },
    hills(a, w, y, amp, f, ph, to, c) { P.fill(c); x.beginPath(); x.moveTo(a, to); for (let i = 0; i <= w; i += 8) x.lineTo(a + i, y - sin(i * f + ph) * amp); x.lineTo(a + w, to); x.fill(); },
    /* the little round hoppers who live in all the games here */
    hopper(cx, cy, s, c, ears = true) {
      P.fill(c); x.beginPath(); x.ellipse(cx, cy, s, s * 0.88, 0, 0, 7); if (ears) { x.ellipse(cx - s * 0.42, cy - s * 1.15, s * 0.22, s * 0.6, -0.16, 0, 7); x.ellipse(cx + s * 0.42, cy - s * 1.15, s * 0.22, s * 0.6, 0.16, 0, 7); } x.fill();
      for (const k of [-1, 1]) { P.disc(cx + k * s * 0.34, cy - s * 0.08, s * 0.1, '#4a3a63'); P.disc(cx + k * s * 0.56, cy + s * 0.16, s * 0.13, '#f08fb0', 0.7); }
    },
    text(s, cx, cy, px, c, family = '"Nunito Sans", sans-serif') { P.fill(c); x.font = `800 ${px}px ${family}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, cx, cy); },
  };
  return P;
}

/* Everything that glows on a screen, on one sheet: [x, y, w, h] of each picture. */
const SCREEN = { game: [0, 0, 1024, 576], quest: [0, 576, 512, 336], map: [512, 576, 512, 336], arcade: [0, 912, 368, 368], sign: [368, 912, 656, 184], tiny: [368, 1096, 328, 184] };
function screenSheet() {
  const [c, x] = TX.makeCanvas(1024, 1280), P = pen(x);
  const tile = ([a, b, w, h], draw) => { x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.translate(a, b); draw(w, h); x.restore(); };
  tile(SCREEN.game, (w, h) => {                                                // two hoppers on an island in the evening
    P.down(0, 0, w, h, '#5c5bb5', '#a987d8', '#f3a8cb', '#ffd9c0');
    for (let i = 0; i < 46; i++) P.disc((i * 197) % w, (i * 83) % 260, 1.5 + (i % 3), '#fff6df', 0.8);
    P.disc(806, 128, 66, '#fff0c9'); P.disc(806, 128, 92, '#fff0c9', 0.18); P.disc(786, 112, 12, '#f3d9a8', 0.7); P.disc(828, 146, 17, '#f3d9a8', 0.7);
    P.cloud(180, 190, 58, '#ffe6f1', 0.75); P.cloud(610, 236, 46, '#ffe6f1', 0.6); P.cloud(960, 270, 60, '#ffe6f1', 0.6);
    P.hills(0, w, 430, 34, 0.008, 1, h, '#9c83cf'); P.hills(0, w, 474, 26, 0.012, 3, h, '#8172c1');
    const island = (cx, cy, r) => { P.fill('#a7805f'); x.beginPath(); x.moveTo(cx - r, cy); x.quadraticCurveTo(cx - r * 0.5, cy + r * 0.75, cx, cy + r * 0.8); x.quadraticCurveTo(cx + r * 0.5, cy + r * 0.7, cx + r, cy); x.fill(); P.box(cx - r * 1.06, cy - 20, r * 2.12, 38, 19, '#a5d58c'); P.box(cx - r, cy - 20, r * 2, 14, 7, '#c6eba6'); };
    island(470, 430, 170); island(160, 356, 92); island(812, 366, 104);
    P.hopper(428, 380, 34, '#fff7ee'); P.hopper(516, 384, 30, '#f7b9cf'); P.heart(474, 306, 34, '#ff86ab');
    P.fill('#c98f6a'); x.fillRect(150, 268, 16, 70); P.disc(158, 246, 44, '#f7b2cb'); P.disc(128, 268, 28, '#f9c5d8'); P.disc(190, 266, 28, '#f39dbd');
    for (const [a, b] of [[270, 300], [320, 262], [374, 250], [650, 300], [700, 268], [760, 262]]) P.star(a, b, 17, '#ffe08a');
    for (let i = 0; i < 4; i++) P.heart(58 + i * 50, 48, 40, i < 3 ? '#ff7fa6' : '#ffffff', i < 3 ? 1 : 0.4);
    P.box(w - 176, 24, 146, 50, 25, '#3f3a7c', 0.55); P.star(w - 144, 49, 16, '#ffe08a'); P.text('x 27', w - 84, 50, 27, '#fff6e6');
  });
  tile(SCREEN.quest, (w, h) => {                                               // a bag of finds
    P.down(0, 0, w, h, '#8f83d8', '#d9a0cf'); P.box(20, 18, w - 40, 52, 26, '#6c5fb8'); P.text('OUR LITTLE QUESTS', w / 2, 45, 25, '#fffaf0');
    for (let i = 0; i < 8; i++) { const a = 34 + (i % 4) * 113, b = 86 + Math.floor(i / 4) * 116; P.box(a, b, 102, 102, 24, '#e3d6fb', 0.62); const m = [a + 51, b + 52]; [() => P.star(...m, 34, '#ffd47c'), () => P.heart(...m, 58, '#ff9dbb'), () => P.moon(...m, 32, '#fff0c4'), () => P.hopper(m[0], m[1] + 14, 24, '#f7b9cf'), () => P.cloud(m[0], m[1] + 6, 28, '#a9ccf2'), () => { P.disc(m[0], m[1], 26, '#a7d8b0'); P.disc(m[0] - 8, m[1] - 8, 8, '#dff3e0'); }, () => { P.box(m[0] - 30, m[1] - 18, 60, 38, 18, '#9fb4ee'); P.disc(m[0] - 13, m[1], 7, '#fff'); P.disc(m[0] + 13, m[1], 7, '#ffc3d6'); }, () => P.star(...m, 34, '#fff4d2')][i](); }
  });
  tile(SCREEN.map, (w, h) => {                                                 // the way between two planets
    P.down(0, 0, w, h, '#454290', '#8072c6'); for (let i = 0; i < 40; i++) P.disc((i * 131) % w, (i * 71) % h, 1 + (i % 3), '#fff6df', 0.75);
    x.strokeStyle = '#ffd9ea'; x.lineWidth = 5; x.setLineDash([4, 15]); x.lineCap = 'round'; x.beginPath(); x.moveTo(104, 236); x.bezierCurveTo(180, 90, 300, 300, 402, 108); x.stroke(); x.setLineDash([]);
    P.disc(104, 236, 44, '#f7a9c4'); P.disc(92, 224, 12, '#fbd0de'); P.disc(402, 108, 50, '#9fc7f5'); P.disc(416, 122, 15, '#cfe4fb'); x.strokeStyle = '#ffe3a6'; x.lineWidth = 8; x.beginPath(); x.ellipse(402, 108, 78, 20, -0.35, 0, 7); x.stroke();
    P.heart(250, 186, 32, '#ff9dbb'); P.star(330, 262, 15, '#ffe08a'); P.star(196, 76, 12, '#ffe08a'); P.box(24, 20, 120, 38, 19, '#ffffff', 0.2); P.text('STAR MAP', 84, 40, 18, '#fff6e6');
  });
  tile(SCREEN.arcade, (w, h) => {
    P.down(0, 0, w, h, '#3f3a86', '#9c74c9', '#f6a9c6'); for (let i = 0; i < 26; i++) P.disc((i * 97) % w, (i * 61) % 220, 2 + (i % 2), '#fff6df', 0.8);
    P.hills(0, w, 300, 14, 0.03, 0, h, '#7a63b5'); P.star(w / 2, 118, 48, '#ffe08a'); P.hopper(110, 262, 30, '#fff7ee'); P.hopper(258, 262, 30, '#f7b9cf'); P.text('2 PLAYERS', w / 2, 196, 32, '#fff6e6'); P.text('READY', w / 2, 340, 25, '#ffe9b8');
  });
  tile(SCREEN.sign, (w, h) => { P.down(0, 0, w, h, '#ffd9ea', '#d9c6ff'); P.star(88, h / 2, 44, '#ffd47c'); P.star(w - 88, h / 2, 44, '#ffd47c'); P.text('STAR HOP', w / 2, h / 2 + 4, 78, '#7a5fb8'); });
  tile(SCREEN.tiny, (w, h) => { P.down(0, 0, w, h, '#bfe0fb', '#fde3ee'); P.hills(0, w, 140, 10, 0.04, 0, h, '#a5d58c'); P.hopper(w / 2, 112, 26, '#fff7ee'); P.heart(w / 2 + 62, 62, 30, '#ff9dbb'); });
  return texture(c);
}
/* Points a flat piece at one picture of a sheet. */
function crop(geo, [a, b, w, h], W, H) {
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox, p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (a + 2 + (w - 4) * (p.getX(i) - min.x) / (max.x - min.x)) / W, 1 - (b + 2 + (h - 4) * (1 - (p.getY(i) - min.y) / (max.y - min.y))) / H);
  return geo;
}

function posterSheet() {
  const [c, x] = TX.makeCanvas(1024, 384), P = pen(x);
  [
    () => { P.down(0, 0, 256, 384, '#6562bd', '#c79be0', '#ffd0dd'); P.disc(128, 150, 62, '#ffc7d6'); P.disc(110, 132, 14, '#ffe2ea'); x.strokeStyle = '#ffe3a6'; x.lineWidth = 12; x.beginPath(); x.ellipse(128, 150, 100, 26, -0.3, 0, 7); x.stroke(); P.fill('#ffc7d6'); x.beginPath(); x.arc(128, 150, 62, PI + 0.1, -0.7); x.fill(); for (const [a, b, r] of [[42, 52, 12], [214, 66, 9], [56, 250, 9], [206, 262, 13], [150, 300, 8]]) P.star(a, b, r, '#fff0c4'); P.text('OUR ORBIT', 128, 346, 25, '#5a4a92'); },
    () => { P.down(0, 0, 256, 384, '#ffe3ec', '#e8dcff'); P.box(38, 136, 180, 104, 50, '#a893e6'); P.box(74, 164, 16, 46, 6, '#fffaf4'); P.box(59, 179, 46, 16, 6, '#fffaf4'); for (const [a, b, k] of [[172, 164, '#ffd47c'], [190, 186, '#ff9dbb'], [154, 186, '#a9ccf2'], [172, 208, '#b7e0b0']]) P.disc(a, b, 10, k); P.heart(92, 84, 40, '#ff9dbb'); P.heart(160, 68, 54, '#ffb7cc'); P.text('PLAYER 1', 128, 290, 27, '#7a5fb8'); P.text('+ PLAYER 2', 128, 324, 27, '#e57a9f'); },
    () => { P.down(0, 0, 256, 384, '#a9ccf2', '#ffe6f1'); P.cloud(70, 90, 34, '#ffffff', 0.9); P.cloud(196, 140, 26, '#ffffff', 0.8); P.cloud(128, 290, 72, '#ffffff'); P.hopper(100, 226, 32, '#fff7ee'); P.hopper(164, 230, 28, '#f7b9cf'); P.star(128, 130, 26, '#ffd47c'); },
    () => { P.down(0, 0, 256, 384, '#474393', '#7d6cc4'); P.moon(128, 156, 78, '#ffe9b8'); for (let i = 0; i < 18; i++) P.star((i * 67 + 20) % 250, (i * 101 + 24) % 360, 4 + (i % 3) * 3, '#fff0c4', 0.9); P.hopper(150, 206, 24, '#f7b9cf'); P.text('GOOD NIGHT, STARS', 128, 338, 20, '#fff6e6'); },
  ].forEach((f, i) => { x.save(); x.beginPath(); x.rect(i * 256, 0, 256, 384); x.clip(); x.translate(i * 256, 0); f(); x.restore(); });
  return texture(c);
}
/* A sky painted on the walls: periwinkle at the top, pink at the bottom. It joins up with itself sideways. */
function wallArt() {
  const W = 1024, H = 512, [c, x] = TX.makeCanvas(W, H), P = pen(x), wrap = (f, a) => { for (const o of [-W, 0, W]) f(a + o); };
  P.down(0, 0, W, H, '#b4b6f8', '#cdbffa', '#ecc6f2', '#fdcfe3');
  for (const [a, b, s, k] of [[90, 330, 70, 0.4], [330, 372, 90, 0.42], [600, 340, 76, 0.38], [860, 380, 96, 0.42], [210, 236, 40, 0.28], [730, 220, 46, 0.28]]) wrap((q) => P.cloud(q, b, s, '#fff5fb', k), a);
  for (let i = 0; i < 44; i++) { const a = (i * 233) % W, b = 14 + (i * 127) % 330; wrap((q) => (i % 3 ? P.disc(q, b, 2.4, '#fffaf0', 0.8) : P.star(q, b, 7 + (i % 4) * 1.5, i % 2 ? '#fff3cf' : '#ffe3f0', 0.95)), a); }
  const t = texture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(1 / 5.4, 1 / DEN.h); t.offset.x = 0.5; return t;
}
function rugArt() {
  const S = 1024, h = S / 2, [c, x] = TX.makeCanvas(S, S), P = pen(x);
  P.disc(h, h, h, css(0xc4b4f0)); P.disc(h, h, h * 0.93, '#fff4fa'); P.disc(h, h, h * 0.9, css(0xd6caf8)); P.disc(h, h, h * 0.62, '#e4dbfc');
  for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; P.star(h + cos(a) * h * 0.76, h + sin(a) * h * 0.76, i % 2 ? 30 : 42, ['#fff4d2', '#fbc6da', '#b9d3f8'][i % 3]); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2 + 0.3; P.star(h + cos(a) * h * 0.44, h + sin(a) * h * 0.44, 24, ['#fbc6da', '#fff4d2', '#b9d3f8'][i % 3]); P.disc(h + cos(a + 0.42) * h * 0.52, h + sin(a + 0.42) * h * 0.52, 8, '#fffaf4'); }
  P.star(h, h, 128, '#fff4d2'); P.star(h, h, 84, '#fbd3e2');
  x.globalAlpha = 0.06; x.strokeStyle = '#4b3a78'; x.lineWidth = 2; for (let i = 2; i < 96; i++) { x.beginPath(); x.arc(h, h, i * h / 96, 0, 7); x.stroke(); }
  return texture(c);
}
function planetArt() {
  const [c, x] = TX.makeCanvas(256, 128), P = pen(x); P.down(0, 0, 256, 128, '#ffe3c8', '#ffb9cf', '#ffd6dc', '#d9a9ee', '#b69bf0');
  for (const [y, k, col] of [[34, 5, '#fff3df'], [58, 8, '#ff9fc0'], [78, 5, '#ffe6ee'], [96, 6, '#c08be4']]) { P.fill(col, 0.6); x.beginPath(); for (let i = 0; i <= 256; i += 8) x.lineTo(i, y + sin(i / 256 * PI * 4) * 3); for (let i = 256; i >= 0; i -= 8) x.lineTo(i, y + k + sin(i / 256 * PI * 4 + 0.5) * 3); x.fill(); }
  x.globalAlpha = 1; return texture(c);
}

/* ── Soft toys, all of our own ────────────────────────────────────────────── */
const small = ball(1, 20, 14), dot = ball(1, 8, 6);
function toy(parent, p, kind, { ry = 0, s = 1 } = {}) {
  const g = group(parent, p, ry); g.scale.setScalar(s);
  const fur = (c) => satin(c, { bumpScale: 0.9, glow: 0.14 }), put = (m, q, r, rot) => add(g, small, m, { p: q, s: r, r: rot });
  const face = (y, z, w = 0.036, k = 1) => { for (const e of [-1, 1]) { add(g, dot, satin(PLUM, { glow: 0 }), { p: [e * w, y, z], s: 0.0105 * k, cast: false }); add(g, dot, satin(0xf6a3bb), { p: [e * w * 1.75, y - 0.022 * k, z - 0.012], s: [0.016 * k, 0.011 * k, 0.007], cast: false }); } };
  const sitting = (m, pale) => { put(m, [0, 0.085, 0], [0.085, 0.092, 0.075]); put(pale, [0, 0.08, 0.03], [0.055, 0.062, 0.052]); put(m, [0, 0.215, 0.006], [0.094, 0.084, 0.082]); for (const e of [-1, 1]) { put(m, [e * 0.058, 0.03, 0.075], [0.034, 0.032, 0.046]); put(m, [e * 0.088, 0.105, 0.03], [0.026, 0.05, 0.028], [0, 0, e * 0.55]); } put(pale, [0, 0.193, 0.07], [0.034, 0.025, 0.022]); add(g, dot, satin(0xd98aa0), { p: [0, 0.202, 0.09], s: 0.009, cast: false }); face(0.222, 0.081); };
  switch (kind) {
    case 'bunny': { const m = fur(0xfff4ee), pale = fur(0xfbd3df); sitting(m, pale); for (const e of [-1, 1]) { put(m, [e * 0.044, 0.352, -0.008], [0.025, 0.085, 0.018], [0, 0, -e * 0.16]); put(pale, [e * 0.044, 0.352, 0.006], [0.014, 0.062, 0.01], [0, 0, -e * 0.16]); } break; }
    case 'bear': { const m = fur(0xecc4a0), pale = fur(0xfff0dc); sitting(m, pale); for (const e of [-1, 1]) { put(m, [e * 0.068, 0.29, 0], [0.033, 0.033, 0.02]); put(pale, [e * 0.068, 0.289, 0.012], [0.019, 0.019, 0.012]); } break; }
    case 'cat': { const m = fur(CLAY.lavender), pale = fur(0xf3ebff), ear = new THREE.ConeGeometry(1, 2, 14); sitting(m, pale); for (const e of [-1, 1]) add(g, ear, m, { p: [e * 0.058, 0.303, 0], s: [0.034, 0.034, 0.02], r: [0, 0, -e * 0.24] }); add(g, tube([[0.05, 0.03, -0.06], [0.13, 0.05, -0.04], [0.14, 0.13, -0.02]], 0.016, 12, 8), m); break; }
    case 'chick': { const m = fur(0xf9dc8e); put(m, [0, 0.105, 0], [0.108, 0.104, 0.1]); for (const e of [-1, 1]) put(m, [e * 0.104, 0.1, 0.005], [0.022, 0.05, 0.042], [0, 0, e * 0.4]); put(satin(0xf3a56c), [0, 0.115, 0.1], [0.02, 0.012, 0.018]); put(m, [0, 0.215, 0], [0.012, 0.028, 0.012]); face(0.136, 0.091); break; }
    case 'whale': { const m = fur(SKY), pale = fur(0xf5f8ff); put(m, [0, 0.105, 0], [0.17, 0.105, 0.115]); put(pale, [-0.012, 0.075, 0.018], [0.145, 0.07, 0.102]); put(m, [0.18, 0.16, 0], [0.05, 0.026, 0.026], [0, 0, 0.9]); for (const e of [-1, 1]) put(m, [0.225, 0.215, e * 0.034], [0.05, 0.018, 0.034], [0, e * 0.5, 0.3]); add(g, dot, satin(PLUM), { p: [-0.09, 0.122, 0.096], s: 0.012 }); add(g, dot, satin(0xf6a3bb), { p: [-0.062, 0.094, 0.107], s: [0.018, 0.012, 0.008] }); break; }
    case 'star': add(g, puffStar(0.16, 0.066), fur(0xf9dc8e), { p: [0, 0.128, 0], r: [-0.06, 0, 0] }); face(0.136, 0.062); break;
    case 'cloud': { const m = fur(0xfbf8ff); for (const [a, b, r] of [[-0.1, 0.07, 0.07], [-0.035, 0.11, 0.09], [0.05, 0.1, 0.082], [0.12, 0.062, 0.06], [0, 0.05, 0.075]]) put(m, [a, b, 0], [r, r, r * 0.8]); face(0.095, 0.07); break; }
    case 'shroom': { const m = fur(0xfff3e4), cap = fur(0xf3a9ba); put(m, [0, 0.075, 0], [0.068, 0.08, 0.064]); add(g, turned([[0, 0.12], [0.07, 0.105], [0.125, 0.045], [0.128, 0.01], [0.08, 0], [0, 0.012]], 24), cap, { p: [0, 0.108, 0] }); for (const [a, y] of [[0.3, 0.17], [1.5, 0.2], [2.8, 0.165], [-0.9, 0.19]]) put(m, [sin(a) * 0.092, y, cos(a) * 0.092], [0.02, 0.016, 0.016]); face(0.082, 0.06, 0.028); break; }
  }
  return g;
}

/* ── Furniture that belongs only here ─────────────────────────────────────── */
/* Swivels on its axle: GAMER in js/life-places.js says where that is, which way it is turned, and how high the seat is. Nothing sticks out under the front of it, where their feet hang. Everything that turns is in a group of its own;
   the foot stays where it is. The back leans well away, for the hair, and is narrow enough to come round without touching the desk. Returns swivel(k): 0 at rest, 1 at the desk. */
function gamingChair(parent) {
  const foot = group(parent, [GAMER.x, 0, GAMER.z]), body = satin(0xf5b6cb, { bumpScale: 0.35, glow: 0.14 }), pale = satin(0xfff3f6, { bumpScale: 0.45, glow: 0.14 }), lav = satin(0xc6b5ee, { glow: 0.14 }), white = satin(CLAY.white, { glow: 0.14 });
  for (let i = 0; i < 5; i++) { const a = i * PI * 0.4 + 0.3, f = group(foot, [0, 0, 0], a); add(f, rbox(0.055, 0.03, 0.25, 0.013), white, { p: [0, 0.05, 0.135] }); add(f, ball(0.032, 12, 10), lav, { p: [0, 0.032, 0.262] }); }
  add(foot, cyl(0.052, 0.066, 0.04, 18), white, { p: [0, 0.06, 0] }); add(foot, cyl(0.03, 0.03, 0.14, 14), lav, { p: [0, 0.13, 0] });
  contact(foot, 1.1, 1.1, { strength: 0.42 });

  const g = group(parent, [GAMER.x, 0, GAMER.z], GAMER.rest), top = GAMER.seat, hips = GAMER.ahead; g.userData.keep = true;
  add(g, rbox(0.3, 0.045, 0.28, 0.02), lav, { p: [0, top - 0.145, 0.02] });
  add(g, rbox(0.56, 0.125, 0.51, 0.058, 5), body, { p: [0, top - 0.073, hips + GAMER.edge - 0.255] }); add(g, rbox(0.4, 0.05, 0.49, 0.024, 5), pale, { p: [0, top - 0.025, hips + GAMER.edge - 0.245] });
  for (const e of [-1, 1]) add(g, rbox(0.08, 0.1, 0.46, 0.038, 5), body, { p: [e * 0.243, top - 0.042, hips + GAMER.edge - 0.25] });
  add(g, tube([[0, top - 0.145, -0.05], [0, top - 0.14, hips - 0.36], [0, top + 0.02, hips - 0.46], [0, top + 0.16, hips - 0.53]], 0.026, 18, 10), lav);
  const b = group(g, [0, top, hips - 0.38]); b.rotation.x = -0.38;
  const wing = [[-0.17, 0], [0.17, 0], [0.215, 0.12], [0.2, 0.27], [0.265, 0.46], [0.235, 0.6], [0.16, 0.68], [0.155, 0.8], [0.1, 0.875], [0, 0.89], [-0.1, 0.875], [-0.155, 0.8], [-0.16, 0.68], [-0.235, 0.6], [-0.265, 0.46], [-0.2, 0.27], [-0.215, 0.12]].map(([x, y]) => [x * 0.98, y * 0.88]);
  const soft = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(56).slice(0, -1).map((v) => [v.x, v.y]);
  add(b, slab(polyShape(soft(wing)), 0.13, { bevel: 0.055, seg: 5 }), body, { p: [0, 0, -0.08] });
  add(b, slab(polyShape(soft(wing.map(([x, y]) => [x * 0.55, 0.05 + y * 0.72]))), 0.03, { bevel: 0.013, seg: 3 }), pale, { p: [0, 0, 0.032] });
  for (const e of [-1, 1]) add(b, rbox(0.07, 0.37, 0.09, 0.034, 4), body, { p: [e * 0.2, 0.32, 0.015], r: [0, -e * 0.3, -e * 0.05] });
  for (const e of [-1, 1]) add(b, slab(polyShape([[-0.055, 0], [0.055, 0], [e * 0.018, 0.1]]), 0.05, { bevel: 0.02 }), body, { p: [e * 0.1, 0.745, -0.045], r: [0, 0, -e * 0.2] });      // little ears
  add(b, F.cushion(0.27, 0.15, 0.06), lav, { p: [0, 0.625, 0.045] }); add(b, slab(polyShape(starPts(0.045)), 0.014, { bevel: 0.006 }), satin(CLAY.butter), { p: [0, 0.625, 0.066] });
  add(b, slab(polyShape(heartPts(0.23)), 0.05, { bevel: 0.022, seg: 4 }), satin(0xfbd0dd, { bumpScale: 0.5 }), { p: [0, 0.2, 0.035] });
  for (const e of [-1, 1]) { add(g, tube([[e * 0.14, top - 0.145, 0.02], [e * 0.33, top - 0.14, 0.02], [e * 0.355, top - 0.06, 0.02], [e * 0.355, top + 0.11, 0.02]], 0.019, 16, 8), lav); add(g, rbox(0.085, 0.04, 0.3, 0.019, 4), white, { p: [e * 0.355, top + 0.125, 0.06] }); }
  mergeStatic(g);
  const turn = Math.atan2(sin(GAMER.desk - GAMER.rest), cos(GAMER.desk - GAMER.rest));                  // the short way round
  return (k) => { g.rotation.y = GAMER.rest + turn * k; };
}
/* A free-standing cabinet for two, screen towards +z: a good head taller than they are, the sticks at the height of their hands and the middle of the screen at the height of their eyes. */
function arcade(parent, p, ry, screen, glowing) {
  const g = group(parent, p, ry), w = 0.8, pink = satin(0xf5bacd, { glow: 0.14 }), lav = satin(0xc9b9f0, { glow: 0.14 }), white = satin(CLAY.white, { glow: 0.14 });
  const cut = [[-0.34, 0], [0.28, 0], [0.28, 0.5], [0.4, 0.58], [0.4, 0.64], [0.16, 0.73], [0.04, 1.5], [0.22, 1.58], [0.22, 1.9], [0.11, 1.99], [-0.34, 1.99]];
  const side = slab(polyShape(cut), 0.07, { bevel: 0.028, seg: 3 }), core = slab(polyShape(cut.map(([z, y]) => [z > 0 ? z - 0.035 : z + 0.02, y > 0.1 ? y - 0.02 : y])), w - 0.1, { bevel: 0.01 });
  for (const geo of [side, core]) geo.rotateY(-PI / 2); core.translate((w - 0.1) / 2, 0, 0); side.translate(0.035, 0, 0);
  add(g, core, lav); for (const e of [-1, 1]) add(g, side, pink, { p: [e * (w / 2 - 0.025), 0, 0] });
  add(g, crop(new THREE.PlaneGeometry(0.58, 0.54), SCREEN.arcade, 1024, 1280), screen, { p: [0, 1.13, 0.075], r: [-0.155, 0, 0], cast: false }); add(g, slab(cutShape(roundRectPts(0.67, 0.63, 0.06), [roundRectPts(0.56, 0.52, 0.035).reverse()]), 0.034, { bevel: 0.014 }), white, { p: [0, 1.13, 0.062], r: [-0.155, 0, 0] });
  add(g, crop(new THREE.PlaneGeometry(0.66, 0.19), SCREEN.sign, 1024, 1280), screen, { p: [0, 1.73, 0.193], cast: false });
  const deck = group(g, [0, 0.675, 0.255]); deck.rotation.x = 0.36;
  for (const e of [-1, 1]) { add(deck, rod(0.014, 0.1, 8), white, { p: [e * 0.265, 0, 0] }); add(deck, ball(0.038, 16, 12), satin(e < 0 ? 0xff9dbb : 0x9fc0f3), { p: [e * 0.265, 0.112, 0] }); for (let i = 0; i < 3; i++) add(deck, cyl(0.025, 0.025, 0.024, 18), satin([CLAY.butter, 0xb7e0b0, 0xff9dbb][i]), { p: [e * (0.18 - 0.056 * i), 0.01, 0.03 - (i % 2) * 0.045] }); }
  add(g, slab(polyShape(starPts(0.15)), 0.024, { bevel: 0.01 }), satin(CLAY.butter), { p: [0, 0.33, 0.24] }); add(g, rbox(0.2, 0.12, 0.024, 0.01), white, { p: [0, 0.13, 0.247] }); for (const e of [-1, 1]) add(g, rbox(0.014, 0.056, 0.024, 0.005), glowing, { p: [e * 0.044, 0.136, 0.252], cast: false });
  contact(g, 1.2, 1.15, { strength: 0.45 });
}
const controller = (parent, p, ry, color, s = 1) => {
  const g = group(parent, p, ry); g.scale.setScalar(s);
  const o = [[-0.05, 0.04], [0.05, 0.04], [0.085, 0.03], [0.105, -0.02], [0.1, -0.06], [0.075, -0.062], [0.045, -0.025], [-0.045, -0.025], [-0.075, -0.062], [-0.1, -0.06], [-0.105, -0.02], [-0.085, 0.03]];
  const pts = new THREE.CatmullRomCurve3(o.map(([x, y]) => new THREE.Vector3(x, y, 0)), true).getPoints(36).slice(0, -1).map((v) => [v.x, v.y]), geo = slab(polyShape(pts), 0.036, { bevel: 0.016, seg: 3 }); geo.rotateX(-PI / 2);
  add(g, geo, satin(color)); add(g, rbox(0.032, 0.008, 0.01, 0.003), satin(0xfffaf4), { p: [-0.055, 0.038, -0.012] }); add(g, rbox(0.01, 0.008, 0.032, 0.003), satin(0xfffaf4), { p: [-0.055, 0.038, -0.012] });
  [[0.055, -0.024, CLAY.butter], [0.067, -0.012, 0xff9dbb], [0.055, 0, 0xb7e0b0], [0.043, -0.012, 0x9fc0f3]].forEach(([x, z, c]) => add(g, dot, satin(c), { p: [x, 0.038, z], s: [0.006, 0.005, 0.006], cast: false })); for (const e of [-1, 1]) add(g, cyl(0.011, 0.009, 0.012, 12), satin(PLUM), { p: [e * 0.026, 0.042, 0.012] });
};

/* ── The room ─────────────────────────────────────────────────────────────── */
/* `T` is the workshop shared with the other rooms in js/house.js. Returns what has to change with the light. */
export function* buildGamingRoom(room, T) {
  yield; const { keep, wallOf, footing, wainscot, arched, quad, flat, pool, doorway: D } = T, { x: X, back: B, near: N, h: H } = DEN;
  yield; const white = satin(CLAY.white, { glow: 0.14 }), pink = satin(0xf5bacd, { glow: 0.13 }), lav = satin(0xc9b9f0, { glow: 0.13 }), mist = satin(MIST, { glow: 0.13 }), butter = satin(CLAY.butter, { glow: 0.42 });
  yield; const std = (map, o = {}) => keep(new THREE.MeshStandardMaterial({ map: keep(map), roughness: 0.95, ...o }));
  yield; const wall = std(wallArt()), floor = std(TX.woodTexture({ base: '#eed5dc', dark: '#c3a0ba', light: '#faeaec', planks: 6, seed: 27, repeat: [0.42, 0.42] }), { roughness: 0.72, side: THREE.DoubleSide }), posters = std(posterSheet());
  yield; const screen = keep(new THREE.MeshBasicMaterial({ map: keep(screenSheet()) })), led = keep(new THREE.MeshBasicMaterial({ color: 0xc9b2ff }));
  yield; const stars = [0xffd88a, 0xff9fc8, 0xb9a8ff].map((c) => keep(new THREE.MeshBasicMaterial({ color: c }))), starTint = stars.map((m) => m.color.clone());
  yield; const fans = [0, 1, 2].map(() => keep(new THREE.MeshBasicMaterial({ color: 0xffffff }))), moon = keep(lit(0xffdc9a, 1)), planet = keep(new THREE.MeshStandardMaterial({ color: 0x3a2c3c, emissive: 0xffffff, emissiveMap: keep(planetArt()), emissiveIntensity: 1, roughness: 0.6 }));
  yield; const drape = keep(new THREE.MeshStandardMaterial({ color: 0xe2d2fb, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.92, emissive: 0xd9c4ff, emissiveIntensity: 0.1 }));
  yield; const trim = { panel: mist, rail: white, skirt: white };

  /* Walls, floor and ceiling */
  yield; const far = group(room, [0, 0, B]), left = group(room, [-X, 0, 0], PI / 2), right = group(room, [X, 0, 0], -PI / 2), VIEW = { x: -1.32, y: 1.08, w: 1.12, h: 1.2 };
  yield; add(far, wallOf([[-X, 0], [X, 0], [X, H], [-X, H]], [archPts(VIEW.w, VIEW.h, VIEW.x, VIEW.y)]), wall, { cast: false });
  yield; add(left, wallOf([...footing(-N, -B, D), [-B, H], [-N, H]], []), wall, { cast: false }); add(right, wallOf([[B, 0], [N, 0], [N, H], [B, H]], []), wall, { cast: false });
  yield; wainscot(far, -X, X, [], 0.72, trim); wainscot(left, -N, -B, [[D.x - D.w / 2 - 0.12, D.x + D.w / 2 + 0.12]], 0.72, trim); wainscot(right, B, N, [], 0.72, trim);
  yield; add(room, flat(new THREE.ShapeGeometry(polyShape([[-X - 0.1, -N], [X, -N], [X, -B], [-X - 0.1, -B]]))), floor, { cast: false });
  yield; add(room, flat(slab(polyShape([[-X, -N], [X, -N], [X, -B], [-X, -B]]), 0.1, { bevel: 0.004, seg: 1 })), satin(0xdccfff, { glow: 0.2 }), { p: [0, H, 0], cast: false });
  yield; add(far, rbox(X * 2, 0.1, 0.09, 0.032), white, { p: [0, H - 0.05, 0.035], cast: false }); for (const [w, s] of [[left, -1], [right, 1]]) add(w, rbox(N - B, 0.1, 0.09, 0.032), white, { p: [s * (N + B) / 2, H - 0.05, 0.035], cast: false });
  yield; for (const s of [-1, 1]) add(room, rbox(0.1, H, 0.1, 0.035), white, { p: [s * (X - 0.02), H / 2, B + 0.02], cast: false });
  yield; { const arch = slab(polyShape(horseshoePts(D.w - 0.09, D.h - 0.045, 0.12, 0)), 0.225, { bevel: 0.04, seg: 4 }); arch.translate(0, 0, -0.16); add(left, arch, satin(0xfff0d2, { glow: 0.14 }), { p: [D.x, 0, 0] }); add(left, rbox(D.w - 0.04, 0.034, 0.23, 0.012), white, { p: [D.x, 0.012, -0.05], cast: false }); }
  yield; arched(far, VIEW.x, VIEW.y, VIEW.w, VIEW.h, { sheer: drape, rail: white });
  yield; { // soft shade in the corners
    yield; const e = 0.004, k = 0.55, i = 0.012, s = (...q) => T.shadeStrip(room, ...q);
    s([-X, e, B], [X, e, B], [X, e, B + k], [-X, e, B + k]); s([-X, H, B + i], [X, H, B + i], [X, H - k, B + i], [-X, H - k, B + i]);
    yield; for (const q of [-1, 1]) { s([q * X, e, B], [q * X, e, N], [q * (X - k), e, N], [q * (X - k), e, B]); s([q * (X - i), H, B], [q * (X - i), H, N], [q * (X - i), H - k, N], [q * (X - i), H - k, B]); s([q * (X - i), 0.76, B], [q * (X - i), H, B], [q * (X - i), H, B + k], [q * (X - i), 0.76, B + k]); s([q * X, 0.76, B + i], [q * X, H, B + i], [q * (X - k), H, B + i], [q * (X - k), 0.76, B + i]); }
  }

  /* The desk: its front edge is 0.255 from the hips of someone in the chair, and the keys are where their hands come down: an arm is 0.377 long and the shoulders are at 0.84. The screens are beyond the reach of their heads. The middle of it is where the chair is. */
  let computer; yield; const DESK = { x: GAMER.x, z: -2.25, w: 2.2, d: 0.82, h: 0.6 };
  yield; {
    yield; const g = group(room, [DESK.x, 0, DESK.z]), { w, d, h } = DESK;
    yield; add(g, rbox(w, 0.05, d, 0.024, 4), white, { p: [0, h - 0.025, 0] }); add(g, rbox(w - 0.02, 0.014, 0.02, 0.006), led, { p: [0, h - 0.055, d / 2 - 0.03], cast: false });
    // a drawer unit on the right, a frame on the left
    yield; const DX = w / 2 - 0.22; add(g, rbox(0.38, h - 0.1, d - 0.1, 0.03, 4), lav, { p: [DX, (h - 0.1) / 2 + 0.045, 0] });
    yield; for (let i = 0; i < 2; i++) { add(g, rbox(0.33, 0.21, 0.03, 0.014), mist, { p: [DX, 0.17 + i * 0.235, d / 2 - 0.045] }); add(g, slab(polyShape(starPts(0.036, 0, 0, 20)), 0.022, { bevel: 0.009, seg: 2 }), butter, { p: [DX, 0.17 + i * 0.235, d / 2 - 0.03], cast: false }); }
    yield; for (const z of [-0.33, 0.33]) add(g, rod(0.034, h - 0.04, 14), lav, { p: [-w / 2 + 0.08, 0, z] }); add(g, rbox(0.06, 0.06, 0.7, 0.026), lav, { p: [-w / 2 + 0.08, 0.06, 0] });
    // the cables: down behind the screens into a tray, then one tidy sleeve to the tower
    yield; add(g, rbox(1.1, 0.06, 0.12, 0.024), lav, { p: [-0.1, h - 0.1, -0.31] }); add(g, cyl(0.036, 0.036, 0.012, 20), lav, { p: [0, h + 0.003, -0.34], cast: false });
    yield; for (const [a, z] of [[-0.6, -0.2], [0, -0.26], [0.6, -0.2]]) add(g, tube([[a, h + 0.4, z - 0.02], [a * 0.5, h + 0.16, -0.35], [a * 0.05, h + 0.03, -0.35], [0, h - 0.08, -0.34]], 0.0075, 18, 6), mist, { cast: false });
    yield; add(g, tube([[0.3, h - 0.1, -0.33], [0.42, 0.4, -0.35], [0.5, 0.34, -0.34], [0.57, 0.36, -0.28]], 0.017, 20, 8), mist, { cast: false });
    // three screens on one bar
    yield; const eye = 1.14 - h; add(g, rbox(0.42, 0.024, 0.22, 0.011), white, { p: [0, h + 0.012, -0.24] }); add(g, rod(0.026, eye, 12), white, { p: [0, h, -0.335] }); add(g, tube([[-0.87, h + eye, -0.17], [-0.7, h + eye, -0.28], [-0.4, h + eye, -0.335], [0.4, h + eye, -0.335], [0.7, h + eye, -0.28], [0.87, h + eye, -0.17]], 0.02, 32, 8), white);
    yield; const monitor = (p, ry, sw, sh, pic, shell) => { const m = group(g, p, ry); add(m, rbox(sw + 0.044, sh + 0.044, 0.038, 0.018, 4), shell, { p: [0, 0, -0.022] }); add(m, crop(new THREE.PlaneGeometry(sw, sh), pic, 1024, 1280), screen, { p: [0, 0, 0.0005], cast: false, receive: false }); return m; };
    // Star Hop is really on this one: js/arcade.js puts its picture on a second pane of glass
    const front = monitor([0, h + eye, -0.225], 0, 1.05, 0.59, SCREEN.game, white), live = add(front, new THREE.PlaneGeometry(1.05, 0.59), keep(new THREE.MeshBasicMaterial({ map: screen.map, fog: false })), { p: [0, 0, 0.0015], cast: false, receive: false }); live.userData.keep = true; live.visible = false; computer = { at: front, live, w: 1.05, h: 0.59 };
    monitor([-0.885, h + eye - 0.01, -0.095], 0.44, 0.68, 0.446, SCREEN.quest, pink); monitor([0.885, h + eye - 0.01, -0.095], -0.44, 0.68, 0.446, SCREEN.map, lav);
    // on the desk: mat, keyboard, mouse, headphones and small comforts. Few and big keys, for hands like theirs
    yield; const y = h + 0.001; add(g, slab(polyShape(roundRectPts(0.96, 0.32, 0.05)), 0.008, { bevel: 0.003, seg: 1 }), satin(LILAC), { p: [0.06, y, 0.235], r: [-PI / 2, 0, 0], cast: false });
    yield; const keys = group(g, [0, y + 0.008, 0.28]); keys.rotation.x = 0.05; add(keys, rbox(0.46, 0.024, 0.2, 0.011), pink, { p: [0, 0.012, 0] }); add(keys, rbox(0.476, 0.006, 0.216, 0.003), led, { p: [0, 0.004, 0], cast: false });
    yield; const cap = rbox(0.0375, 0.018, 0.0375, 0.007, 1), tint = [0xfffaf4, 0xfffaf4, 0xfbd3df, 0xfffaf4, 0xd9ccf5, 0xfffaf4, 0xcfe0fa];
    yield; for (let r = 0; r < 4; r++) for (let i = 0; i < 10; i++) if (r || i < 3 || i > 6) add(keys, cap, satin(tint[(i * 3 + r * 5) % 7]), { p: [-0.1935 + i * 0.043, 0.031, 0.0665 - r * 0.0443], cast: false }); add(keys, rbox(0.166, 0.018, 0.0375, 0.007, 1), satin(0xfbd3df), { p: [0, 0.031, 0.0665], cast: false });
    yield; add(g, small, white, { p: [0.31, y + 0.022, 0.29], s: [0.04, 0.027, 0.058] }); add(g, rbox(0.008, 0.012, 0.018, 0.004), led, { p: [0.31, y + 0.047, 0.262], cast: false });
    controller(g, [0.62, y + 0.002, 0.24], 0.5, 0xc9b9f0, 1.2); F.cup(g, [-0.36, y, 0.16], 0xa9c4f0, 2.3); F.posy(g, [0.98, y, 0.27], { r: 0.055, seed: 7, pot: CLAY.white, flower: 0xc9b9f0 }); toy(g, [0.85, y, 0.22], 'chick', { ry: -0.3, s: 0.75 });
    yield; { const s = group(g, [-0.8, y, 0.24], 0.45); s.scale.setScalar(1.55); add(s, turned([[0, 0.016], [0.06, 0.014], [0.066, 0], [0, 0]], 22), white); add(s, rod(0.013, 0.2, 10), white); add(s, rbox(0.06, 0.02, 0.045, 0.009), white, { p: [0, 0.2, 0] });
      const band = Array.from({ length: 13 }, (_, i) => { const a = PI * (i / 12); return [cos(a) * 0.082, 0.135 + sin(a) * 0.09, 0]; }); add(s, tube(band, 0.0125, 26, 8), pink); for (const e of [-1, 1]) { add(s, cyl(0.041, 0.041, 0.036, 20), pink, { p: [e * 0.08, 0.12, 0], r: [0, 0, PI / 2] }); add(s, cyl(0.034, 0.038, 0.02, 20), mist, { p: [e * 0.058, 0.12, 0], r: [0, 0, PI / 2] }); add(s, new THREE.ConeGeometry(0.024, 0.045, 14), pink, { p: [e * 0.042, 0.233, 0], r: [0, 0, -e * 0.4] }); } }
    yield; for (const e of [-1, 1]) add(g, new THREE.CapsuleGeometry(0.045, 0.06, 6, 16), mist, { p: [e * 0.46, y + 0.075, -0.05] });
    contact(g, w + 0.4, d + 0.5, { strength: 0.42 });
  }
  yield; { // the tower under the desk, beside the drawers, its lights drifting slowly through the pastels
    yield; const g = group(room, [DESK.x + 0.57, 0, -2.16]); add(g, rbox(0.25, 0.03, 0.46, 0.012), white, { p: [0, 0.018, 0] });
    yield; const t = group(g, [0, 0.033, 0]); t.scale.setScalar(0.84); add(t, rbox(0.25, 0.52, 0.47, 0.04, 5), white, { p: [0, 0.265, 0] }); add(t, slab(polyShape(roundRectPts(0.2, 0.46, 0.03)), 0.014, { bevel: 0.005 }), satin(0x6b5c98, { glow: 0.22 }), { p: [0, 0.265, 0.228], cast: false });
    yield; for (let i = 0; i < 3; i++) { add(t, new THREE.TorusGeometry(0.056, 0.0075, 8, 30), fans[i], { p: [0, 0.12 + i * 0.146, 0.246], cast: false }); for (let k = 0; k < 5; k++) { const a = k * PI * 0.4; add(t, rbox(0.042, 0.014, 0.004, 0.0015, 1), satin(0xa797d6), { p: [cos(a) * 0.026, 0.12 + i * 0.146 + sin(a) * 0.026, 0.244], r: [0, 0, a + 0.4], cast: false }); } }
    contact(g, 0.5, 0.7, { strength: 0.3 });
  }
  yield; const swivel = gamingChair(room);

  yield; { // the shelf above, a glow along its underside, and a sign made of light
    yield; const g = group(far, [DESK.x, 1.7, 0.14]); add(g, rbox(1.84, 0.045, 0.25, 0.02), white); for (const a of [-0.7, 0.7]) add(g, slab(polyShape(starPts(0.07)), 0.03, { bevel: 0.012 }), butter, { p: [a, -0.075, -0.09] }); add(g, rbox(1.76, 0.014, 0.018, 0.006), led, { p: [0, -0.03, 0.07], cast: false });
    yield; const y = 0.022; toy(g, [-0.76, y, 0], 'bear', { ry: 0.2, s: 0.86 }); toy(g, [-0.5, y, 0.01], 'star', { ry: 0.1, s: 0.8 }); F.row(g, [-0.3, y, 0], 0.32, 41, 0.2); toy(g, [0.22, y, 0.01], 'cloud', { s: 0.82 }); toy(g, [0.51, y, 0], 'cat', { ry: -0.2, s: 0.86 }); toy(g, [0.78, y, 0], 'shroom', { ry: -0.2, s: 0.88 });
    yield; const n = group(far, [DESK.x, 2.31, 0.05]), line = (pts, m, r = 0.0135) => add(n, tube(pts.map(([a, b]) => [a, b, 0]), r, pts.length * 4, 8, true), m, { cast: false });
    line([[-0.2, 0.13], [0.2, 0.13], [0.33, 0.1], [0.4, -0.05], [0.38, -0.18], [0.28, -0.18], [0.16, -0.06], [-0.16, -0.06], [-0.28, -0.18], [-0.38, -0.18], [-0.4, -0.05], [-0.33, 0.1]], stars[1]); line(heartPts(0.15, 0.2, 0.03, 20), stars[0], 0.0095); line([[-0.235, 0.09], [-0.185, 0.09], [-0.185, 0.055], [-0.145, 0.055], [-0.145, 0.005], [-0.185, 0.005], [-0.185, -0.03], [-0.235, -0.03], [-0.235, 0.005], [-0.275, 0.005], [-0.275, 0.055], [-0.235, 0.055]], stars[2], 0.0085);
  }

  /* Shelves of soft toys along the left wall, where the room looks at them */
  yield; {
    yield; const b = F.bookcase(room, [-X + 0.19, 0, -0.08], PI / 2, { w: 1.72, h: 1.32, d: 0.34, shelves: 3, mat: white, back: lav, fill: (s, i, w) => {
      if (i === 2) { toy(s, [0.17, 0, 0.02], 'bunny', { s: 0.88 }); toy(s, [0.48, 0, 0.02], 'whale', { ry: 0.15, s: 0.9 }); toy(s, [0.86, 0, 0.02], 'bear', { s: 0.98 }); toy(s, [1.14, 0, 0.02], 'star', { ry: -0.15 }); toy(s, [w - 0.16, 0, 0.02], 'cat', { ry: -0.2, s: 0.98 }); }
      if (i === 1) { F.row(s, [0.02, 0, 0.02], 0.44, 52, 0.27); toy(s, [0.64, 0, 0.03], 'chick', { s: 1.1 }); { const c = group(s, [0.98, 0.1, 0.03]); c.rotation.x = -0.25; add(c, rbox(0.34, 0.15, 0.03, 0.014, 4), pink); add(c, crop(new THREE.PlaneGeometry(0.2, 0.112), SCREEN.tiny, 1024, 1280), screen, { p: [0, 0, 0.0165], cast: false }); for (const e of [-1, 1]) add(c, dot, white, { p: [e * 0.135, 0.02, 0.016], s: [0.015, 0.015, 0.008], cast: false }); } toy(s, [w - 0.2, 0, 0.02], 'shroom', { s: 1.12 }); }
      if (i === 0) { F.basket(s, [0.26, 0, 0.01], { r: 0.15, h: 0.2, fill: CLAY.pink }); toy(s, [0.64, 0, 0.03], 'cloud', { s: 1.2 }); F.row(s, [0.86, 0, 0.02], 0.36, 63, 0.28); toy(s, [w - 0.17, 0, 0.03], 'bunny', { ry: -0.2, s: 0.92 }); }
    } });
    yield; const y = 1.345; toy(b, [-0.5, y, 0.02], 'whale', { ry: 0.3, s: 1.35 }); toy(b, [0.02, y, 0.02], 'chick', { s: 0.9 });
    yield; { const m = group(b, [0.5, y, 0.02], -0.1); add(m, turned([[0, 0.05], [0.09, 0.045], [0.11, 0.015], [0.1, 0], [0, 0]], 26), satin(F.OAK)); add(m, slab(polyShape(moonPts(0.21)), 0.075, { bevel: 0.034, seg: 5 }), moon, { p: [0.02, 0.255, -0.037], r: [0, 0, 0.35], cast: false }); add(m, slab(polyShape(starPts(0.05)), 0.03, { bevel: 0.012 }), stars[0], { p: [0.085, 0.275, -0.01], cast: false }); }
  }
  yield; const poster = (parent, p, i, w, tilt = 0) => { const g = group(parent, p); g.rotation.z = tilt; const h = w * 1.5; add(g, slab(cutShape(roundRectPts(w + 0.06, h + 0.06, 0.035), [roundRectPts(w - 0.01, h - 0.01, 0.015).reverse()]), 0.034, { bevel: 0.013 }), [white, pink, white, butter][i], { cast: false }); add(g, crop(new THREE.PlaneGeometry(w, h), [i * 256, 0, 256, 384], 1024, 384), posters, { p: [0, 0, 0.01], cast: false }); };
  yield; poster(left, [-1.12, 1.62, 0.02], 2, 0.5); poster(left, [-1.78, 1.55, 0.02], 0, 0.42, 0.03); poster(right, [-0.62, 1.62, 0.02], 3, 0.46); poster(right, [0.05, 1.7, 0.02], 2, 0.4, 0.02); poster(right, [0.78, 1.6, 0.02], 0, 0.48); poster(far, [1.6, 2.1, 0.02], 1, 0.34, -0.02);          // clear of the top of the cabinet

  yield; arcade(room, [2.11, 0, -2.12], -0.52, screen, stars[1]);
  yield; F.rug(room, [0.42, 0, 0.12], std(rugArt(), { roughness: 1 }), { r: 1.32, edge: 0xc4b4f0 });
  yield; { // a beanbag that has been sat in: a squashy seat with its own back and arms
    yield; const g = group(room, [1.76, 0, -0.26], -0.62), bag = satin(0xb3c6f4, { bumpScale: 0.55, glow: 0.13 }), lump = ball(1, 36, 26);
    yield; add(g, lump, bag, { p: [0, 0.115, 0.02], s: [0.6, 0.12, 0.57] }); add(g, lump, bag, { p: [0, 0.37, -0.34], s: [0.5, 0.37, 0.23], r: [-0.3, 0, 0] }); for (const e of [-1, 1]) add(g, lump, bag, { p: [e * 0.46, 0.22, -0.04], s: [0.16, 0.15, 0.39], r: [0.1, e * 0.14, 0] });
    yield; add(g, lump, satin(0xcbd9fa, { bumpScale: 0.5, glow: 0.13 }), { p: [0, 0.17, 0.1], s: [0.37, 0.085, 0.4] }); add(g, small, pink, { p: [0, 0.725, -0.455], s: [0.05, 0.034, 0.05] });
    yield; add(g, puffStar(0.215, 0.085), satin(0xfbdf9d, { bumpScale: 0.5, glow: 0.2 }), { p: [-0.05, 0.43, -0.05], r: [-0.36, 0.1, 0.14] }); contact(g, 1.5, 1.5, { strength: 0.42 });
  }
  yield; { const t = F.sideTable(room, [2.36, 0, 0.55], { r: 0.24, h: 0.42, color: 0xc9b9f0 }); controller(t, [-0.04, 0.422, 0.07], 0.5, 0xf5bacd, 1.2); F.cup(t, [0.08, 0.42, -0.1], CLAY.pink, 1); }
  yield; F.basket(room, [-2.38, 0, 1.2], { r: 0.2, h: 0.24, fill: null }); toy(room, [-2.4, 0.13, 1.18], 'bunny', { ry: 0.8 }); toy(room, [-2.3, 0.1, 1.3], 'star', { ry: 0.6, s: 0.9 }); F.plant(room, [-1.0, 0, -2.36], { r: 0.12, h: 0.19, tall: 0.46, n: 9, seed: 23, pot: 0xc9b9f0 });

  /* Lights in the shape of stars, looped along the walls, and things on threads */
  yield; const spots = [], bead = slab(polyShape(starPts(0.052, 0, 0, 20)), 0.026, { bevel: 0.011, seg: 1 }), cord = satin(0xb7a6dc);
  yield; const swag = (a, b, sag, n, ry) => { const at = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; add(room, tube(Array.from({ length: 11 }, (_, i) => at(i / 10)), 0.0055, 20, 5), cord, { cast: false }); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); p[1] -= 0.05; add(room, bead, stars[(i * 2 + n) % 3], { p, r: [0, ry, sin(i * 2.3) * 0.35], s: i % 3 ? 0.9 : 1.2, cast: false, receive: false }); spots.push(...p); } };
  yield; const y = 2.6, w = 0.1; swag([-X + w, y, B + w], [-0.42, y, B + w], 0.13, 9, 0); swag([-0.42, y, B + w], [1.3, y, B + w], 0.07, 7, 0); swag([1.3, y, B + w], [X - w, y, B + w], 0.14, 6, 0);
  yield; for (let i = 0; i < 4; i++) { const z = B + w + i * 1.45; swag([-X + w, y, z], [-X + w, y, z + 1.45], 0.17, 7, PI / 2); swag([X - w, y, z], [X - w, y, z + 1.45], 0.17, 7, -PI / 2); }
  yield; const hang = (x, z, drop, make) => { add(room, cyl(0.003, 0.003, drop, 5), cord, { p: [x, H - drop / 2, z], cast: false }); make(group(room, [x, H - drop, z])); };
  yield; const hungStar = (r, m, ry = 0) => (g) => add(g, slab(polyShape(starPts(r)), r * 0.42, { bevel: r * 0.18, seg: 3 }), m, { p: [0, -r * 0.92, 0], r: [0, ry, 0] }), hungCloud = (g) => [[-0.09, 0, 0.055], [-0.03, 0.03, 0.075], [0.05, 0.025, 0.068], [0.11, -0.005, 0.05]].forEach(([a, b, r]) => add(g, small, white, { p: [a, b - 0.08, 0], s: [r, r, r * 0.8] }));
  yield; hang(-0.42, -2.1, 0.44, hungStar(0.07, pink, -0.2)); hang(1.3, -2.0, 0.34, (g) => add(g, slab(polyShape(moonPts(0.11)), 0.04, { bevel: 0.016, seg: 3 }), butter, { p: [0, -0.1, 0], r: [0, -0.1, 0.3] })); hang(1.5, -2.2, 0.62, hungStar(0.055, lav, -0.2)); hang(2.3, -0.75, 0.32, hungStar(0.065, butter, -0.4)); hang(-2.3, -0.9, 0.3, hungCloud); hang(-2.35, 0.2, 0.42, hungStar(0.075, butter, 0.9));
  // stars stuck to the ceiling, the kind that go on shining for a while in the dark
  yield; for (let i = 0; i < 26; i++) { const g = slab(polyShape(starPts(0.045 + (i % 4) * 0.018, 0, 0, 20)), 0.01, { bevel: 0.004, seg: 1 }); add(room, g, stars[(i * 2) % 3], { p: [-2.3 + ((i * 1.93) % 4.6), H - 0.006, -2.2 + ((i * 1.27) % 5.4)], r: [PI / 2, 0, i * 1.7], cast: false, receive: false }); }

  /* The planet: a lamp with a ring */
  yield; const PLANET = [-1.6, 2.2, -1.5];
  yield; { const g = group(room, PLANET); add(g, cyl(0.006, 0.006, H - PLANET[1] - 0.19, 6), white, { p: [0, (H - PLANET[1] + 0.19) / 2, 0], cast: false }); add(g, cyl(0.05, 0.07, 0.035, 18), white, { p: [0, H - PLANET[1] - 0.02, 0], cast: false }); const t = group(g); t.rotation.set(0.3, 0, -0.32); add(t, ball(0.19, 36, 26), planet, { cast: false }); add(t, turned([[0.27, 0.007], [0.31, 0.012], [0.355, 0.006], [0.355, -0.004], [0.31, -0.009], [0.27, -0.004]], 56, 16), stars[0], { cast: false }); }
  yield; pool(room, PLANET, 1.9, 2.3, 0xff9ac6, 0.1); pool(room, [DESK.x, 1.12, DESK.z + 0.1], 2.5, 0.85, 0x9d92ff, 0.1); pool(room, [-X + 0.3, 1.62, -0.58], 1.4, 2.0, 0xffc27a, 0.1); pool(room, [DESK.x, 2.31, B + 0.12], 1.6, 1.3, 0xff8fc4, 0.1); pool(room, [2.02, 1.2, -1.72], 1.1, 0.6, 0xc7a0ff, 0.1);

  const c1 = new THREE.Color();
  return {
    spots, window: VIEW, swivel, computer,
    /* k: how much the lamps are lit; d: how much daylight there is. */
    light(k, d) {
      screen.color.setScalar(lerp(0.98, 0.92, d)); led.color.set(0xb494ff).multiplyScalar(lerp(1.15, 0.95, d)); moon.emissiveIntensity = lerp(1.35, 0.5, d); planet.emissiveIntensity = lerp(1.12, 0.55, d); drape.emissiveIntensity = lerp(0.07, 0.26, d);
      stars.forEach((m, i) => m.color.copy(starTint[i]).multiplyScalar(lerp(1.34, 0.96, d)));
    },
    drift(t) { fans.forEach((m, i) => m.color.copy(c1.setHSL((0.72 + 0.14 * sin(t * 0.35 + i * 1.1)) % 1, 0.95, 0.66)).multiplyScalar(1.1)); },
  };
}
