// The procedural environment: sky, hill, cottage, trees, lights.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { mulberry32, smooth } from './util.js';
import { PAL, CLAY, clay, satin, brass, add, rbox, ball, rod, turned, puff, flowerGeo, contact, group, mergeStatic } from './kit.js';
import { buildCottage } from './cottage.js';

export const HORIZON = 0x3a4875;

/* ── Terrain ──────────────────────────────────────────────────────────────── */
export const PLATEAU = 9.2;
export function groundY(x, z) {
  const r = Math.hypot(x, z);
  if (r <= PLATEAU) return 0;
  const f = (r - PLATEAU) / 12;
  return -Math.pow(f, 1.85) * 8 + Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.28 * Math.min(1, f * 3);
}

export function dirFromAngles(yawDeg, elevDeg) {
  const y = THREE.MathUtils.degToRad(yawDeg), e = THREE.MathUtils.degToRad(elevDeg);
  return new THREE.Vector3(Math.sin(y) * Math.cos(e), Math.sin(e), -Math.cos(y) * Math.cos(e));
}

/* ── World ────────────────────────────────────────────────────────────────── */
export function buildWorld(scene, Q) {
  const rng = mulberry32(2027);
  const R = (a = 1, b) => (b === undefined ? rng() * a : a + rng() * (b - a));
  const updaters = [];
  const world = { anchors: {}, updaters, parts: {}, glow: { lamp: 1, stars: 1, flies: 1 } };       // glow: how lit things are, 0 by day to 1 at night
  const sky3 = world.parts.sky = {};                          // everything js/daylight.js turns through the day

  scene.fog = new THREE.FogExp2(HORIZON, 0.0058);

  /* Sky dome */
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x070b1f) }, mid: { value: new THREE.Color(0x18213f) },
      hor: { value: new THREE.Color(HORIZON) }, haze: { value: new THREE.Color(0x8f86c4) },
      shine: { value: new THREE.Color(0x000000) }, sunAt: { value: new THREE.Vector3(0, -1, 0) },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 top, mid, hor, haze, shine, sunAt;
      void main(){
        float h = normalize(vDir).y;
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.3, h));
        c = mix(c, top, smoothstep(0.22, 0.85, h));
        c += haze * 0.09 * exp(-abs(h) * 11.0);
        c = mix(c, hor, smoothstep(0.02, -0.12, h));
        float near = max(0.0, dot(normalize(vDir), sunAt));
        c += shine * (0.5 * pow(near, 7.0) + 0.6 * pow(near, 70.0));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), skyMat);
  sky.renderOrder = -10;
  scene.add(sky);
  sky3.dome = skyMat.uniforms;

  /* Stars */
  {
    const N = Q.stars;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N);
    const tints = [new THREE.Color(0xfff6e6), new THREE.Color(0xcfdcff), new THREE.Color(0xffe2cf), new THREE.Color(0xe2d8ff)];
    for (let i = 0; i < N; i++) {
      // a soft band of extra stars crossing the sky
      let v;
      if (i % 4 === 0) {
        const a = R(Math.PI * 2), off = (R() + R() + R() - 1.5) * 0.22;
        v = new THREE.Vector3(Math.cos(a), off, Math.sin(a)).applyAxisAngle(new THREE.Vector3(0.3, 0, 1).normalize(), 0.95);
      } else {
        const u = R(), th = R(Math.PI * 2);
        v = new THREE.Vector3(Math.sqrt(1 - u * u) * Math.cos(th), u, Math.sqrt(1 - u * u) * Math.sin(th));
      }
      if (v.y < 0.02) v.y = 0.02 + Math.abs(v.y);
      v.normalize().multiplyScalar(820);
      pos.set([v.x, v.y, v.z], i * 3);
      const big = R() > 0.94;
      const c = tints[Math.floor(R(tints.length))].clone().multiplyScalar(big ? R(1.2, 1.9) : R(0.35, 1.0));
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = big ? R(2.6, 4.2) : R(1.0, 2.3);
      phase[i] = R(10);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uTime: { value: 0 }, uPx: { value: Q.dpr }, uTwinkle: { value: 1 }, uFade: { value: 1 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aPhase;
        uniform float uTime, uPx, uTwinkle, uFade; varying vec3 vC;
        void main(){
          float tw = 1.0 + uTwinkle * 0.38 * sin(uTime * (0.5 + fract(aPhase) * 1.7) + aPhase * 6.283);
          float wait = 0.65 * (1.0 - smoothstep(1.0, 3.2, aSize));      // the big ones come out first
          vC = aColor * tw * smoothstep(wait, wait + 0.35, uFade);
          gl_PointSize = aSize * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d); gl_FragColor = vec4(vC * a * a, 1.0); }`,
    });
    const stars = new THREE.Points(geo, mat);
    stars.frustumCulled = false;
    stars.renderOrder = -9;
    scene.add(stars);
    world.parts.starsMat = mat; sky3.stars = stars;
    updaters.push((t) => { mat.uniforms.uTime.value = t; });
  }

  /* Sun and moon. js/daylight.js moves them. */
  const moonDir = dirFromAngles(-34, 30);                     // where the light comes from
  {
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.moonTexture(), fog: false, depthWrite: false, transparent: true }));
    moon.position.copy(dirFromAngles(-41, 13)).multiplyScalar(780);
    moon.scale.setScalar(190);
    moon.renderOrder = -8;
    scene.add(moon);
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.sunTexture(), fog: false, depthWrite: false, transparent: true }));
    sun.scale.setScalar(230); sun.renderOrder = -8; scene.add(sun);
    moon.userData.far = 780; sun.userData.far = 790;
    Object.assign(sky3, { moon, sun, moonDir, moonColor: new THREE.Color(0xbfcdff) });
  }

  /* Distant mountains: two silhouette ridges fading into the haze. */
  function ridge(radius, baseY, height, color, seed) {
    const r2 = mulberry32(seed);
    const ph = [r2() * 6, r2() * 6, r2() * 6, r2() * 6];
    const seg = 220, pos = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const n = 0.5 * Math.abs(Math.sin(a * 3 + ph[0])) + 0.28 * Math.abs(Math.sin(a * 7 + ph[1])) + 0.14 * Math.abs(Math.sin(a * 17 + ph[2])) + 0.08 * Math.sin(a * 41 + ph[3]);
      const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
      pos.push(x, baseY - 60, z, x, baseY + height * (0.25 + n), z);
      if (i < seg) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: true }));
    scene.add(m);
    return m;
  }
  sky3.ridges = [ridge(330, -8, 52, 0x2a3660, 5), ridge(210, -10, 23, 0x1f2a4e, 9), ridge(120, -12, 8.5, 0x182142, 13)].map((m) => m.material);

  /* Valley floor, lost in haze */
  {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 48), new THREE.MeshBasicMaterial({ color: 0x18213f, fog: true }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -12;
    scene.add(floor);
    sky3.valley = floor.material;
  }

  /* Clouds */
  {
    const group = new THREE.Group();
    for (let i = 0; i < Q.clouds; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: TX.cloudTexture(i + 1), color: i % 3 === 0 ? 0xa79cd0 : 0x7f90b8, opacity: R(0.14, 0.3),
        transparent: true, depthWrite: false, fog: false,
      }));
      const a = R(Math.PI * 2), rad = R(420, 720);
      s.position.set(Math.cos(a) * rad, R(110, 330), Math.sin(a) * rad);
      const w = R(230, 430);
      s.scale.set(w, w * 0.42, 1);
      s.renderOrder = -7;
      s.userData = { opacity: s.material.opacity, other: i % 3 === 0 };
      group.add(s);
    }
    scene.add(group);
    sky3.clouds = group.children;
    updaters.push((t, dt, calm) => { if (!calm) group.rotation.y += dt * 0.0035; });
  }

  /* Lights, as they are at night. moonLight is the sun's light too: one lamp, one shadow, handed over at dusk. */
  const hemi = new THREE.HemisphereLight(0x8d9cc9, 0x232a4a, 0.85);
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xbfcdff, 1.9);
  moonLight.position.copy(moonDir).multiplyScalar(40).add(new THREE.Vector3(0, 6, 0));
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(moonLight.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 4, far: 90 });
  moonLight.shadow.autoUpdate = false; moonLight.shadow.needsUpdate = true;         // refreshed every few frames by the main loop
  moonLight.shadow.bias = -0.0005; moonLight.shadow.normalBias = 0.035;
  scene.add(moonLight);
  const fill = new THREE.DirectionalLight(0xc4bdf0, 0.7);
  fill.position.set(10, 9, 16);
  scene.add(fill);
  // a warm key from over the viewer's shoulder, so the little house glows against the night.
  // Its shadow map is only redrawn when the front door moves.
  const key = new THREE.SpotLight(0xffdfb8, 470, 34, 0.42, 0.85, 2);
  key.position.set(4.6, 9.4, 13.4); key.target.position.set(-2.5, 1.7, -0.8);
  key.castShadow = true; key.shadow.mapSize.set(Q.mobile ? 1024 : 2048, Q.mobile ? 1024 : 2048);
  key.shadow.camera.near = 6; key.shadow.camera.far = 28; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  key.shadow.autoUpdate = false; key.shadow.needsUpdate = true;
  scene.add(key, key.target);
  world.parts.key = key;
  world.parts.lights = { hemi, moonLight, fill, key };

  /* The hill */
  {
    const rings = 36, segs = 96, Rmax = 28;
    const pos = [], col = [], sunny = [], uv = [], idx = [];
    const c1 = new THREE.Color(0x6f9a86), c2 = new THREE.Color(0x5a8580), c3 = new THREE.Color(0x86ac8e), deep = new THREE.Color(0x2a3a63);
    const d1 = new THREE.Color(0x9cc58a), d2 = new THREE.Color(0x8abb8c), d3 = new THREE.Color(0xb4d298), pale = new THREE.Color(0x8fbfa6);
    for (let i = 0; i <= rings; i++) {
      const rr = Math.pow(i / rings, 1.12) * Rmax;
      for (let j = 0; j < segs; j++) {
        const a = (j / segs) * Math.PI * 2, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
        pos.push(x, groundY(x, z), z);
        uv.push(x * 0.22, z * 0.22);
        const n = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 0.5) * Math.cos(z * 0.8 - x * 0.3);
        const patch = 0.5 + 0.5 * Math.sin(x * 2.1) * Math.sin(z * 1.7 + 1), edge = smooth(PLATEAU - 1, 24, rr) * 0.9;
        const c = c1.clone().lerp(c2, n).lerp(c3, patch).lerp(deep, edge), d = d1.clone().lerp(d2, n).lerp(d3, patch).lerp(pale, edge);
        col.push(c.r, c.g, c.b); sunny.push(d.r, d.g, d.b);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
      const a = i * segs + j, b = i * segs + ((j + 1) % segs), c = (i + 1) * segs + j, d = (i + 1) * segs + ((j + 1) % segs);
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('sunny', new THREE.Float32BufferAttribute(sunny, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, clay(0xffffff, { vertexColors: true, bumpScale: 0.8, roughness: 1 }));
    ground.receiveShadow = true;
    // moonlit grass and sunlit grass, blended by the time of day
    sky3.ground = { value: 0 };
    ground.material.onBeforeCompile = (s) => {
      s.uniforms.uSunny = sky3.ground;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 sunny; uniform float uSunny;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(vColor.rgb, sunny, uSunny);');
    };
    scene.add(ground);
    world.parts.ground = ground;
  }

  /* Cottage */
  const cottage = buildCottage(world, updaters, Q);
  cottage.group.position.set(-2.75, 0, -1.9);
  cottage.group.rotation.y = -0.14;
  cottage.group.scale.setScalar(1.17);
  scene.add(cottage.group);
  cottage.group.updateMatrixWorld(true);
  world.cottage = cottage;
  const cw = (x, y, z) => cottage.group.localToWorld(new THREE.Vector3(x, y, z));
  const cv = (v) => cottage.group.localToWorld(v.clone());
  world.anchors.cottage = cv(cottage.knock);
  world.anchors.doorstep = cv(cottage.doorstep); world.anchors.doorway = cv(cottage.look);
  world.anchors.chimney = cv(cottage.chimney);
  const steps = cv(cottage.steps);

  /* Clear zones so nothing grows through furniture */
  const keepOut = [
    [-2.75, -1.9, 3.7], [steps.x, steps.z - 0.6, 1.7], [-3.6, 1.2, 2.3], [3.4, 1.6, 1.9], [-6.1, 3.7, 1.3], [6.4, -1.6, 0.9], [5.0, -5.2, 1.5],
  ];
  const free = (x, z, pad = 0) => keepOut.every(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) > kr + pad);
  world.free = free;

  /* Trees: gumdrop pines and puffball blossoms, all soft silhouettes */
  const sway = [];
  const trunkMat = satin(0xc79f86, { glow: 0.05 });
  const pineMats = [0x7db5a0, 0x8dc2a4, 0x72a79c].map((c) => satin(c, { glow: 0.05 }));
  const tierGeo = [[1.0, 1.15], [0.82, 1.08], [0.6, 1.0]].map(([r, h]) => turned([[0, 0.06], [r * 0.6, 0.02], [r * 0.93, 0.03], [r, 0.13], [r * 0.9, 0.28], [r * 0.55, h * 0.62], [r * 0.24, h * 0.9], [0, h]], 26, 22));
  function pine(x, z, s = 1) {
    const g = group(scene, [x, groundY(x, z) - 0.05, z]);
    add(g, rod(0.15 * s, 0.9 * s, 12), trunkMat);
    const top = group(g), mat = pineMats[Math.floor(R(3))];
    tierGeo.forEach((geo, i) => add(top, geo, mat, { p: [0, (0.5 + i * 0.68) * s, 0], s: 0.92 * s, r: [R(-0.03, 0.03), R(3), R(-0.03, 0.03)] }));
    mergeStatic(top);
    contact(g, 2.6 * s, 2.6 * s, { p: [0, 0.05, 0], strength: 0.5 });
    g.rotation.z = R(-0.03, 0.03);
    sway.push([top, R(6), 0.01]);
  }
  function roundTree(x, z, s, color, accent) {
    const g = group(scene, [x, groundY(x, z) - 0.05, z]);
    add(g, turned([[0.26, 0], [0.17, 0.16], [0.13, 0.6], [0.14, 1.2], [0.1, 1.7]].map(([a, b]) => [a * s, b * s]), 16), trunkMat);
    const top = group(g), a = satin(color, { glow: 0.08 }), b = satin(accent, { glow: 0.08 }), seed = Math.round(x * 10) + 200;
    [[0, 2.2, 0, 0.92, a], [0.68, 1.84, 0.12, 0.62, b], [-0.66, 1.92, 0.02, 0.64, a], [0.1, 1.74, 0.6, 0.56, a], [-0.1, 1.9, -0.58, 0.54, b], [0.34, 2.72, 0.05, 0.5, a], [-0.3, 2.62, 0.18, 0.44, b]]
      .forEach(([bx, by, bz, br, m], i) => add(top, puff(br * s, seed + i, 4, 0.035), m, { p: [bx * s, by * s, bz * s] }));
    mergeStatic(top);
    contact(g, 3 * s, 3 * s, { p: [0, 0.05, 0], strength: 0.5 });
    sway.push([top, R(6), 0.008]);
  }
  [[-8.4, -5.0, 1.35], [-6.4, -7.4, 1.7], [-1.0, -8.6, 1.6], [2.4, -8.8, 1.25], [9.2, 0.6, 1.25], [10.6, 5.6, 1.1],
    [-10.6, 5.6, 1.3], [-11.8, -6, 1.7], [10.8, -6.2, 1.7], [13, 2.2, 1.45], [-13, 2, 1.5], [4.5, -12.5, 1.8], [-4.5, -13, 1.9],
    [12.6, 9.8, 1.3], [-12.6, 10.4, 1.4], [8.4, -9.8, 1.4]].forEach(([x, z, s]) => pine(x, z, s));
  roundTree(-8.0, 1.5, 1.08, 0xf2b9c4, 0xf7ccd2);
  roundTree(8.1, -7.4, 0.95, 0xa9cf9a, 0xbbdaa6);
  roundTree(-9.0, 7.0, 0.8, 0xc6b5e6, 0xd6c9ee);
  updaters.push((t, dt, calm) => { if (calm) return; for (const [top, ph, amp] of sway) { top.rotation.z = Math.sin(t * 0.7 + ph) * amp; top.rotation.x = Math.cos(t * 0.53 + ph) * amp * 0.7; } });

  /* A few low bushes tucked against the house */
  {
    const beds = group(scene), leaf = satin(CLAY.leaf, { glow: 0.07 }), deep = satin(CLAY.leafDeep, { glow: 0.07 });
    const { petals, heart } = flowerGeo(0.07);
    const v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
    [[2.78, 0.85, 0.42, CLAY.pink], [2.86, -0.1, 0.36, CLAY.white], [2.76, -1.0, 0.42, CLAY.lavender], [-2.78, 0.7, 0.44, CLAY.white], [-2.8, -0.3, 0.38, CLAY.pink]].forEach(([lx, lz, r, tint], k) => {
      const c = cw(lx, 0, lz), b = group(beds, [c.x, 0, c.z]);
      add(b, puff(r, 70 + k, 4, 0.05), k % 2 ? leaf : deep, { p: [0, r * 0.62, 0], s: [1.12, 0.92, 1.12] });
      add(b, puff(r * 0.62, 80 + k, 3, 0.05), k % 2 ? deep : leaf, { p: [r * 0.72, r * 0.42, r * 0.42] });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, y = 0.82 - i * 0.1;
        v.set(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
        e.setFromQuaternion(q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
        const pos = [v.x * r * 1.13, r * 0.62 + v.y * r * 0.93, v.z * r * 1.13];
        add(b, petals, satin(tint, { glow: 0.14, bumpScale: 0 }), { p: pos, r: [e.x, e.y, e.z], receive: false });
        add(b, heart, satin(CLAY.butter, { glow: 0.2, bumpScale: 0 }), { p: pos, r: [e.x, e.y, e.z], cast: false, receive: false });
      }
      contact(b, r * 3.6, r * 3.6, { strength: 0.6 });
    });
    mergeStatic(beds);
  }

  /* Rounded stepping stones */
  {
    const S = [steps.x, steps.z];
    const paths = [
      [S, [steps.x + 0.55, steps.z + 0.75], [0.0, 3.75], [1.2, 3.6], [2.3, 3.1]],
      [[steps.x - 0.15, steps.z + 0.85], [-3.4, 4.1], [-4.7, 4.35]],
      [[4.9, 0.8], [5.6, 0.0], [6.0, -0.7]],
      [[6.0, -2.5], [5.7, -3.4], [5.3, -4.0]],
    ];
    const pts = [];
    for (const path of paths) {
      const curve = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = Math.max(2, Math.round(curve.getLength() / 0.6));
      for (let k = 0; k <= n; k++) { const v = curve.getPointAt(k / n); if (pts.every(([x, z]) => Math.hypot(x - v.x, z - v.z) > 0.42)) pts.push([v.x + R(-0.04, 0.04), v.z + R(-0.04, 0.04)]); }
    }
    const geo = turned([[0, 1], [0.6, 0.99], [0.88, 0.86], [1, 0.45], [0.97, 0]], 22, 14);
    const inst = new THREE.InstancedMesh(geo, satin(0xffffff, { glow: 0 }), pts.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), tones = [0xefe2dc, 0xe2d6ec, 0xf3e4cf];
    pts.forEach(([x, z], i) => {
      q.setFromEuler(new THREE.Euler(0, R(6), 0));
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(R(0.23, 0.28), 0.055, R(0.19, 0.23)));
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, c.set(tones[i % 3]).multiplyScalar(R(0.86, 0.98)));
    });
    inst.receiveShadow = true; inst.castShadow = true;
    scene.add(inst);
  }

  /* Grass tufts + flowers */
  {
    const leafGeo = (rz, ry, h) => { const g = ball(0.5, 6, 5).scale(0.075, h, 0.045); g.translate(0, h * 0.46, 0); g.rotateZ(rz); g.rotateY(ry); return g; };
    const tuft = mergeGeometries([leafGeo(0.12, 0, 0.27), leafGeo(-0.55, 0.5, 0.2), leafGeo(0.6, 0.3, 0.19), leafGeo(-0.4, 2.0, 0.16)]);
    const n = Math.round(Q.grass * 0.6);
    const inst = new THREE.InstancedMesh(tuft, clay(0xffffff, { bumpScale: 0 }), n);
    inst.castShadow = false;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    let placed = 0, guard = 0;
    while (placed < n && guard++ < n * 20) {
      const a = R(Math.PI * 2), rr = Math.sqrt(R()) * 13.5, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (!free(x, z, -0.25)) continue;
      const s = R(0.55, 1.0);
      q.setFromEuler(new THREE.Euler(0, R(6), 0));
      m.compose(new THREE.Vector3(x, groundY(x, z) - 0.01, z), q, new THREE.Vector3(s, s * R(0.8, 1.3), s));
      inst.setMatrixAt(placed, m);
      inst.setColorAt(placed, c.set(R() > 0.5 ? 0x97c4a4 : 0x86b5a0).multiplyScalar(R(0.9, 1.1)));
      placed++;
    }
    inst.count = placed; inst.receiveShadow = true;
    scene.add(inst);

    // miniature clay flowers in loose clusters
    const { petals, heart } = flowerGeo(0.1);
    const stem = mergeGeometries([rod(0.013, 0.24, 6), ball(0.04, 8, 6).scale(1.5, 0.4, 0.7).translate(0.05, 0.07, 0), ball(0.035, 8, 6).scale(1.5, 0.4, 0.7).translate(-0.045, 0.1, 0.01)].map((q2) => q2.toNonIndexed()));
    const clusters = [[-0.2, 4.7, 6], [0.9, 0.9, 5], [1.9, 4.6, 6], [4.8, 3.9, 6], [7.2, 0.7, 5], [6.6, -3.6, 5], [3.4, -6.4, 6], [-6.9, -0.9, 6],
      [-4.6, 5.6, 6], [2.2, 7.2, 7], [-2.6, 6.6, 7], [7.6, 3.4, 5], [1.7, -5.6, 5], [5.6, 6.4, 6], [-7.6, 5.0, 5], [-0.4, 9.0, 6]];
    world.flowerbeds = clusters;
    const total = clusters.reduce((q2, c2) => q2 + c2[2], 0);
    const heads = new THREE.InstancedMesh(petals, clay(0xffffff, { bumpScale: 0, emissive: 0xffffff, emissiveIntensity: 0.07 }), total);
    const hearts = new THREE.InstancedMesh(heart, satin(CLAY.butter, { glow: 0.2, bumpScale: 0 }), total);
    const stems = new THREE.InstancedMesh(stem, satin(CLAY.leafDeep, { glow: 0.05, bumpScale: 0 }), total);
    const cols = [CLAY.white, CLAY.pink, CLAY.lavender, CLAY.butter, CLAY.pink, CLAY.white];
    const one = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
    let k = 0;
    for (const [cx, cz, count] of clusters) {
      const tint = cols[Math.floor(R(cols.length))], spin = R(6);
      for (let i = 0; i < count; i++) {
        const a = spin + i * 2.4, rr = 0.16 + 0.2 * Math.sqrt(i), x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, h = R(0.8, 1.35), y = groundY(x, z);
        m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, R(6), 0)), one.clone().setY(h)); stems.setMatrixAt(k, m);
        const s = R(0.85, 1.25);
        m.compose(new THREE.Vector3(x, y + 0.24 * h, z), q.setFromEuler(e.set(0.5 + R(-0.2, 0.2), R(-0.3, 0.6), 0)), new THREE.Vector3(s, s, s));
        heads.setMatrixAt(k, m); hearts.setMatrixAt(k, m);
        heads.setColorAt(k, c.set(i % 4 === 3 ? cols[Math.floor(R(cols.length))] : tint).multiplyScalar(R(0.94, 1.02)));
        k++;
      }
    }
    heads.castShadow = true;
    scene.add(heads, hearts, stems);
  }

  /* A few smooth pebbles on the slope */
  {
    const rocks = group(scene), tones = [satin(0xb9aed2, { glow: 0.04 }), satin(0xcbbfd8, { glow: 0.04 })];
    [[-10.0, 3.4, 0.5], [9.8, -2.2, 0.55], [10.4, 9.0, 0.45], [2.6, -9.9, 0.6], [-9.8, -7.5, 0.6]].forEach(([x, z, s], i) => {
      add(rocks, puff(1, 40 + i, 3, 0.05), tones[i % 2], { p: [x, groundY(x, z) + s * 0.2, z], r: [0, R(3), 0], s: [s, s * 0.6, s * 0.8] });
      if (i % 2) add(rocks, puff(1, 50 + i, 3, 0.05), tones[0], { p: [x + s, groundY(x + s, z + 0.3) + s * 0.1, z + 0.3], r: [0, R(3), 0], s: [s * 0.45, s * 0.3, s * 0.4] });
    });
    mergeStatic(rocks);
  }

  /* Fairy lights */
  const bulbs = [];
  const wireMat = sky3.wire = new THREE.MeshStandardMaterial({ color: 0x1c1b2e, roughness: 0.8 });
  function fairyString(A, B, n, sag) {
    const pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(new THREE.Vector3().lerpVectors(A, B, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0))); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.012, 5), wireMat);
    scene.add(tube);
    for (let i = 0; i < n; i++) { const p = curve.getPoint((i + 0.5) / n); p.y -= 0.055; bulbs.push(p); }
  }
  function post(x, z, h = 2.7) {
    const g = group(scene, [x, groundY(x, z), z]);
    add(g, rod(0.047, h, 12), satin(CLAY.white));
    add(g, turned([[0.11, 0], [0.12, 0.05], [0.07, 0.13], [0.056, 0.16]], 16), satin(CLAY.butter));
    add(g, ball(0.09), satin(CLAY.butter), { p: [0, h + 0.03, 0] });
    contact(g, 0.7, 0.7, { strength: 0.6 });
    g.rotation.z = R(-0.02, 0.02);
    mergeStatic(g);
    return new THREE.Vector3(x, groundY(x, z) + h - 0.06, z);
  }
  {
    // gentle swags along the front eave, then out over the garden
    const E = cottage.eave, along = [-1, -0.34, 0.34, 1].map((k) => cw(E.x * k, E.y, E.z));
    for (let i = 0; i < 3; i++) fairyString(along[i], along[i + 1], 6, 0.045);
    const p1 = post(1.75, 0.2), p2 = post(5.8, 2.9), p3 = post(-7.1, 3.0, 2.5);
    fairyString(along[3], p1, 5, 0.22);
    fairyString(p1, p2, 12, 0.6);
    fairyString(along[0], p3, 8, 0.42);
    const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs.length);
    const m = new THREE.Matrix4();
    const base = bulbs.map((p, i) => {
      m.makeTranslation(p.x, p.y, p.z); inst.setMatrixAt(i, m);
      return new THREE.Color([PAL.gold, PAL.gold, 0xffe9c9, PAL.blush, PAL.gold][i % 5]).multiplyScalar(2.4);
    });
    const c = new THREE.Color();
    const paint = (t) => { for (let i = 0; i < bulbs.length; i++) inst.setColorAt(i, c.copy(base[i]).multiplyScalar((0.82 + 0.18 * Math.sin(t * 1.3 + i * 1.7)) * (0.42 + 0.58 * world.glow.lamp))); inst.instanceColor.needsUpdate = true; };
    paint(0);
    let was = 1;
    scene.add(inst);
    updaters.push((t, dt, calm) => { if (!calm || was !== world.glow.lamp) { was = world.glow.lamp; paint(calm ? 0 : t); l2.intensity = 3.2 * was; } });
    // one soft light stands in for the string over the bench; the table lantern covers the other side
    const l2 = new THREE.PointLight(0xffcf8f, 3.2, 8, 2); l2.position.set(-6.0, 2.1, 3.4); scene.add(l2);
  }

  /* Fireflies */
  {
    const n = Q.fireflies;
    const pos = new Float32Array(n * 3), seeds = [];
    for (let i = 0; i < n; i++) seeds.push([R(-8, 8), R(0.35, 1.5), R(-5, 8), R(6), R(0.3, 0.8)]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: TX.glowTexture(64), color: new THREE.Color(0xffe2a0).multiplyScalar(1.6), size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    const place = (t) => {
      seeds.forEach(([x, y, z, ph, sp], i) => {
        pos[i * 3] = x + Math.sin(t * sp * 0.5 + ph) * 0.9;
        pos[i * 3 + 1] = y + Math.sin(t * sp + ph * 2) * 0.3;
        pos[i * 3 + 2] = z + Math.cos(t * sp * 0.4 + ph) * 0.9;
      });
      geo.attributes.position.needsUpdate = true;
    };
    place(0);
    updaters.push((t, dt, calm) => { if (!calm) { place(t); } mat.opacity = (calm ? 1 : 0.75 + 0.25 * Math.sin(t * 2.1)) * world.glow.flies; pts.visible = mat.opacity > 0.01; });
  }

  /* Secret stars, and an arc of small ones */
  {
    const tex = TX.sparkleTexture();
    world.secretStars = [[-14.5, 11.2], [13, 17], [38, 23]].map(([yaw, elev], i) => {
      const dir = dirFromAngles(yaw, elev);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(0xfff1d6).multiplyScalar(1.5), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      s.position.copy(dir).multiplyScalar(760);
      s.scale.setScalar(34);
      scene.add(s);
      const hit = new THREE.Mesh(new THREE.SphereGeometry(24, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.copy(s.position);
      scene.add(hit);
      return { sprite: s, hit, anchor: s.position.clone(), phase: i * 2.1, flare: 0 };
    });
    updaters.push((t, dt, calm) => {
      for (const st of world.secretStars) {
        st.flare = Math.max(0, st.flare - dt * 0.5);
        st.sprite.scale.setScalar(34 * (1 + (calm ? 0 : 0.14 * Math.sin(t * 1.4 + st.phase)) + st.flare * 1.3));
      }
    });

    // a quiet little arc of stars, where the telescope points
    const centre = world.skyward = dirFromAngles(58, 34);
    const right = new THREE.Vector3().crossVectors(centre, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, centre).normalize();
    const arc = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(0xfff4de), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
    [[-13, -4, 26], [-9, 1, 13], [-4.5, 3.6, 13], [0, 4.4, 18], [4.5, 3.3, 13], [9, 0.6, 13], [13, -5, 26], [0, 9, 13]].forEach(([dx, dy, size]) => {
      const s = new THREE.Sprite(arc);
      s.position.copy(centre).addScaledVector(right, Math.tan(THREE.MathUtils.degToRad(dx))).addScaledVector(up, Math.tan(THREE.MathUtils.degToRad(dy))).normalize().multiplyScalar(750);
      s.scale.setScalar(size * 0.6);
      scene.add(s);
    });
    /* Stars out, 0 to 1. By day there is nothing up there to click. */
    world.setStars = (k) => {
      world.parts.starsMat.uniforms.uFade.value = k; sky3.stars.visible = k > 0;
      for (const st of world.secretStars) { st.sprite.material.opacity = k; st.sprite.visible = k > 0; st.out = k > 0.15; }
      arc.opacity = 0.55 * k;
    };
  }

  world.update = (t, dt, calm) => { for (const u of updaters) u(t, dt, calm); };
  return world;
}
