// Procedural canvases: materials for the 3D world, paper for the UI,
// and painted sample photographs used until real ones are added.
import * as THREE from 'three';
import { mulberry32 } from './util.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, { repeat = null, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

/* Fine grain used as a bump map so surfaces read as hand-pressed clay. */
export function noiseTexture(size = 256, seed = 7) {
  const [c, g] = makeCanvas(size, size);
  const r = mulberry32(seed);
  const img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 110 + r() * 60;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // soft blotches for larger undulation
  g.globalAlpha = 0.25;
  for (let i = 0; i < 60; i++) {
    const x = r() * size, y = r() * size, rad = 8 + r() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() > 0.5 ? 255 : 0;
    gr.addColorStop(0, `rgba(${v},${v},${v},0.5)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return toTexture(c, { repeat: [2, 2], srgb: false });
}

/* Gentle roughness mottling: some patches a touch glossier, like handled clay. */
export function mottleTexture(size = 256, seed = 19) {
  const [c, g] = makeCanvas(size, size);
  const r = mulberry32(seed);
  g.fillStyle = 'rgb(205,205,205)'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = r() * size, y = r() * size, rad = 14 + r() * 44, v = r() > 0.5 ? 250 : 150;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.3)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  return toTexture(c, { repeat: [0.6, 0.6], srgb: false });
}

/* Soft-edged patch for contact shadows. */
export function contactTexture(size = 128) {
  const [c, g] = makeCanvas(size, size);
  const h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.72)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return toTexture(c);
}

/* Lamplight seen through a window: bright and buttery low down, peachier at the edges. */
export function windowGlowTexture(size = 128) {
  const [c, g] = makeCanvas(size, size);
  const l = g.createLinearGradient(0, 0, 0, size);
  l.addColorStop(0, '#ffc98a'); l.addColorStop(0.55, '#ffe0a3'); l.addColorStop(1, '#ffd28f');
  g.fillStyle = l; g.fillRect(0, 0, size, size);
  const r = g.createRadialGradient(size * 0.5, size * 0.6, 0, size * 0.5, size * 0.6, size * 0.6);
  r.addColorStop(0, 'rgba(255,250,222,0.95)'); r.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  return toTexture(c);
}

/* Two-tone check for the cottage floor. */
export function checkTexture(a = '#fff2dc', b = '#f6cfc6', n = 8, size = 256) {
  const [c, g] = makeCanvas(size, size);
  const s = size / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * s, j * s, s, s); g.strokeStyle = 'rgba(150,100,90,0.16)'; g.strokeRect(i * s, j * s, s, s); }
  return toTexture(c);
}

/* Little sprigs on a plain ground, for wallpaper. */
export function wallpaperTexture(size = 512) {
  const [c, g] = makeCanvas(size, size);
  g.fillStyle = '#fbeadb'; g.fillRect(0, 0, size, size);
  const cell = size / 6;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const x = (i + 0.5) * cell, y = (j + (i % 2 ? 0.5 : 0) + 0.25) * cell % size;
    g.fillStyle = (i + j) % 3 ? 'rgba(242,176,188,0.75)' : 'rgba(190,172,224,0.75)';
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, 4.6, 0, 7); g.fill(); }
    g.fillStyle = '#f5d58b'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
  }
  return toTexture(c);
}

/* Wood planks. `horizontal` lays boards along X. */
export function woodTexture({ base = '#9a6a46', dark = '#6f4a30', light = '#b98a60', planks = 6, horizontal = true, seed = 3, repeat = [1, 1] } = {}) {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  const r = mulberry32(seed);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  const ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    g.fillStyle = `rgba(${r() > 0.5 ? '255,220,170' : '40,20,10'},${0.05 + r() * 0.09})`;
    g.fillRect(0, y0, S, ph);
    // grain
    for (let i = 0; i < 26; i++) {
      const y = y0 + r() * ph;
      g.strokeStyle = r() > 0.5 ? dark : light;
      g.globalAlpha = 0.1 + r() * 0.16;
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= S; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + r() * 6) * 2.4);
      g.stroke();
    }
    g.globalAlpha = 1;
    // a knot now and then
    if (r() > 0.55) {
      const kx = r() * S, ky = y0 + ph * (0.3 + r() * 0.4);
      for (let k = 5; k > 0; k--) {
        g.strokeStyle = dark; g.globalAlpha = 0.14; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(kx, ky, k * 3.2, k * 1.7, 0, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;
    }
    // board gap + end joints
    g.fillStyle = 'rgba(30,16,10,0.55)'; g.fillRect(0, y0, S, 3);
    g.fillStyle = 'rgba(255,230,190,0.16)'; g.fillRect(0, y0 + 3, S, 2);
    const jx = r() * S;
    g.fillStyle = 'rgba(30,16,10,0.4)'; g.fillRect(jx, y0, 2.5, ph);
  }
  if (!horizontal) {
    const [c2, g2] = makeCanvas(S, S);
    g2.translate(S / 2, S / 2); g2.rotate(Math.PI / 2); g2.drawImage(c, -S / 2, -S / 2);
    return toTexture(c2, { repeat });
  }
  return toTexture(c, { repeat });
}

export function shingleTexture({ a = '#566a91', b = '#46587c', c3 = '#6c80a6', seed = 11, repeat = [3, 3] } = {}) {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  const r = mulberry32(seed);
  g.fillStyle = b; g.fillRect(0, 0, S, S);
  const rows = 8, rh = S / rows, tw = S / 6;
  for (let row = 0; row < rows + 1; row++) {
    const off = (row % 2) * tw * 0.5;
    for (let i = -1; i < 7; i++) {
      const x = i * tw + off, y = row * rh;
      const t = r();
      g.fillStyle = t < 0.33 ? a : t < 0.66 ? b : c3;
      g.beginPath();
      g.moveTo(x + 2, y - rh * 0.1);
      g.lineTo(x + tw - 2, y - rh * 0.1);
      g.lineTo(x + tw - 2, y + rh * 0.55);
      g.quadraticCurveTo(x + tw / 2, y + rh * 1.05, x + 2, y + rh * 0.55);
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(15,20,40,0.45)'; g.lineWidth = 2.5; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 4, y, tw - 8, 5);
    }
  }
  return toTexture(c, { repeat });
}

/* Aged paper. Also exported as a data URL for the CSS paper surfaces. */
export function paperCanvas(size = 512, { base = '#f6ecdc', seed = 5, fibres = 420, stain = 0.05 } = {}) {
  const [c, g] = makeCanvas(size, size);
  const r = mulberry32(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const x = r() * size, y = r() * size, rad = 30 + r() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const warm = r() > 0.5;
    gr.addColorStop(0, warm ? `rgba(196,160,110,${stain})` : `rgba(255,255,255,${stain * 1.4})`);
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < fibres; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI, len = 3 + r() * 9;
    g.strokeStyle = r() > 0.5 ? 'rgba(140,110,70,0.10)' : 'rgba(255,255,255,0.35)';
    g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 10;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  return c;
}
export const paperTexture = (opts = {}) => toTexture(paperCanvas(256, opts), { repeat: opts.repeat || [1, 1] });

export function glowTexture(size = 128, inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.35)') {
  const [c, g] = makeCanvas(size, size);
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(0.22, mid); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return toTexture(c);
}

/* Four-point sparkle for the special stars. */
export function sparkleTexture(size = 256) {
  const [c, g] = makeCanvas(size, size);
  const h = size / 2;
  const gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.08, 'rgba(255,244,220,0.9)');
  gr.addColorStop(0.3, 'rgba(255,230,190,0.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter';
  for (const [len, wid, rot] of [[h * 0.98, 3.2, 0], [h * 0.98, 3.2, Math.PI / 2], [h * 0.5, 2, Math.PI / 4], [h * 0.5, 2, -Math.PI / 4]]) {
    g.save(); g.translate(h, h); g.rotate(rot);
    const lg = g.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,250,235,0.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(0, -wid * 2.2, len, 0); g.quadraticCurveTo(0, wid * 2.2, -len, 0); g.fill();
    g.restore();
  }
  return toTexture(c);
}

export function cloudTexture(seed = 1) {
  const [c, g] = makeCanvas(256, 128);
  const r = mulberry32(seed);
  for (let i = 0; i < 16; i++) {
    const x = 72 + r() * 112, y = 52 + r() * 24, rad = 18 + r() * 22;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  return toTexture(c);
}

export function moonTexture() {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  const h = S / 2;
  const halo = g.createRadialGradient(h, h, 30, h, h, h);
  halo.addColorStop(0, 'rgba(255,240,214,0.5)'); halo.addColorStop(0.35, 'rgba(200,190,235,0.13)'); halo.addColorStop(1, 'rgba(200,190,235,0)');
  g.fillStyle = halo; g.fillRect(0, 0, S, S);
  g.save(); g.beginPath(); g.arc(h, h, 40, 0, Math.PI * 2); g.clip();
  const body = g.createRadialGradient(h - 12, h - 12, 4, h, h, 44);
  body.addColorStop(0, '#fffaf0'); body.addColorStop(1, '#f0dfc4');
  g.fillStyle = body; g.fillRect(0, 0, S, S);
  const r = mulberry32(21);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(190,170,150,${0.1 + r() * 0.12})`;
    g.beginPath(); g.arc(h - 34 + r() * 68, h - 34 + r() * 68, 3 + r() * 9, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return toTexture(c);
}

/* Text on paper or wood, for plaques, labels and signs. */
export function labelTexture(lines, { w = 512, h = 160, bg = '#f6ecdc', color = '#3a3450', font = '600 44px "Cormorant Garamond", Georgia, serif', border = null, paper = true } = {}) {
  const [c, g] = makeCanvas(w, h);
  if (paper && bg) { g.drawImage(paperCanvas(256, { base: bg }), 0, 0, w, h); } else if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (border) { g.strokeStyle = border; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20); }
  g.fillStyle = color; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arr = [].concat(lines);
  const size = parseInt(font.match(/(\d+)px/)[1], 10);
  arr.forEach((line, i) => g.fillText(line, w / 2, h / 2 + (i - (arr.length - 1) / 2) * size * 1.15));
  return toTexture(c);
}

export function rugTexture() {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  const h = S / 2;
  const rings = [['#e9b3a3', 1], ['#f6c6b6', 0.9], ['#f8eedf', 0.74], ['#b5a3d9', 0.68], ['#f6c6b6', 0.6], ['#f8eedf', 0.3], ['#e9b3a3', 0.22]];
  for (const [col, k] of rings) { g.fillStyle = col; g.beginPath(); g.arc(h, h, h * k, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(120,80,70,0.25)'; g.lineWidth = 1;
  for (let i = 0; i < 90; i++) { const a = (i / 90) * Math.PI * 2; g.beginPath(); g.moveTo(h + Math.cos(a) * h * 0.9, h + Math.sin(a) * h * 0.9); g.lineTo(h + Math.cos(a) * h, h + Math.sin(a) * h); g.stroke(); }
  return toTexture(c);
}

export function envelopeTexture() {
  const [c, g] = makeCanvas(512, 352);
  g.drawImage(paperCanvas(512, { base: '#f5ead8', seed: 9 }), 0, 0, 512, 512);
  g.strokeStyle = 'rgba(120,95,70,0.35)'; g.lineWidth = 3; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(4, 4); g.lineTo(256, 200); g.lineTo(508, 4); g.stroke();
  g.strokeStyle = 'rgba(120,95,70,0.18)';
  g.beginPath(); g.moveTo(4, 348); g.lineTo(200, 170); g.moveTo(508, 348); g.lineTo(312, 170); g.stroke();
  const sh = g.createLinearGradient(0, 0, 0, 220);
  sh.addColorStop(0, 'rgba(255,255,255,0.25)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sh; g.beginPath(); g.moveTo(4, 4); g.lineTo(256, 200); g.lineTo(508, 4); g.closePath(); g.fill();
  return toTexture(c);
}

/* ── Sample photographs ───────────────────────────────────────────────────────
   Painted on a canvas so the project ships with no image files at all.        */
const SCENES = [
  { sky: ['#2b3157', '#b56a7a', '#ffc98f'], sun: ['#fff1c9', 0.5, 0.6, 0.11], ridges: ['#3c2f55', '#2a2444'], water: '#f4a88a', kind: 'sea' },
  { sky: ['#141b3a', '#33416f', '#8e86c0'], sun: ['#fbf3df', 0.72, 0.26, 0.07], ridges: ['#5b6a98', '#3b4673', '#252c50'], kind: 'mountain', stars: true },
  { sky: ['#101633', '#2a2f5e', '#6a4f86'], sun: null, ridges: [], kind: 'city', stars: true },
  { sky: ['#bcd3ea', '#f7d9cf', '#fdebd3'], sun: ['#fffbe9', 0.26, 0.3, 0.08], ridges: ['#9db4cc'], water: '#a9cfe0', kind: 'beach' },
  { sky: ['#f0b98f', '#f6d3a8', '#fbe9c6'], sun: ['#fff6da', 0.64, 0.42, 0.09], ridges: ['#b98a72', '#8f6a63', '#5d4a56'], kind: 'road' },
  { sky: ['#3b3a73', '#8a78c2', '#f1bfc6'], sun: ['#fff0e6', 0.34, 0.52, 0.06], ridges: ['#6c62a8', '#4a427f', '#2f2a58'], kind: 'mountain', stars: true },
];

const photoCache = new Map();
export function placeholderPhoto(index = 0, size = 720) {
  const key = index + ':' + size;
  if (photoCache.has(key)) return photoCache.get(key);
  const sc = SCENES[((index % SCENES.length) + SCENES.length) % SCENES.length];
  const [c, g] = makeCanvas(size, size);
  const r = mulberry32(100 + index * 17);
  const S = size;
  const sky = g.createLinearGradient(0, 0, 0, S * 0.75);
  sc.sky.forEach((col, i) => sky.addColorStop(i / (sc.sky.length - 1), col));
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  if (sc.stars) {
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,250,235,${0.3 + r() * 0.7})`;
      g.beginPath(); g.arc(r() * S, r() * S * 0.55, 0.6 + r() * 1.6, 0, Math.PI * 2); g.fill();
    }
  }
  if (sc.sun) {
    const [col, sx, sy, sr] = sc.sun;
    const halo = g.createRadialGradient(sx * S, sy * S, 0, sx * S, sy * S, sr * S * 4);
    halo.addColorStop(0, 'rgba(255,245,215,0.75)'); halo.addColorStop(1, 'rgba(255,245,215,0)');
    g.fillStyle = halo; g.fillRect(0, 0, S, S);
    g.fillStyle = col; g.beginPath(); g.arc(sx * S, sy * S, sr * S, 0, Math.PI * 2); g.fill();
  }
  const horizon = sc.kind === 'sea' || sc.kind === 'beach' ? 0.62 : 0.74;
  sc.ridges.forEach((col, i) => {
    const base = S * (horizon - 0.02 + i * 0.07), amp = S * (0.16 - i * 0.035);
    const p1 = r() * 6, p2 = r() * 6;
    g.fillStyle = col; g.beginPath(); g.moveTo(0, S);
    for (let x = 0; x <= S; x += 6) {
      const t = x / S;
      const y = base - amp * (0.55 * Math.abs(Math.sin(t * 3.1 + p1)) + 0.3 * Math.abs(Math.sin(t * 7.3 + p2)) + 0.1 * Math.sin(t * 23));
      g.lineTo(x, y);
    }
    g.lineTo(S, S); g.closePath(); g.fill();
  });
  if (sc.kind === 'sea' || sc.kind === 'beach') {
    const wy = S * horizon;
    const wg = g.createLinearGradient(0, wy, 0, S);
    wg.addColorStop(0, sc.water); wg.addColorStop(1, sc.kind === 'sea' ? '#3a2f5c' : '#f3e2c4');
    g.fillStyle = wg; g.fillRect(0, wy, S, S - wy);
    for (let i = 0; i < 46; i++) {
      const y = wy + r() * (S - wy) * (sc.kind === 'beach' ? 0.5 : 1), w = 20 + r() * 90;
      const x = sc.sun ? sc.sun[1] * S + (r() - 0.5) * S * 0.5 : r() * S;
      g.fillStyle = `rgba(255,244,220,${0.12 + r() * 0.3})`;
      g.fillRect(x - w / 2, y, w, 1.5 + r() * 2);
    }
    if (sc.kind === 'beach') {
      g.fillStyle = '#f6e3c5'; g.beginPath(); g.moveTo(0, S); g.lineTo(0, S * 0.84);
      g.quadraticCurveTo(S * 0.5, S * 0.76, S, S * 0.9); g.lineTo(S, S); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, S * 0.838); g.quadraticCurveTo(S * 0.5, S * 0.756, S, S * 0.896); g.stroke();
    }
  }
  if (sc.kind === 'city') {
    for (let layer = 0; layer < 2; layer++) {
      let x = -10;
      while (x < S) {
        const w = S * (0.05 + r() * 0.07), h = S * (0.18 + r() * 0.32) * (layer ? 0.72 : 1);
        g.fillStyle = layer ? '#141833' : '#232a55';
        g.fillRect(x, S * 0.92 - h, w, h + S);
        for (let wy = S * 0.92 - h + 10; wy < S * 0.9; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) {
          if (r() > 0.55) { g.fillStyle = r() > 0.3 ? 'rgba(255,221,163,0.9)' : 'rgba(246,198,182,0.85)'; g.fillRect(wx, wy, 5, 7); }
        }
        x += w + 3;
      }
    }
    g.fillStyle = '#0d1026'; g.fillRect(0, S * 0.92, S, S * 0.08);
  }
  if (sc.kind === 'road') {
    g.fillStyle = '#4c3f4c'; g.beginPath();
    g.moveTo(S * 0.36, S); g.quadraticCurveTo(S * 0.5, S * 0.84, S * 0.6, S * 0.76);
    g.lineTo(S * 0.63, S * 0.76); g.quadraticCurveTo(S * 0.62, S * 0.86, S * 0.74, S); g.fill();
    g.strokeStyle = 'rgba(255,236,190,0.7)'; g.setLineDash([14, 14]); g.lineWidth = 3;
    g.beginPath(); g.moveTo(S * 0.55, S); g.quadraticCurveTo(S * 0.57, S * 0.86, S * 0.615, S * 0.765); g.stroke(); g.setLineDash([]);
  }
  // film grain + vignette
  const img = g.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (r() - 0.5) * 16;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const vg = g.createRadialGradient(S / 2, S / 2, S * 0.35, S / 2, S / 2, S * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,30,0.34)');
  g.fillStyle = vg; g.fillRect(0, 0, S, S);
  // honest label
  g.font = `600 ${Math.round(S * 0.032)}px "Nunito Sans", system-ui, sans-serif`;
  g.textAlign = 'right'; g.textBaseline = 'bottom';
  g.fillStyle = 'rgba(255,255,255,0.78)';
  g.fillText('SAMPLE PHOTO', S - S * 0.035, S - S * 0.03);
  photoCache.set(key, c);
  return c;
}

const urlCache = new Map();
export function placeholderURL(index, size = 600) {
  const key = index + ':' + size;
  if (!urlCache.has(key)) urlCache.set(key, placeholderPhoto(index, size).toDataURL('image/jpeg', 0.86));
  return urlCache.get(key);
}

/* <img> that falls back to the painted sample when src is empty or broken. */
export function photoImg(photo, index, { size = 600, className = '' } = {}) {
  const img = new Image();
  img.decoding = 'async';
  img.alt = photo.alt || photo.caption || 'Photo';
  if (className) img.className = className;
  const fallback = () => { img.onerror = null; img.dataset.placeholder = '1'; img.src = placeholderURL(index, size); };
  if (photo.src) { img.onerror = fallback; img.src = photo.src; } else fallback();
  return img;
}

/* Promise for something drawable on a canvas (image or placeholder canvas). */
export function loadDrawable(src, index, size = 1080) {
  return new Promise((resolve) => {
    if (!src) return resolve({ image: placeholderPhoto(index, size), placeholder: true });
    const img = new Image();
    img.onload = () => resolve({ image: img, placeholder: false });
    img.onerror = () => resolve({ image: placeholderPhoto(index, size), placeholder: true });
    img.src = src;
  });
}
