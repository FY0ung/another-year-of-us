// Fireworks: a pooled, CPU-simulated particle system drawn as additive HDR points.
// Every spark has its own velocity, drag, gravity and lifetime; "stars" shed
// short-lived embers behind them, which is what makes the trails.
import * as THREE from 'three';
import { rand, clamp } from './util.js';

const STRIDE = 16;
// px py pz | vx vy vz | r g b | life maxLife | size drag grav | kind seed
const KIND = { SPARK: 0, STAR: 1, GLITTER: 2, ROCKET: 3, EMBER: 4 };

const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
export const STYLES = ['chrysanthemum', 'peony', 'starburst', 'glitter', 'heart'];
export const STYLE_NAMES = {
  chrysanthemum: 'golden chrysanthemum', peony: 'soft pink peony', starburst: 'lavender starburst',
  glitter: 'champagne glitter', heart: 'a rare little heart',
};
const TINT = {
  chrysanthemum: C(0xffc56a), peony: C(0xff9fb0), starburst: C(0xb39bff), glitter: C(0xffe2b4), heart: C(0xff8fa6),
};

export class Fireworks {
  constructor(scene, camera, { max = 24000, lights = 3, density = 1 } = {}) {
    this.scene = scene; this.camera = camera;
    this.max = max; this.density = density;
    this.count = 0;
    this.data = new Float32Array(max * STRIDE);
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.time = 0;
    this.rockets = [];
    this.pending = [];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, fog: false,
      // at night sparks only add light (alpha 0); by day they also cover the bright sky behind them, or they would vanish into it
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uScale: { value: 600 }, uDay: { value: 0 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize; uniform float uScale; varying vec3 vC;
        void main(){
          vC = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 96.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying vec3 vC; uniform float uDay;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float core = smoothstep(0.5, 0.0, d);
          float bright = min(1.0, max(vC.r, max(vC.g, vC.b))), cover = smoothstep(0.0, 0.3, core) * bright;
          vec3 byDay = vC / max(bright, 0.001) * cover;                      // a dying spark turns clear, not dark
          gl_FragColor = vec4(mix(vC * (pow(core, 2.2) + 0.25 * core), byDay, uDay), cover * uDay);
        }`,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);

    // a few pooled lights so each burst actually lights the hill and cottage
    this.lights = [];
    for (let i = 0; i < lights; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 70, 1.6);
      scene.add(l);
      this.lights.push({ light: l, life: 0, max: 1, peak: 0 });
    }
  }

  setViewport(heightPx, fovDeg) {
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
  }

  /* 0 at night, 1 in full daylight. */
  setSky(day) { this.material.uniforms.uDay.value = day; }

  get active() { return this.count > 0 || this.rockets.length > 0 || this.pending.length > 0; }

  /* low-level emit */
  emit(px, py, pz, vx, vy, vz, color, life, size, drag, grav, kind) {
    let i = this.count;
    if (i >= this.max) i = Math.floor(Math.random() * this.max); else this.count++;
    const d = this.data, o = i * STRIDE;
    d[o] = px; d[o + 1] = py; d[o + 2] = pz;
    d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = color.r; d[o + 7] = color.g; d[o + 8] = color.b;
    d[o + 9] = 0; d[o + 10] = life;
    d[o + 11] = size; d[o + 12] = drag; d[o + 13] = grav;
    d[o + 14] = kind; d[o + 15] = Math.random() * 100;
  }

  /* A small puff of sparks: mug toast, star landing, discoveries. */
  sparkle(p, { color = 0xffdda3, count = 26, speed = 1.4, size = 0.07, life = 0.9, up = 0.6 } = {}) {
    const c = C(color, 2.2);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(speed * rand(0.3, 1));
      this.emit(p.x, p.y, p.z, v.x, v.y + up, v.z, c, life * rand(0.6, 1.2), size * rand(0.6, 1.3), 2.4, 0.5, i % 3 ? KIND.SPARK : KIND.GLITTER);
    }
  }

  /* A single ember, used for the wish star's tail. */
  ember(p, color = 0xffe2a6, spread = 0.2, size = 0.3, life = 1.2) {
    const c = C(color, 1.8);
    this.emit(p.x + rand(-spread, spread), p.y + rand(-spread, spread), p.z + rand(-spread, spread),
      rand(-spread, spread), rand(-spread, spread), rand(-spread, spread), c, life * rand(0.5, 1.2), size * rand(0.5, 1.2), 1.2, 0.15, KIND.GLITTER);
  }

  /* Send a shell from `from` up to `to`, where it opens. Returns a promise for the burst. */
  launch({ from, to, style = 'chrysanthemum', scale = 1, delay = 0, onBurst = null, quiet = false }) {
    return new Promise((resolve) => {
      this.pending.push({ at: this.time + delay, from: from.clone(), to: to.clone(), style, scale, onBurst, resolve, quiet });
    });
  }

  _startRocket(job) {
    const dist = job.from.distanceTo(job.to);
    const dur = clamp(dist / 11, 0.75, 1.9);
    this.rockets.push({ ...job, t: 0, dur, wobble: rand(6.3), pos: job.from.clone() });
    this.onLaunch && this.onLaunch(job);
  }

  burst(p, style, scale = 1) {
    const n = (k) => Math.max(8, Math.round(k * this.density));
    const cam = this.camera;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const upv = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const dir = new THREE.Vector3();
    const s = scale;
    const E = (v, color, life, size, drag, grav, kind) => this.emit(p.x, p.y, p.z, v.x, v.y, v.z, color, life, size, drag, grav, kind);

    // a brief white heart at the centre of every shell
    for (let i = 0; i < n(9); i++) { dir.randomDirection().multiplyScalar(rand(0.4, 2.2) * s); E(dir, C(0xfff0d8, 1.7), rand(0.25, 0.5), 0.38 * s, 3, 0, KIND.SPARK); }

    if (style === 'chrysanthemum') {
      const gold = C(0xffad3d, 1.55), deep = C(0xff7a1c, 1.45);
      for (let i = 0; i < n(150); i++) {
        dir.randomDirection().multiplyScalar(rand(6.4, 7.8) * s);
        E(dir, i % 5 === 0 ? deep : gold, rand(1.9, 2.6), 0.2 * s, 1.55, 0.32, KIND.STAR);
      }
      for (let i = 0; i < n(50); i++) { dir.randomDirection().multiplyScalar(rand(2, 3.6) * s); E(dir, C(0xffe2a8, 1.4), rand(1.2, 1.8), 0.14 * s, 1.8, 0.3, KIND.GLITTER); }
    } else if (style === 'peony') {
      const pink = C(0xff6a90, 1.5), pale = C(0xffb0c2, 1.4), lav = C(0xa588ff, 1.45);
      for (let i = 0; i < n(170); i++) {
        dir.randomDirection().multiplyScalar(rand(5.9, 6.5) * s);
        E(dir, i % 3 ? pink : pale, rand(1.5, 2.0), 0.3 * s, 1.85, 0.22, KIND.SPARK);
      }
      for (let i = 0; i < n(60); i++) { dir.randomDirection().multiplyScalar(rand(2.4, 2.9) * s); E(dir, lav, rand(1.3, 1.7), 0.26 * s, 1.9, 0.2, KIND.SPARK); }
    } else if (style === 'starburst') {
      const lav = C(0x9575ff, 1.75), white = C(0xd6caff, 1.6);
      const rays = n(26);
      for (let r = 0; r < rays; r++) {
        dir.randomDirection();
        for (let k = 0; k < 7; k++) {
          const sp = (3.5 + k * 1.25) * s;
          this.emit(p.x, p.y, p.z, dir.x * sp, dir.y * sp, dir.z * sp, k > 4 ? white : lav, rand(1.1, 1.4), (0.13 + k * 0.022) * s, 2.3, 0.16, k === 6 ? KIND.STAR : KIND.SPARK);
        }
      }
    } else if (style === 'glitter') {
      const champ = C(0xffcf88, 1.5);
      for (let i = 0; i < n(95); i++) {
        dir.randomDirection(); dir.y = dir.y * 0.8 + 0.25; dir.normalize().multiplyScalar(rand(4.2, 5.6) * s);
        E(dir, champ, rand(2.7, 3.5), 0.17 * s, 1.05, 0.95, KIND.STAR);
      }
      for (let i = 0; i < n(70); i++) { dir.randomDirection().multiplyScalar(rand(1.5, 4.5) * s); E(dir, C(0xffe6bc, 1.5), rand(1.8, 3.0), 0.13 * s, 1.3, 0.7, KIND.GLITTER); }
    } else if (style === 'heart') {
      const pink = C(0xff5a86, 1.7), pale = C(0xffa6bc, 1.5);
      const N = n(120);
      for (const [k, col, grp] of [[1, pink, N], [0.56, pale, Math.round(N * 0.5)]]) {
        for (let i = 0; i < grp; i++) {
          const t = (i / grp) * Math.PI * 2;
          const hx = 16 * Math.pow(Math.sin(t), 3) / 16;
          const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.15;
          const sp = 6.6 * s * k;
          dir.set(0, 0, 0).addScaledVector(right, hx * sp).addScaledVector(upv, hy * sp);
          dir.x += rand(-0.08, 0.08); dir.y += rand(-0.08, 0.08); dir.z += rand(-0.08, 0.08);
          E(dir, col, rand(2.1, 2.5), 0.27 * s, 1.9, 0.1, KIND.SPARK);
        }
      }
    }
    this._flash(p, TINT[style], style === 'heart' ? 0.8 : 1);
  }

  _flash(p, color, k = 1) {
    let slot = this.lights[0];
    for (const l of this.lights) if (l.life <= 0) { slot = l; break; } else if (l.life < slot.life) slot = l;
    if (!slot) return;
    slot.light.color.copy(color);
    slot.light.position.copy(p);
    slot.life = slot.max = 1.4; slot.peak = 170 * k;
  }

  update(dt, calm = false) {
    dt = Math.min(dt, 1 / 24);
    this.time += dt;

    for (let i = this.pending.length - 1; i >= 0; i--) {
      if (this.pending[i].at <= this.time) { this._startRocket(this.pending[i]); this.pending.splice(i, 1); }
    }

    // rockets
    const tmp = new THREE.Vector3();
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const k = clamp(r.t / r.dur, 0, 1);
      const e = 1 - Math.pow(1 - k, 2.2);                          // fast start, eases as it reaches the top
      r.pos.lerpVectors(r.from, r.to, e);
      r.pos.x += Math.sin(k * 9 + r.wobble) * 0.07 * (1 - k);
      const tint = TINT[r.style];
      this.emit(r.pos.x, r.pos.y, r.pos.z, 0, 0, 0, C(0xffe9c4, 1.8), 0.09, 0.3, 0, 0, KIND.ROCKET);
      const tail = calm ? 1 : 3;
      for (let j = 0; j < tail; j++) {
        tmp.set(rand(-0.25, 0.25), rand(-1.2, -0.2), rand(-0.25, 0.25));
        this.emit(r.pos.x, r.pos.y, r.pos.z, tmp.x, tmp.y, tmp.z, C(0xffd9a0).lerp(tint, 0.35).multiplyScalar(1.15), rand(0.4, 0.95), rand(0.07, 0.14), 1.0, 0.5, KIND.GLITTER);
      }
      if (k >= 1) {
        this.rockets.splice(i, 1);
        this.burst(r.to, r.style, r.scale);
        r.onBurst && r.onBurst(r);
        this.onBurst && this.onBurst(r);
        r.resolve(r);
      }
    }

    // particles
    const d = this.data, G = 9.2;
    const start = this.count;
    const emberRate = calm ? 12 : 30;
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE;
      const life = (d[o + 9] += dt);
      if (life >= d[o + 10]) {
        // swap-remove
        this.count--;
        if (i !== this.count) d.copyWithin(o, this.count * STRIDE, this.count * STRIDE + STRIDE);
        i--;
        continue;
      }
      const drag = Math.exp(-d[o + 12] * dt);
      d[o + 3] *= drag; d[o + 4] = d[o + 4] * drag - G * d[o + 13] * dt; d[o + 5] *= drag;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      const kind = d[o + 14];
      if (kind === KIND.STAR && i < start && Math.random() < emberRate * dt && this.count < this.max - 8) {
        const t = life / d[o + 10];
        if (t < 0.82) {
          const e = this.count++ * STRIDE;
          d[e] = d[o]; d[e + 1] = d[o + 1]; d[e + 2] = d[o + 2];
          d[e + 3] = d[o + 3] * 0.08 + (Math.random() - 0.5) * 0.25; d[e + 4] = d[o + 4] * 0.08 + (Math.random() - 0.5) * 0.25; d[e + 5] = d[o + 5] * 0.08 + (Math.random() - 0.5) * 0.25;
          d[e + 6] = d[o + 6] * 0.55; d[e + 7] = d[o + 7] * 0.5; d[e + 8] = d[o + 8] * 0.45;
          d[e + 9] = 0; d[e + 10] = 0.45 + Math.random() * 0.75;
          d[e + 11] = d[o + 11] * 0.62; d[e + 12] = 0.9; d[e + 13] = 0.22;
          d[e + 14] = d[o + 13] > 0.6 ? KIND.GLITTER : KIND.EMBER; d[e + 15] = Math.random() * 100;
        }
      }
    }

    // write render buffers
    const pos = this.pos, col = this.col, size = this.size, T = this.time;
    for (let i = 0; i < this.count; i++) {
      const o = i * STRIDE, t = d[o + 9] / d[o + 10], kind = d[o + 14];
      let a;
      if (kind === KIND.STAR) a = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      else if (kind === KIND.ROCKET) a = 1;
      else a = Math.pow(1 - t, 1.5);
      if (kind === KIND.GLITTER && !calm) a *= Math.sin(T * 34 + d[o + 15] * 7) > 0.1 ? 1.25 : 0.18;
      // white-hot at birth, settling into its colour
      const hot = kind === KIND.SPARK || kind === KIND.STAR ? Math.max(0, 1 - t * 9) * 0.7 : 0;
      pos[i * 3] = d[o]; pos[i * 3 + 1] = d[o + 1]; pos[i * 3 + 2] = d[o + 2];
      col[i * 3] = (d[o + 6] + hot) * a; col[i * 3 + 1] = (d[o + 7] + hot) * a; col[i * 3 + 2] = (d[o + 8] + hot) * a;
      size[i] = d[o + 11] * (0.6 + 0.4 * a);
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.count);
    if (this.count > 0) {
      g.attributes.position.clearUpdateRanges(); g.attributes.position.addUpdateRange(0, this.count * 3); g.attributes.position.needsUpdate = true;
      g.attributes.aColor.clearUpdateRanges(); g.attributes.aColor.addUpdateRange(0, this.count * 3); g.attributes.aColor.needsUpdate = true;
      g.attributes.aSize.clearUpdateRanges(); g.attributes.aSize.addUpdateRange(0, this.count); g.attributes.aSize.needsUpdate = true;
    }

    for (const l of this.lights) {
      if (l.life > 0) {
        l.life -= dt;
        const k = Math.max(0, l.life / l.max);
        l.light.intensity = l.peak * k * k * (calm ? 0.5 : 1);
      } else l.light.intensity = 0;
    }
  }
}
