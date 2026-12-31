// The objects you can touch: table, instant camera, scrapbook, letter,
// bench and mugs, telescope, and the little fireworks clearing.
import * as THREE from 'three';
import * as TX from './textures.js';
import { PAL, CLAY, clay, satin, brass, lit, add, group, rbox, cyl, ball, rod, turned, slab, polyShape, cutShape, roundRectPts, heartPts, puff, contact, hitBox, mergeStatic } from './kit.js';
import { CONFIG } from './config.js';
import { bookModel, lettering } from './lovebook.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildProps(scene, world, Q) {
  const P = { interactables: [] };
  const up = world.updaters;
  const honey = satin(0xe9bd92), honeyDeep = satin(0xdba67c);            // pale handmade wood, painted in clay
  const wood = honey, darkWood = honeyDeep;
  const white = satin(CLAY.white, { glow: 0.12 }), pink = satin(CLAY.pink, { glow: 0.12 }), butter = satin(CLAY.butter), lavender = satin(CLAY.lavender);

  /* ── Table ──────────────────────────────────────────────────────────────── */
  const table = new THREE.Group();
  table.position.set(3.4, 0, 1.6); table.rotation.y = -0.2;
  scene.add(table);
  const TOP = 0.84;
  {
    const t = group(table), top = slab(polyShape(roundRectPts(2.4, 1.24, 0.26, 0, 0, 10)), 0.1, { bevel: 0.042, seg: 4 });
    top.rotateX(-Math.PI / 2);
    add(t, top, honey, { p: [0, TOP - 0.1, 0] });
    // three shallow boards inlaid in the top, enough to say "wood" without grain
    for (const z of [-0.36, 0, 0.36]) add(t, rbox(2.1, 0.012, 0.335, 0.005), satin(0xf0c9a1), { p: [0, TOP - 0.004, z] });
    add(t, rbox(1.98, 0.13, 0.95, 0.05, 4), honeyDeep, { p: [0, TOP - 0.15, 0] });
    const leg = turned([[0.05, 0], [0.066, 0.03], [0.05, 0.09], [0.058, 0.3], [0.075, 0.42], [0.055, 0.5], [0.062, 0.56], [0.085, 0.62], [0.085, TOP - 0.1]], 18, 30);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(t, leg, honey, { p: [sx * 0.93, 0, sz * 0.42] });
    add(t, slab(polyShape(heartPts(0.11)), 0.03, { bevel: 0.013 }), pink, { p: [0, TOP - 0.155, 0.468] });
    // a stool, so it feels used
    const st = group(t, [-0.2, 0, 1.08], 0.4);
    add(st, turned([[0, 0.46], [0.2, 0.458], [0.235, 0.43], [0.2, 0.395], [0, 0.39]], 26), honey);
    add(st, turned([[0, 0.55], [0.14, 0.54], [0.2, 0.5], [0.19, 0.455], [0, 0.45]], 26), pink);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.78; add(st, rod(0.03, 0.44, 10), honeyDeep, { p: [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], r: [-Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12] }); }
    mergeStatic(t);
    contact(table, 3.1, 2.1, { strength: 0.6 }); contact(table, 0.9, 0.9, { p: [-0.2, 0, 1.08], strength: 0.6 });
  }

  /* Lantern */
  {
    const lan = new THREE.Group(); lan.position.set(0.98, TOP, -0.3); table.add(lan);
    const br = brass();
    add(lan, rbox(0.2, 0.025, 0.2, 0.008), br, { p: [0, 0.012, 0] });
    add(lan, rbox(0.2, 0.025, 0.2, 0.008), br, { p: [0, 0.33, 0] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(lan, rbox(0.016, 0.31, 0.016, 0.004), br, { p: [sx * 0.088, 0.17, sz * 0.088] });
    add(lan, new THREE.ConeGeometry(0.13, 0.08, 4), br, { p: [0, 0.385, 0], r: [0, Math.PI / 4, 0] });
    add(lan, new THREE.TorusGeometry(0.04, 0.008, 6, 16), br, { p: [0, 0.45, 0] });
    add(lan, rbox(0.17, 0.3, 0.17, 0.004), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0 }), { p: [0, 0.17, 0], cast: false });
    add(lan, cyl(0.035, 0.038, 0.14, 12), clay(PAL.cream), { p: [0, 0.095, 0] });
    const flame = add(lan, new THREE.SphereGeometry(0.022, 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd28a).multiplyScalar(3.2) }), { p: [0, 0.195, 0], s: [1, 1.7, 1], cast: false });
    // lifted clear of the lantern so it also stands in for the bulbs strung overhead
    const light = new THREE.PointLight(0xffc885, 3.4, 9, 2); light.position.set(-0.35, 0.95, 0.35); lan.add(light);
    P.tableLight = { light, flash: 0 };
    up.push((t, dt, calm) => {
      const f = calm ? 1 : 1 + Math.sin(t * 11) * 0.04 + Math.sin(t * 23.7) * 0.03;
      light.intensity = 3.4 * f + P.tableLight.flash;
      flame.scale.set(1, 1.7 * f, 1);
    });
  }

  /* ── Instant camera ─────────────────────────────────────────────────────── */
  const cam = new THREE.Group();
  cam.position.set(-0.72, TOP, 0.08); cam.rotation.y = 0.3;
  table.add(cam);
  const body = new THREE.Group(); body.position.y = 0.2; cam.add(body);
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xe4d8c4, roughness: 0.6, metalness: 0 });
  const plate = clay(0x7d92b6, { roughness: 0.7, bumpScale: 0.15 });
  const br = brass();
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1c2a, roughness: 0.5 });
  add(body, rbox(0.62, 0.34, 0.36, 0.06, 5), ceramic, { p: [0, 0, 0] });
  add(body, rbox(0.56, 0.12, 0.3, 0.05, 5), ceramic, { p: [0, 0.2, -0.02] });
  add(body, rbox(0.52, 0.27, 0.03, 0.02), plate, { p: [0, -0.005, 0.18] });
  // palette stripe
  [PAL.blush, PAL.gold, PAL.lavender].forEach((c, i) => add(body, rbox(0.022, 0.27, 0.012, 0.004), clay(c, { bumpScale: 0 }), { p: [-0.215 + i * 0.026, -0.005, 0.197], cast: false }));
  // lens
  const lens = new THREE.Group(); lens.position.set(0.02, 0.0, 0.19); lens.rotation.x = Math.PI / 2; body.add(lens);
  add(lens, cyl(0.125, 0.135, 0.07, 40), br, { p: [0, 0.035, 0] });
  add(lens, cyl(0.105, 0.112, 0.09, 40), dark, { p: [0, 0.075, 0] });
  add(lens, new THREE.TorusGeometry(0.106, 0.008, 8, 40), br, { p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0] });
  add(lens, cyl(0.082, 0.082, 0.02, 36), new THREE.MeshStandardMaterial({ color: 0x0e1020, roughness: 0.3 }), { p: [0, 0.112, 0], cast: false });
  const glass = add(lens, new THREE.SphereGeometry(0.11, 32, 16, 0, Math.PI * 2, 0, 0.72),
    new THREE.MeshPhysicalMaterial({ color: 0x1a2140, roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.82, envMapIntensity: 2.4 }),
    { p: [0, 0.04, 0], cast: false });
  glass.renderOrder = 2;
  add(lens, cyl(0.03, 0.03, 0.004, 20), new THREE.MeshBasicMaterial({ color: 0x8a7fc0, transparent: true, opacity: 0.35 }), { p: [0.02, 0.124, -0.02], cast: false });
  // flash
  const flashMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, emissive: 0xfff4dc, emissiveIntensity: 0.12, roughness: 0.25 });
  add(body, rbox(0.17, 0.085, 0.03, 0.012), br, { p: [-0.16, 0.2, 0.14] });
  add(body, rbox(0.145, 0.062, 0.03, 0.01), flashMat, { p: [-0.16, 0.2, 0.146], cast: false });
  // the flash borrows the table light for a moment instead of keeping one of its own
  const flashLight = { get intensity() { return P.tableLight.flash; }, set intensity(v) { P.tableLight.flash = v * 0.5; } };
  // viewfinder
  add(body, rbox(0.1, 0.075, 0.03, 0.012), br, { p: [0.17, 0.2, 0.14] });
  add(body, rbox(0.075, 0.05, 0.03, 0.008), new THREE.MeshPhysicalMaterial({ color: 0x232a4a, roughness: 0.08, clearcoat: 1 }), { p: [0.17, 0.2, 0.146], cast: false });
  // shutter button (front right, on a brass collar)
  add(body, cyl(0.058, 0.058, 0.02, 28), br, { p: [0.215, -0.07, 0.2], r: [Math.PI / 2, 0, 0] });
  const shutter = add(body, cyl(0.044, 0.046, 0.034, 28), clay(0xe8a79a, { roughness: 0.6, bumpScale: 0 }), { p: [0.215, -0.07, 0.218], r: [Math.PI / 2, 0, 0] });
  const shutterHit = hitBox(body, 0.2, 0.2, 0.14, [0.215, -0.07, 0.24]);
  // print slot on top + lugs + dial
  add(body, rbox(0.4, 0.012, 0.03, 0.004), dark, { p: [0, 0.262, -0.07], cast: false });
  for (const s of [-1, 1]) add(body, new THREE.TorusGeometry(0.022, 0.006, 6, 14), br, { p: [s * 0.32, 0.08, 0], r: [0, Math.PI / 2, 0] });
  add(body, cyl(0.04, 0.04, 0.018, 20), br, { p: [0.2, 0.268, 0.03] });
  add(body, rbox(0.08, 0.03, 0.004, 0.002), dark, { p: [0.19, 0.07, 0.196], cast: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(body, cyl(0.03, 0.03, 0.02, 12), dark, { p: [sx * 0.24, -0.178, sz * 0.12] });

  // the print that rises from the slot
  const [pc, px] = TX.makeCanvas(256, 308);
  const printTex = new THREE.CanvasTexture(pc); printTex.colorSpace = THREE.SRGBColorSpace;
  function paintPrint(image = null) {
    px.drawImage(TX.paperCanvas(256, { base: '#f7f1e6' }), 0, 0, 256, 308);
    px.fillStyle = '#2b2a2f'; px.fillRect(18, 18, 220, 220);
    if (image) { px.globalAlpha = 0.16; px.drawImage(image, 18, 18, 220, 220); px.globalAlpha = 1; }
    printTex.needsUpdate = true;
  }
  paintPrint();
  const print = add(body, new THREE.PlaneGeometry(0.34, 0.41), new THREE.MeshStandardMaterial({ map: printTex, roughness: 0.8, side: THREE.DoubleSide }), { p: [0, 0.04, -0.07], cast: false });
  print.visible = false;

  const camHit = hitBox(cam, 0.8, 0.62, 0.6, [0, 0.26, 0.02]);
  P.camera = { group: cam, body, shutter, shutterHit, flashMat, flashLight, print, paintPrint, shutterRest: shutter.position.z };

  /* ── Scrapbook ──────────────────────────────────────────────────────────── */
  const book = new THREE.Group();
  book.position.set(0.16, TOP, 0.2); book.rotation.y = -0.18;
  table.add(book);
  {
    // the same diary that opens up close, lying on its back cover
    const tone = { strawberry: 0xdf97b6, panel: 0xe4a5bf, baby: 0xecb9cd, deep: 0xcc6f92, cream: 0xeadfce, ring: 0xdf9ab8, butter: CLAY.butter, lavender: CLAY.lavender, hole: 0xb9708f, paperA: 0xefe6da, paperB: 0xdccdbb, ribbon: 0xe48fb0 };
    const S = CONFIG.scrapbook.cover, words = new THREE.MeshStandardMaterial({ map: lettering(S.title, S.subtitle), transparent: true, roughness: 0.9 }), none = new THREE.MeshBasicMaterial({ visible: false });
    const diary = bookModel({ mat: (n) => (n === 'title' ? words : n === 'mark' ? none : satin(tone[n], { glow: 0, bumpScale: 0.12, side: n === 'ribbon' ? THREE.DoubleSide : THREE.FrontSide })), fine: false });
    const lie = group(book); lie.rotation.x = -Math.PI / 2; lie.scale.setScalar(0.375); lie.position.set(-0.2, 0.1085, 0);
    diary.root.children.filter((c) => !c.visible).forEach((c) => c.removeFromParent());        // the empty left-hand page block
    lie.add(diary.root); mergeStatic(lie);
    contact(book, 0.72, 0.78, { strength: 0.55 });
  }
  const bookHit = hitBox(book, 0.76, 0.3, 0.6, [0, 0.14, 0]);

  /* ── Sealed letter ──────────────────────────────────────────────────────── */
  const letter = new THREE.Group();
  letter.position.set(0.74, TOP, 0.12); letter.rotation.set(0, -0.42, 0);
  table.add(letter);
  const env = new THREE.Group(); env.rotation.x = -0.62; env.position.set(0, 0.012, 0.1); letter.add(env);
  {
    const paper = new THREE.MeshStandardMaterial({ map: TX.envelopeTexture(), roughness: 0.92, bumpMap: TX.noiseTexture(128, 4), bumpScale: 0.3 });
    add(env, rbox(0.5, 0.34, 0.018, 0.006), paper, { p: [0, 0.17, 0] });
    const wax = new THREE.MeshStandardMaterial({ color: 0xb9575d, roughness: 0.45 });
    add(env, cyl(0.052, 0.058, 0.016, 22), wax, { p: [0, 0.205, 0.013], r: [Math.PI / 2, 0, 0] });
    add(env, new THREE.TorusGeometry(0.04, 0.007, 6, 20), wax, { p: [0, 0.205, 0.022] });
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.011 : 0.027; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); }
    add(env, new THREE.ExtrudeGeometry(star, { depth: 0.006, bevelEnabled: false }), wax, { p: [0, 0.205, 0.02], cast: false });
  }
  const letterHit = hitBox(letter, 0.6, 0.44, 0.4, [0, 0.18, 0.02]);
  P.letter = { group: letter, env };

  /* ── Bench + two mugs ───────────────────────────────────────────────────── */
  const bench = new THREE.Group();
  bench.position.set(-6.1, 0, 3.7); bench.rotation.y = 0.5;
  scene.add(bench);
  {
    const b = group(bench), sage = satin(CLAY.sage);
    for (let i = 0; i < 3; i++) add(b, rbox(1.86, 0.07, 0.175, 0.033, 4), sage, { p: [0, 0.49, -0.19 + i * 0.19] });
    // the back: one soft panel with a scalloped top and three little hearts cut through it
    const back = [[-0.9, 0], [0.9, 0]];
    for (let i = 0; i <= 36; i++) { const x = 0.9 - (i / 36) * 1.8; back.push([x, 0.4 + Math.abs(Math.sin((x / 1.8 + 0.5) * Math.PI * 3)) * 0.1 + 0.06 * (1 - (x / 0.9) ** 2)]); }
    add(b, slab(cutShape(back, [-0.6, 0, 0.6].map((x) => heartPts(0.22, x, 0.27).reverse())), 0.08, { bevel: 0.034, seg: 4 }), sage, { p: [0, 0.58, -0.36], r: [-0.13, 0, 0] });
    for (const sx of [-1, 1]) {
      add(b, rod(0.055, 0.7, 14), white, { p: [sx * 0.84, 0, 0.2] });
      add(b, rod(0.055, 0.86, 14), white, { p: [sx * 0.84, 0, -0.3] });
      add(b, rbox(0.12, 0.075, 0.68, 0.036, 4), white, { p: [sx * 0.84, 0.7, -0.04] });
      add(b, rbox(0.07, 0.08, 0.5, 0.03), white, { p: [sx * 0.84, 0.4, -0.05] });
    }
    // a folded blanket and a cushion
    add(b, rbox(0.44, 0.1, 0.38, 0.045, 4), lavender, { p: [-0.55, 0.575, 0] });
    add(b, rbox(0.445, 0.026, 0.07, 0.012), white, { p: [-0.55, 0.62, 0.07], cast: false });
    add(b, slab(polyShape(heartPts(0.3)), 0.12, { bevel: 0.056, seg: 5 }), pink, { p: [0.63, 0.7, -0.2], r: [-0.3, -0.15, 0.06] });
    mergeStatic(b);
    contact(bench, 2.5, 1.5, { strength: 0.6 });
  }
  const mugProfile = [[0, 0], [0.07, 0], [0.082, 0.012], [0.086, 0.15], [0.08, 0.158], [0.074, 0.15], [0.07, 0.03], [0, 0.028]].map(([x, y]) => new THREE.Vector2(x, y));
  const steamTex = TX.glowTexture(64);
  function mug(color, side) {
    const m = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.62 });
    add(m, new THREE.LatheGeometry(mugProfile, 28), mat);
    add(m, new THREE.TorusGeometry(0.045, 0.014, 8, 18, Math.PI), mat, { p: [side * 0.084, 0.08, 0], r: [0, 0, -side * Math.PI / 2] });
    add(m, new THREE.CircleGeometry(0.073, 24), new THREE.MeshStandardMaterial({ color: 0x5b3b2e, roughness: 0.25 }), { p: [0, 0.135, 0], r: [-Math.PI / 2, 0, 0], cast: false });
    add(m, slab(polyShape(heartPts(0.062)), 0.016, { bevel: 0.007 }), satin(CLAY.white, { glow: 0.12 }), { p: [0, 0.088, 0.078], cast: false });
    const steam = [];
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xdfe4f5, transparent: true, opacity: 0, depthWrite: false })); m.add(s); steam.push([s, i / 3]); }
    up.push((t, dt, calm) => {
      for (const [s, ph] of steam) {
        const k = calm ? ph : (t * 0.22 + ph) % 1;
        s.position.set(Math.sin(k * 6 + ph * 7) * 0.025, 0.17 + k * 0.3, 0);
        s.scale.setScalar(0.07 + k * 0.14);
        s.material.opacity = Math.sin(k * Math.PI) * 0.22;
      }
    });
    return m;
  }
  const mugA = mug(0xf2aebb, -1), mugB = mug(0xb9a8e2, 1);
  const mugs = new THREE.Group(); mugs.position.set(0.22, 0.527, 0); bench.add(mugs);
  mugA.position.set(-0.115, 0, 0.02); mugB.position.set(0.115, 0, -0.01);
  mugs.add(mugA, mugB);
  const mugsHit = hitBox(mugs, 0.6, 0.42, 0.42, [0, 0.14, 0]);
  P.mugs = { group: mugs, a: mugA, b: mugB };

  /* ── Telescope ──────────────────────────────────────────────────────────── */
  const tele = new THREE.Group();
  tele.position.set(6.4, 0, -1.6);
  scene.add(tele);
  {
    const base = group(tele);
    add(base, turned([[0, 0.09], [0.5, 0.088], [0.6, 0.06], [0.62, 0]], 30), satin(0xe2d6ec));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      add(base, rod(0.042, 1.3, 12), white, { p: [Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4], r: [-Math.sin(a) * 0.29, 0, Math.cos(a) * 0.29] });
      add(base, ball(0.062), butter, { p: [Math.cos(a) * 0.4, 0.1, Math.sin(a) * 0.4] });
    }
    add(base, turned([[0, 0.2], [0.07, 0.19], [0.1, 0.12], [0.11, 0.03], [0.07, 0]], 20), butter, { p: [0, 1.2, 0] });
    const tube = group(tele, [0, 1.45, 0]);
    tube.quaternion.setFromUnitVectors(V(0, 1, 0), world.constellation.dir.clone());
    // one plump, toy-like barrel with soft bands
    add(tube, turned([[0, -0.42], [0.08, -0.42], [0.105, -0.38], [0.11, -0.1], [0.125, 0.12], [0.128, 0.42]], 28, 36), lavender);
    add(tube, turned([[0.125, 0.4], [0.165, 0.42], [0.175, 0.5], [0.178, 0.7], [0.165, 0.76], [0.135, 0.755], [0.13, 0.7]], 30, 30), pink);
    for (const [y, r] of [[-0.12, 0.112], [0.4, 0.14]]) add(tube, new THREE.TorusGeometry(r, 0.026, 12, 32), butter, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
    add(tube, turned([[0, -0.6], [0.055, -0.6], [0.075, -0.57], [0.07, -0.5], [0.05, -0.47], [0.052, -0.4]], 22), white);
    add(tube, cyl(0.134, 0.134, 0.012, 28), new THREE.MeshPhysicalMaterial({ color: 0x2a3560, roughness: 0.08, clearcoat: 1 }), { p: [0, 0.71, 0], cast: false });
    const finder = turned([[0, -0.14], [0.026, -0.14], [0.03, 0.08], [0.04, 0.13], [0, 0.13]], 16);
    add(tube, finder, butter, { p: [0.165, 0.12, 0] }); add(tube, rbox(0.06, 0.05, 0.05, 0.02), butter, { p: [0.13, 0.1, 0] });
    mergeStatic(base); mergeStatic(tube);
    contact(tele, 1.9, 1.9, { strength: 0.6 });
  }
  const teleHit = hitBox(tele, 1.0, 2.3, 1.0, [0, 1.15, 0]);

  /* ── Fireworks clearing ─────────────────────────────────────────────────── */
  const launch = new THREE.Group();
  launch.position.set(5.0, 0, -5.2);
  scene.add(launch);
  {
    const stones = [satin(0xe2d6ec), satin(0xefe2dc), satin(0xd3c7e4)], ringed = group(launch);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.2, rr = 1.05 + ((i * 7) % 3) * 0.04;
      add(ringed, puff(1, 90 + i, 2, 0.05), stones[i % 3], { p: [Math.cos(a) * rr, 0.05, Math.sin(a) * rr], r: [0, i * 2, 0], s: [0.17 + (i % 3) * 0.03, 0.11, 0.14 + (i % 2) * 0.03] });
    }
    mergeStatic(ringed);
    contact(launch, 3.2, 3.2, { strength: 0.4 });
    add(launch, new THREE.CircleGeometry(0.95, 40), satin(0xcdbfd2, { glow: 0.03 }), { p: [0, 0.02, 0], r: [-Math.PI / 2, 0, 0], cast: false });
    const stripes = (() => {
      const [c, x] = TX.makeCanvas(64, 128);
      ['#fff9ef', '#f4b6c2', '#fff9ef', '#c9b9e9', '#fff9ef', '#f5d58b'].forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 22, 64, 22); });
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const tubeMat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.9 });
    [[-0.32, 0.12, 0.1, -0.08], [0.02, -0.25, -0.06, 0.05], [0.34, 0.1, -0.1, -0.06]].forEach(([x, z, rx, rz]) => {
      add(launch, cyl(0.065, 0.065, 0.56, 16), tubeMat, { p: [x, 0.27, z], r: [rx, 0, rz] });
      add(launch, cyl(0.05, 0.05, 0.02, 16), dark, { p: [x - rz * 0.28, 0.552, z + rx * 0.28], r: [rx, 0, rz], cast: false });
    });
    // the jar where the fallen star rests
    const jar = new THREE.Group(); jar.position.set(-0.1, 0, 0.55); launch.add(jar);
    add(jar, cyl(0.12, 0.12, 0.26, 20), new THREE.MeshPhysicalMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.2, roughness: 0.05 }), { p: [0, 0.13, 0], cast: false });
    add(jar, cyl(0.095, 0.11, 0.03, 20), br, { p: [0, 0.275, 0] });
    const core = add(jar, new THREE.IcosahedronGeometry(0.045, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2a6).multiplyScalar(0.02) }), { p: [0, 0.13, 0], cast: false });
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.sparkleTexture(), color: 0xffe2a6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(0, 0.13, 0); halo.scale.setScalar(0.9); jar.add(halo);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: TX.glowTexture(), color: 0xffc98a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.04; jar.add(pool);
    let glow = 0;
    P.starJar = {
      setGlow(k) { glow = k; },
      get glow() { return glow; },
      worldPos: () => jar.localToWorld(V(0, 0.13, 0)),
    };
    up.push((t, dt, calm) => {
      const pulse = calm ? 1 : 0.9 + 0.1 * Math.sin(t * 2.2);
      core.material.color.set(0xffe2a6).multiplyScalar(0.02 + glow * 3.2 * pulse);
      halo.material.opacity = glow * 0.85 * pulse;
      pool.material.opacity = glow * 0.42 * pulse;
      if (!calm) core.rotation.y = t * 0.6;
    });
    // little sign
    const sign = new THREE.Group(); sign.position.set(1.15, 0, 0.75); sign.rotation.y = -0.5; launch.add(sign);
    add(sign, cyl(0.025, 0.03, 0.7, 8), darkWood, { p: [0, 0.35, 0] });
    const tex = TX.labelTexture(['wishes', 'launch here'], { w: 320, h: 200, bg: '#d9b98a', color: '#4a3524', font: '700 54px "Caveat", cursive', paper: true });
    add(sign, rbox(0.56, 0.36, 0.03, 0.01), darkWood, { p: [0, 0.72, 0], r: [0, 0, 0.04] });
    add(sign, new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), { p: [0, 0.72, 0.017], r: [0, 0, 0.04], cast: false });
    // spare rockets in a crate
    const crate = new THREE.Group(); crate.position.set(-1.05, 0, -0.2); crate.rotation.y = 0.5; launch.add(crate);
    add(crate, rbox(0.4, 0.22, 0.3, 0.015), wood, { p: [0, 0.11, 0] });
    [[-0.1, PAL.blush], [0.02, PAL.lavender], [0.12, PAL.gold]].forEach(([x, c], i) => {
      add(crate, cyl(0.008, 0.008, 0.5, 6), darkWood, { p: [x, 0.36, -0.03 + i * 0.03], r: [0.12 * (i - 1), 0, 0.1 * (i - 1)] });
      add(crate, cyl(0.03, 0.03, 0.14, 12), clay(c, { bumpScale: 0 }), { p: [x + 0.012 * (1 - i), 0.5, -0.03 + i * 0.03 + 0.03 * (i - 1)], r: [0.12 * (i - 1), 0, 0.1 * (i - 1)] });
      add(crate, new THREE.ConeGeometry(0.034, 0.07, 12), clay(PAL.cream, { bumpScale: 0 }), { p: [x + 0.022 * (1 - i), 0.604, -0.03 + i * 0.03 + 0.043 * (i - 1)], r: [0.12 * (i - 1), 0, 0.1 * (i - 1)] });
    });
  }
  const launchHit = hitBox(launch, 2.6, 1.3, 2.4, [0, 0.6, 0.1]);

  /* ── Anchors (world space) ──────────────────────────────────────────────── */
  scene.updateMatrixWorld(true);
  const A = world.anchors;
  const wp = (obj, x, y, z) => obj.localToWorld(V(x, y, z));
  A.table = wp(table, 0, TOP + 0.15, 0);
  A.camera = wp(cam, 0, 0.24, 0);
  A.cameraFront = wp(cam, 0.05, 0.42, 1.75);
  A.cameraHot = wp(cam, 0, 0.62, 0);
  A.shutter = wp(body, 0.215, -0.07, 0.26);
  A.book = wp(book, 0, 0.12, 0);
  A.bookHot = wp(book, 0, 0.3, 0);
  A.letter = wp(letter, 0, 0.2, 0.05);
  A.letterHot = wp(letter, 0, 0.46, 0);
  A.mugs = wp(mugs, 0, 0.1, 0);
  A.mugsHot = wp(mugs, 0, 0.36, 0);
  A.bench = wp(bench, 0, 0.6, 0);
  A.telescope = wp(tele, 0, 1.45, 0);
  A.telescopeHot = wp(tele, 0, 2.05, 0);
  A.launch = wp(launch, 0, 0.55, 0);
  A.launchHot = wp(launch, 0, 1.1, 0);
  A.tableFront = wp(table, 0, 0, 1).sub(wp(table, 0, 0, 0)).normalize();

  P.table = table;
  P.interactables.push(
    { id: 'booth', group: cam, hit: camHit, anchor: A.cameraHot, label: 'Our Little Polaroid Booth' },
    { id: 'scrapbook', group: book, hit: bookHit, anchor: A.bookHot, label: "The Places We've Been" },
    { id: 'letter', group: letter, hit: letterHit, anchor: A.letterHot, label: 'A Letter for 2027' },
    { id: 'wish', group: launch, hit: launchHit, anchor: A.launchHot, label: 'Make a Wish, Light the Sky', still: true },
    { id: 'cottage', group: world.cottage.group, hit: world.cottage.hit, anchor: A.cottage, label: 'Step inside', still: true },
    { id: 'mugs', group: mugs, hit: mugsHit, anchor: A.mugsHot, label: 'Two mugs', subtle: true, modes: ['world', 'bench'] },
    { id: 'telescope', group: tele, hit: teleHit, anchor: A.telescopeHot, label: 'Telescope', subtle: true, still: true },
    { id: 'frame', group: world.cottage.frame, hit: world.cottage.frameHit, anchor: A.frame, label: 'An empty frame', mode: 'inside', still: true },
    { id: 'shutter', group: null, hit: shutterHit, anchor: A.shutter, label: 'Shutter button', mode: 'booth', noHotspot: true },
  );
  world.secretStars.forEach((s, i) => P.interactables.push({ id: 'star' + i, group: null, hit: s.hit, anchor: s.anchor, label: 'A bright star', secret: true, star: s, index: i }));
  return P;
}
