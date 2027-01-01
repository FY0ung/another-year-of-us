// Inside the cottage: a living room, a bedroom under the roof at the top of the stairs, a gaming room behind the
// green door (what is in that one is in js/gaming-room.js) and a kitchen behind the rose one (js/kitchen.js).
//
// The rooms are a scene of their own, so the garden is not drawn while someone is indoors and the roof is never in
// the way. They are laid out like the house outside: the view is towards its right-hand end, so the front door and
// the big front window are on the right, and the round window of the gable is the bedroom's.
// Local space: x runs across the view, the far wall is at z = BACK, nothing is built behind the camera.
//
// The gaming room really does stand behind the living room's far wall, and the kitchen behind its left-hand one, so they can be seen, and walked into, through their doors.
import * as THREE from 'three';
import * as TX from './textures.js';
import { CONFIG } from './config.js';
import { clamp, lerp, smooth } from './util.js';
import {
  CLAY, satin, lit, brass, add, group, hitBox, contact, rbox, cyl, ball, rod, turned, slab, tube, mergeStatic, merging, forgetBoxes,
  polyShape, cutShape, roundRectPts, archPts, horseshoePts, circlePts, heartPts,
} from './kit.js';
import * as F from './furniture.js';
import { buildGamingRoom, DEN } from './gaming-room.js';
import { buildKitchen } from './kitchen.js';
import { STEPS, GAMER, BED, KITCHEN, ROSE_DOOR } from './life-places.js';

const { sin, cos, PI, atan2, hypot, tan, atan } = Math;
const X = 3.6, BACK = -2.7, NEAR = 5.6, H = 2.75, UP = 3.0;                    // half width, far wall, how far the side walls run, ceiling, upstairs floor
const KNEE = 1.52, RIDGE = 3.7, SLOPE = atan2(X, RIDGE - KNEE);                // the attic: side walls (high enough to stand on either side of the bed), ridge height, lean of the roof
const roofAt = (x) => UP + KNEE + (1 - Math.abs(x) / X) * (RIDGE - KNEE);
const STAIR = { x0: -3.35, x1: -0.45, z: -2.2, w: 0.96, n: STEPS, front: -1.7, hole: -2.8 };
const RISE = UP / STAIR.n, RUN = (STAIR.x1 - STAIR.x0) / (STAIR.n - 1), PITCH = atan2(RISE, RUN);
/* The gaming room is turned to face the front of the house: its left-hand wall is the back of the living room's far wall. */
const denAt = (x, y, z) => [1.98 - DEN.back + z, y, BACK - 0.2 - DEN.x - x];
/* The kitchen looks the same way as the living room; its right-hand wall is the back of the living room's left one. */
const cookAt = (x, y, z) => [x + KITCHEN.x, y, z + KITCHEN.z];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* A generator: it pauses after every few pieces, so that whoever builds the house (js/main.js) can do it a little at a time, between two pictures of the garden. */
export function* createHouse({ Q, sky, environment }) {
  yield; const scene = new THREE.Scene(), own = [], keep = (o) => { own.push(o); return o; }, items = [];
  scene.background = new THREE.Color(0x5a3a30); scene.environment = environment; scene.environmentIntensity = 0.4;

  /* ── Materials that belong to the house ─────────────────────────────────── */
  yield; const wood = (o, repeat, rough = 0.78) => { const map = keep(TX.woodTexture({ ...o, repeat })); map.anisotropy = 4; return keep(new THREE.MeshStandardMaterial({ map, roughness: rough, side: THREE.DoubleSide })); };
  yield; const boards = wood({ base: '#dcb892', dark: '#ab8260', light: '#eed3b0', planks: 6, seed: 12 }, [0.42, 0.42], 0.7);
  yield; const planks = wood({ base: '#dfbd98', dark: '#b18a66', light: '#f0d7b6', planks: 5, seed: 31 }, [1, 1]);
  yield; const paper = keep(TX.wallpaperTexture()); paper.repeat.set(0.62, 0.62); paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  yield; const wall = keep(new THREE.MeshStandardMaterial({ map: paper, color: 0xfffaf2, roughness: 0.95 }));
  yield; const plaster = satin(0xffeed6, { glow: 0.12 }), panel = satin(0xfff1dc, { glow: 0.13 }), white = satin(CLAY.white, { glow: 0.14 }), pink = satin(CLAY.pink, { glow: 0.12 }), oak = F.oak(), honey = F.honey(), gold = F.gold();
  yield; const shade = keep(lit(0xffc684, 1, { side: THREE.DoubleSide })), bulb = keep(new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  yield; const sheer = keep(new THREE.MeshStandardMaterial({ color: 0xfff6ec, roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.86, emissive: 0xfff0e0, emissiveIntensity: 0.12 }));
  yield; const art = keep(new THREE.MeshStandardMaterial({ map: keep(F.pictureSheet()), roughness: 0.9 }));

  // what the windows look out on: the same sky as over the garden, with a line of hills
  yield; const outside = keep(new THREE.ShaderMaterial({
    uniforms: { top: sky.dome.top, mid: sky.dome.mid, hor: sky.dome.hor, hills: { value: new THREE.Color() }, lawn: { value: new THREE.Color() }, stars: { value: 0 } },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.0); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform vec3 top, mid, hor, hills, lawn; uniform float stars;
      float dot2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){
        vec3 d = normalize(w - cameraPosition); float h = d.y + 0.05, a = atan(d.x, -d.z);
        vec3 c = mix(mix(hor, mid, smoothstep(0.02, 0.24, h)), top, smoothstep(0.2, 0.75, h));
        vec2 g = vec2(a, h) * 26.0, q = floor(g); float s = step(0.8, dot2(q)) * smoothstep(0.02 + 0.13 * dot2(q + 7.0), 0.0, length(fract(g) - 0.5)); c += s * stars * vec3(1.6, 1.5, 1.2);
        float far = 0.075 + 0.026 * sin(a * 5.0 + 1.0) + 0.012 * sin(a * 12.0), near = 0.012 + 0.016 * sin(a * 7.0);
        c = mix(c, mix(hills, hor, 0.32), smoothstep(far + 0.004, far, h)); c = mix(c, lawn, smoothstep(near + 0.004, near, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));

  /* ── Building helpers ───────────────────────────────────────────────────── */
  yield; const shell = group(scene), below = group(scene), above = group(scene, [0, UP, 0]), atticShell = group(scene), den = group(scene, denAt(0, 0, 0), PI / 2), cook = group(scene, cookAt(0, 0, 0));
  yield; const R = -PI / 2, L = PI / 2;
  yield; const side = (parent, s, y = 0) => group(parent, [s * X, y, 0], s > 0 ? R : L);           // on the right wall local x is z; on the left wall it is -z
  yield; const flat = (geo) => { geo.rotateX(-PI / 2); return geo; };                                // a slab drawn on the ground plan, x and -z
  yield; const quad = (a, b, c, d, u, v) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2)); g.computeVertexNormals(); return g; };
  yield; const wallOf = (outline, holes) => { const g = slab(cutShape(outline, holes.map((h) => h.slice().reverse())), 0.16, { bevel: 0.012, seg: 2 }); g.translate(0, 0, -0.16); return g; };
  /* The foot of a wall from x0 to x1, going up and over a doorway in it. */
  yield; const footing = (x0, x1, d) => [[x0, 0], ...(d ? [[d.x - d.w / 2, 0], ...archPts(d.w, d.h, d.x, 0).slice(2).reverse(), [d.x + d.w / 2, 0]] : []), [x1, 0]];
  /* Boarding up to the height of a chair rail, skipping whatever stands in the way: [from, to]. */
  function wainscot(parent, x0, x1, gaps = [], h = 0.86, { panel: board = panel, rail = oak, skirt = white } = {}) {
    let spans = [[x0, x1]];
    for (const [a, b] of gaps) spans = spans.flatMap(([p, q]) => (b <= p || a >= q ? [[p, q]] : [[p, a], [b, q]])).filter(([p, q]) => q - p > 0.08);
    for (const [p, q] of spans) {
      const w = q - p, m = (p + q) / 2, n = Math.max(1, Math.round(w / 0.2));
      add(parent, rbox(w, h, 0.03, 0.01), board, { p: [m, h / 2, 0.012], cast: false });
      for (let i = 0; i < n; i++) add(parent, rbox(w / n - 0.022, h - 0.24, 0.022, 0.01, 2), board, { p: [p + (i + 0.5) * w / n, h / 2 + 0.04, 0.03], cast: false });
      add(parent, rbox(w, 0.055, 0.07, 0.022), rail, { p: [m, h, 0.03], cast: false }); add(parent, rbox(w, 0.13, 0.05, 0.02), skirt, { p: [m, 0.065, 0.028], cast: false });
    }
  }
  yield; const glass = (geo, parent, p) => add(parent, geo, outside, { p, cast: false, receive: false });
  function arched(parent, x, y, w, h, { reach = 0.95, sheer: cloth = sheer, rail = oak } = {}) {
    const g = group(parent, [x, y, 0]);
    glass(new THREE.PlaneGeometry(w + 0.2, h + 0.2), g, [0, h / 2, -0.15]);
    const frame = (o, i, d, z) => { const s = slab(cutShape(o, [i.slice().reverse()]), d, { bevel: 0.026, seg: 3 }); s.translate(0, 0, z); return s; };
    add(g, frame(archPts(w + 0.2, h + 0.2, 0, -0.1), archPts(w - 0.02, h - 0.02, 0, 0.01), 0.2, -0.12), white);
    add(g, rbox(0.045, h, 0.05, 0.016), white, { p: [0, h / 2, -0.07] }); add(g, rbox(w, 0.045, 0.05, 0.016), white, { p: [0, h * 0.5, -0.07] });
    add(g, rbox(w + 0.4, 0.055, 0.24, 0.024), rail, { p: [0, -0.09, 0.09] });
    F.rail(g, [0, h + 0.17, 0.13], w + 0.62, rail === oak ? honey : rail);
    for (const s of [-1, 1]) F.curtain(g, [s * (w / 2 + 0.24), -0.3, 0.13], (w + 0.48) / 2, h + 0.46, s, cloth, { reach });
    return g;
  }
  /* A door on its hinge. Swings into the room; `hinge` -1 is on its left as you face it, and `wide` is how far it opens. The handle is at the height of their hands. */
  function door(parent, x, w, h, colour, light, hinge, wide = 1.75) {
    const g = group(parent, [x, 0, 0]), swing = group(g, [hinge * (w / 2 - 0.01), 0.02, 0.01]), leaf = group(swing, [-hinge * (w / 2 - 0.01), 0, 0]);
    const surround = slab(polyShape(horseshoePts(w - 0.02, h - 0.01, 0.12, 0)), 0.24, { bevel: 0.045, seg: 4 }); surround.translate(0, 0, -0.17);
    add(g, surround, satin(0xfff0d2, { glow: 0.14 })); add(g, rbox(w + 0.1, 0.03, 0.26, 0.012), honey, { p: [0, 0.008, -0.02] });
    const body = slab(polyShape(archPts(w - 0.03, h - 0.03)), 0.075, { bevel: 0.025, seg: 4 }); body.translate(0, 0, -0.06); add(leaf, body, colour);
    for (const s of [1, -1]) {
      const f = group(leaf, [0, 0, s > 0 ? 0.008 : -0.052], s > 0 ? 0 : PI);
      add(f, slab(polyShape(roundRectPts(w * 0.62, h * 0.29, 0.08, 0, h * 0.25)), 0.03, { bevel: 0.014 }), light); add(f, slab(polyShape(archPts(w * 0.62, h * 0.42, 0, h * 0.47)), 0.03, { bevel: 0.014 }), light);
      add(f, slab(polyShape(heartPts(0.3, 0, h * 0.7)), 0.03, { bevel: 0.013, seg: 3 }), white, { p: [0, 0, 0.02] }); add(f, ball(0.056, 18, 14), gold, { p: [-hinge * s * (w / 2 - 0.125), 0.78, 0.07] }); add(f, cyl(0.066, 0.072, 0.018, 24), gold, { p: [-hinge * s * (w / 2 - 0.125), 0.78, 0.022], r: [PI / 2, 0, 0] });
    }
    mergeStatic(leaf); swing.userData.keep = true;
    /* `shut`: its angle when it is closed, for a door that has been handed over to the scene. */
    const d = { open: 0, peek: 0, shut: 0, turn() { const k = Math.max(d.open, d.peek * 0.13); swing.rotation.y = d.shut + hinge * k * wide; sight(); } };
    return Object.assign(d, { group: g, swing });
  }

  /* ── Downstairs: floor, walls and ceiling ───────────────────────────────── */
  /* The doors are wide enough for a head of 1.03, and straight to well above it. */
  yield; const GREEN_X = 2.73, FRONT = { x: -1.34, w: 1.29, h: 2.18 }, PANE = { x: 0.8, y: 0.98, w: 1.2, h: 1.25 }, GREEN = { x: GREEN_X, w: 1.29, h: 2.18 }, denDoor = GREEN_X - 1.98 + DEN.back, ROSE = { ...ROSE_DOOR, x: -ROSE_DOOR.z }, VIEW = { x: 1.06, y: 1.08, w: 1.15, h: 1.22 };
  yield; const plan = (h) => cutShape([[-X, -NEAR], [X, -NEAR], [X, -BACK], [-X, -BACK]], h ? [[[STAIR.hole, -BACK + 0.2], [STAIR.x1, -BACK + 0.2], [STAIR.x1, -STAIR.front + 0.02], [STAIR.hole, -STAIR.front + 0.02]].map(([x, y]) => [x, Math.min(y, -BACK - 0.004)]).reverse()] : []);
  yield; add(shell, flat(new THREE.ShapeGeometry(plan(false))), boards, { cast: false });
  yield; const far = group(shell, [0, 0, BACK]), right = side(shell, 1), left = side(shell, -1);
  yield; add(far, wallOf([...footing(-X, X, GREEN), [X, UP], [-X, UP]], [archPts(VIEW.w, VIEW.h, VIEW.x, VIEW.y)]), wall, { cast: false });
  yield; add(right, wallOf([...footing(BACK, NEAR, FRONT), [NEAR, UP], [BACK, UP]], [archPts(PANE.w, PANE.h, PANE.x, PANE.y)]), wall, { cast: false });
  yield; add(left, wallOf([...footing(-NEAR, -BACK, ROSE), [-BACK, UP], [-NEAR, UP]], []), wall, { cast: false });
  yield; wainscot(far, STAIR.x1 + 0.04, X, [[GREEN.x - GREEN.w / 2 - 0.12, GREEN.x + GREEN.w / 2 + 0.12]]); wainscot(right, BACK, NEAR, [[FRONT.x - FRONT.w / 2 - 0.12, FRONT.x + FRONT.w / 2 + 0.12]]); wainscot(left, -NEAR, -STAIR.front, [[ROSE.x - ROSE.w / 2 - 0.12, ROSE.x + ROSE.w / 2 + 0.12]]);
  yield; { // ceiling boards, the beams that carry the upper floor, and a moulding round the top of the walls
    yield; const under = flat(slab(plan(true), 0.1, { bevel: 0.004, seg: 1 })), over = flat(slab(plan(true), UP - H - 0.1, { bevel: 0.004, seg: 1 }));
    yield; add(shell, under, plaster, { p: [0, H, 0], cast: false }); add(shell, over, boards, { p: [0, H + 0.1, 0], cast: false });
    yield; for (const z of [-0.35, 1.0, 2.35, 3.7]) add(shell, rbox(X * 2, 0.17, 0.17, 0.045, 3), honey, { p: [0, H - 0.05, z], cast: false });
    yield; add(shell, rbox(X * 2, 0.2, 0.12, 0.04, 3), honey, { p: [0, H - 0.03, STAIR.front + 0.085], cast: false });
    yield; add(shell, rbox(0.1, UP - H + 0.06, STAIR.w + 0.02, 0.02), oak, { p: [STAIR.x1 + 0.05, (H + UP) / 2 - 0.012, STAIR.z], cast: false }); add(shell, rbox(0.06, UP - H + 0.02, STAIR.w, 0.02), oak, { p: [STAIR.hole - 0.03, (H + UP) / 2, STAIR.z], cast: false });
    yield; add(far, rbox(X - STAIR.x1, 0.09, 0.08, 0.03), white, { p: [(X + STAIR.x1) / 2, H - 0.045, 0.03], cast: false }); for (const s of [right, left]) add(s, rbox(NEAR - BACK, 0.09, 0.08, 0.03), white, { p: [(s === right ? 1 : -1) * (NEAR + BACK) / 2, H - 0.045, 0.03], cast: false });
  }

  yield; for (const s of [-1, 1]) { add(shell, rbox(0.1, H, 0.1, 0.035), white, { p: [s * (X - 0.02), H / 2, BACK + 0.02], cast: false }); add(atticShell, rbox(0.12, KNEE, 0.12, 0.035), honey, { p: [s * (X - 0.03), UP + KNEE / 2, BACK + 0.03], cast: false }); }

  /* ── The staircase ──────────────────────────────────────────────────────── */
  yield; const runnerMat = keep(new THREE.MeshStandardMaterial({ color: 0xf0a9b9, roughness: 0.95, emissive: 0xffb48a, emissiveIntensity: 0.05 }));
  yield; {
    yield; const slope = (x) => (x - STAIR.x0) * tan(PITCH), F0 = STAIR.front, runner = group(shell); runner.userData.keep = true;
    for (let i = 1; i < STAIR.n; i++) {
      yield; const x = STAIR.x0 + (i - 0.5) * RUN, y = i * RISE;
      add(shell, rbox(RUN + 0.02, RISE, STAIR.w, 0.01), white, { p: [x + 0.01, y - RISE / 2 - 0.02, STAIR.z] }); add(shell, rbox(RUN + 0.055, 0.045, STAIR.w, 0.02), oak, { p: [x - 0.014, y - 0.02, STAIR.z] });
      add(runner, rbox(RUN + 0.05, 0.02, 0.5, 0.009), runnerMat, { p: [x - 0.02, y + 0.008, STAIR.z], cast: false }); add(runner, rbox(0.016, RISE - 0.03, 0.5, 0.007), runnerMat, { p: [x - RUN / 2 - 0.006, y - RISE / 2 - 0.02, STAIR.z], cast: false });
    }
    yield; mergeStatic(runner);
    // the closed side, with a bookcase built into its tall end and a little cupboard in its low one
    yield; const face = group(shell, [0, 0, F0]), nook = [[-1.95, 0.24], [-0.6, 0.24], [-0.6, 2.3], [-1.95, 1.02]];
    yield; const skin = slab(cutShape([[STAIR.x0 - 0.05, 0], [STAIR.x1, 0], [STAIR.x1, slope(STAIR.x1) - 0.02], [STAIR.x0 - 0.05, 0.12]], [nook.slice().reverse()]), 0.07, { bevel: 0.015 }); skin.translate(0, 0, -0.035);
    yield; add(face, skin, panel); add(shell, rbox(0.07, UP - 0.2, STAIR.w + 0.02, 0.02), panel, { p: [STAIR.x1 - 0.03, (UP - 0.2) / 2, STAIR.z - 0.01] });
    yield; const long = hypot(STAIR.x1 - STAIR.x0, UP), mid = [(STAIR.x0 + STAIR.x1) / 2, slope((STAIR.x0 + STAIR.x1) / 2)];
    yield; add(face, rbox(long, 0.075, 0.11, 0.03), oak, { p: [mid[0] - 0.02, mid[1] + 0.075, 0], r: [0, 0, PITCH] }); add(face, rbox(STAIR.x1 - STAIR.x0, 0.13, 0.1, 0.03), white, { p: [mid[0], 0.065, 0.01] });
    yield; add(face, new THREE.ShapeGeometry(polyShape([[-2.0, 0.2], [-0.55, 0.2], [-0.55, 2.42], [-2.0, 1.06]])), satin(0xe3c6a4), { p: [0, 0, -0.4], cast: false });
    yield; const edge = nook.map(([x, y]) => [x, y]); for (let i = 0; i < 4; i++) { const [a, b] = [edge[i], edge[(i + 1) % 4]], l = hypot(b[0] - a[0], b[1] - a[1]); add(face, rbox(l + 0.05, 0.05, 0.1, 0.02), oak, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.012], r: [0, 0, atan2(b[1] - a[1], b[0] - a[0])] }); }
    for (const [i, y] of [0.24, 0.72, 1.16, 1.6].entries()) {
      yield; const x0 = Math.max(-1.95, STAIR.x0 + (y + 0.62) / tan(PITCH)), w = -0.6 - x0, s = group(face, [x0, y, -0.2]);
      add(s, rbox(w, 0.035, 0.38, 0.012), oak, { p: [w / 2, 0, 0], cast: false }); const on = 0.018;
      if (i === 0) { F.row(s, [0.05, on, 0.03], 0.52, 3, 0.3); F.basket(s, [0.95, on, 0.03], { r: 0.15, h: 0.18, fill: CLAY.lavender }); }
      if (i === 1) { F.posy(s, [0.13, on, 0.05], { seed: 6 }); F.row(s, [0.34, on, 0.03], 0.62, 8, 0.28); }
      if (i === 2) { F.row(s, [0.04, on, 0.03], 0.34, 14, 0.26); F.picture(s, [0.62, on + 0.13, 0.06], art, 1, { w: 0.22, h: 0.24, easel: true }); }
      if (i === 3) { F.teapot(s, [w - 0.22, on, 0.04], 0.4, CLAY.lavender, CLAY.white); }
    }
    yield; add(face, slab(polyShape(archPts(0.44, 0.6, -2.42, 0.14)), 0.04, { bevel: 0.018 }), pink, { p: [0, 0, 0.02] }); add(face, slab(polyShape(heartPts(0.14, -2.42, 0.5)), 0.03, { bevel: 0.012 }), white, { p: [0, 0, 0.045] }); add(face, ball(0.022), gold, { p: [-2.27, 0.4, 0.075] });
    // banister: a rail at the height of their hands
    yield; for (let x = STAIR.x0 + 0.16; x < -1.28; x += 0.2) add(face, rod(0.02, 0.52, 10), white, { p: [x, slope(x) + 0.08, 0] });
    yield; const a = STAIR.x0 - 0.02, b = -1.22, l = hypot(b - a, slope(b) - slope(a)); add(face, rbox(l, 0.06, 0.085, 0.028), oak, { p: [(a + b) / 2, (slope(a) + slope(b)) / 2 + 0.62, 0], r: [0, 0, PITCH] });
    yield; add(face, rbox(0.12, 0.8, 0.12, 0.03), oak, { p: [STAIR.x0 - 0.06, 0.4, 0] }); add(face, ball(0.08), oak, { p: [STAIR.x0 - 0.06, 0.87, 0] });
  }

  /* ── Upstairs: under the roof ───────────────────────────────────────────── */
  yield; const EYE = { y: 1.98, r: 0.52 };
  yield; {
    yield; const gable = group(atticShell, [0, UP, BACK]);
    yield; add(gable, wallOf([[-X, -0.02], [X, -0.02], [X, KNEE], [0, RIDGE], [-X, KNEE]], [circlePts(EYE.r, 0, EYE.y)]), plaster, { cast: false });
    yield; wainscot(gable, STAIR.x1 + 0.02, X, [], 0.8);
    yield; for (const s of [-1, 1]) {
      const knee = side(atticShell, s, UP), z = s > 0 ? [BACK, NEAR] : [-NEAR, -BACK]; add(knee, wallOf([[z[0], 0], [z[1], 0], [z[1], KNEE + 0.05], [z[0], KNEE + 0.05]], []), plaster, { cast: false });
      wainscot(knee, s > 0 ? BACK : -NEAR, s > 0 ? NEAR : -STAIR.front, [], 0.72);
      const a = [s * X, UP + KNEE, BACK], b = [s * X, UP + KNEE, NEAR], c = [0, UP + RIDGE, NEAR], d = [0, UP + RIDGE, BACK]; add(atticShell, s > 0 ? quad(b, a, d, c, 3.4, 1.9) : quad(a, b, c, d, 3.4, 1.9), planks, { cast: false });
      const len = hypot(X, RIDGE - KNEE), beam = rbox(0.15, len, 0.17, 0.04);
      for (const zz of [BACK + 0.08, -1.35, 0, 1.35, 2.7, 4.05]) add(atticShell, beam, honey, { p: [s * (X / 2 - 0.045), UP + (KNEE + RIDGE) / 2 - 0.055, zz], r: [0, 0, s * SLOPE], cast: false });
      add(atticShell, rbox(0.15, 0.15, NEAR - BACK, 0.04), honey, { p: [s * (X - 0.05), UP + KNEE + 0.03, (NEAR + BACK) / 2], cast: false });
    }
    yield; add(atticShell, rbox(0.2, 0.22, NEAR - BACK, 0.05), honey, { p: [0, UP + RIDGE - 0.1, (NEAR + BACK) / 2], cast: false });
    yield; for (const z of [-1.35, 0, 1.35, 2.7]) { const y = 2.72, w = X * (RIDGE - y) / (RIDGE - KNEE); add(atticShell, rbox(w * 2 + 0.06, 0.16, 0.15, 0.04), honey, { p: [0, UP + y, z], cast: false }); }
    // the round window
    yield; const w = group(gable, [0, EYE.y, 0]), r = EYE.r, ringOf = (o, i, d, z) => { const s = slab(cutShape(circlePts(o, 0, 0, 48), [circlePts(i, 0, 0, 48).reverse()]), d, { bevel: 0.03, seg: 4 }); s.translate(0, 0, z); return s; };
    yield; glass(new THREE.PlaneGeometry(r * 2.3, r * 2.3), w, [0, 0, -0.15]); add(w, ringOf(r + 0.11, r - 0.015, 0.22, -0.13), oak); add(w, rbox(0.045, r * 2, 0.05, 0.016), white, { p: [0, 0, -0.06] }); add(w, rbox(r * 2, 0.045, 0.05, 0.016), white, { p: [0, 0, -0.06] });
    yield; F.rail(w, [0, r + 0.2, 0.15], 1.62); for (const s of [-1, 1]) F.curtain(w, [s * 0.74, -0.92, 0.15], 0.74, 1.12 + r, s, sheer, { tie: 0.4, reach: 0.86 });
    yield; add(w, rbox(1.3, 0.05, 0.2, 0.022), oak, { p: [0, -r - 0.2, 0.09] }); F.posy(w, [-0.34, -r - 0.175, 0.1], { r: 0.062, seed: 21, flower: CLAY.lavender }); F.posy(w, [0.36, -r - 0.175, 0.1], { r: 0.07, seed: 24, pot: CLAY.peach, flower: CLAY.white });
    // the rail round the stairwell
    yield; const rl = group(atticShell, [0, UP, STAIR.front + 0.06]), x0 = STAIR.hole - 0.06, x1 = STAIR.x1 + 0.02;
    yield; for (let x = x0 + 0.19; x < x1 - 0.1; x += 0.19) add(rl, rod(0.021, 0.74, 10), white, { p: [x, 0.02, 0] });
    yield; add(rl, rbox(x1 - x0, 0.06, 0.09, 0.028), oak, { p: [(x0 + x1) / 2, 0.79, 0] }); add(rl, rbox(x1 - x0, 0.05, 0.1, 0.02), oak, { p: [(x0 + x1) / 2, 0.02, 0] });
    yield; for (const x of [x0, x1]) { add(rl, rbox(0.12, 0.92, 0.12, 0.03), oak, { p: [x, 0.46, 0] }); add(rl, ball(0.078), oak, { p: [x, 0.98, 0] }); }
    yield; for (let z = -0.2; z > -0.9; z -= 0.19) add(rl, rod(0.021, 0.74, 10), white, { p: [x0, 0.02, z] }); add(rl, rbox(0.09, 0.06, 0.95, 0.028), oak, { p: [x0, 0.79, -0.5] }); add(rl, rbox(0.1, 0.05, 0.95, 0.02), oak, { p: [x0, 0.02, -0.5] });
  }

  /* ── Soft shade where surfaces meet ─────────────────────────────────────── */
  yield; let strip;
  yield; {
    yield; const [c, x] = TX.makeCanvas(4, 64), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64);
    yield; const dim = keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(c)), color: 0x6b3d2c, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    strip = (parent, a, b, c1, d) => add(parent, quad(a, b, c1, d, 1, 1), dim, { cast: false, receive: false }).renderOrder = 1;         // a and b lie in the corner
    yield; const e = 0.004, k = 0.55;
    yield; const S = group(shell), A = group(atticShell); S.userData.keep = A.userData.keep = true;
    yield; strip(S, [STAIR.x1, e, BACK], [X, e, BACK], [X, e, BACK + k], [STAIR.x1, e, BACK + k]); strip(S, [STAIR.x0, e, STAIR.front + 0.05], [STAIR.x1, e, STAIR.front + 0.05], [STAIR.x1, e, STAIR.front + k], [STAIR.x0, e, STAIR.front + k]);
    yield; for (const s of [-1, 1]) { strip(S, [s * X, e, BACK], [s * X, e, NEAR], [s * (X - k), e, NEAR], [s * (X - k), e, BACK]); strip(S, [s * (X - 0.012), H, BACK], [s * (X - 0.012), H, NEAR], [s * (X - 0.012), H - k, NEAR], [s * (X - 0.012), H - k, BACK]); strip(S, [s * (X - 0.012), 0.9, BACK], [s * (X - 0.012), H, BACK], [s * (X - 0.012), H, BACK + k], [s * (X - 0.012), 0.9, BACK + k]); }
    yield; strip(S, [STAIR.x1, H, BACK + 0.012], [X, H, BACK + 0.012], [X, H - k, BACK + 0.012], [STAIR.x1, H - k, BACK + 0.012]); strip(S, [X, 0.9, BACK + 0.012], [X, H, BACK + 0.012], [X - k, H, BACK + 0.012], [X - k, 0.9, BACK + 0.012]);
    yield; strip(A, [STAIR.x1 + 0.1, UP + e, BACK], [X, UP + e, BACK], [X, UP + e, BACK + k], [STAIR.x1 + 0.1, UP + e, BACK + k]);
    yield; for (const s of [-1, 1]) { const q = [s * X, UP + KNEE], t = [0, UP + RIDGE], n = 0.72, lx = lerp(q[0], t[0], 0), z = BACK + 0.012; strip(A, [s * X, UP + e, s < 0 ? STAIR.front + 0.1 : BACK], [s * X, UP + e, NEAR], [s * (X - k), UP + e, NEAR], [s * (X - k), UP + e, s < 0 ? STAIR.front + 0.1 : BACK]); strip(A, [lx, q[1], z], [t[0], t[1], z], [t[0], t[1] - n, z], [lx, q[1] - n * 0.6, z]); }
    mergeStatic(S); mergeStatic(A);
  }

  /* ── The living room ────────────────────────────────────────────────────── */
  yield; const frontDoor = door(right, FRONT.x, FRONT.w, FRONT.h, pink, satin(0xf8c8d1, { glow: 0.14 }), -1), greenDoor = door(far, GREEN.x, GREEN.w, GREEN.h, satin(CLAY.sage, { glow: 0.12 }), satin(0xcbe3b2, { glow: 0.14 }), 1, 1.57);          // the green one stops short of the front door's frame
  yield; glass(new THREE.PlaneGeometry(9, 5), right, [BACK + 0.02 + 4.5, 1.1, -1.0]); glass(new THREE.PlaneGeometry(0.85, 5), far, [X + 0.58, 1.1, 0.02]);      // round the corner too, so the next room stays out of it
  yield; add(right, rbox(1.75, 0.08, 0.8, 0.03), satin(0xfbe3c4), { p: [FRONT.x, -0.05, -0.55], cast: false });        // the doorstep
  yield; arched(far, VIEW.x, VIEW.y, VIEW.w, VIEW.h); arched(right, PANE.x, PANE.y, PANE.w, PANE.h);
  yield; const rugA = keep(new THREE.MeshStandardMaterial({ map: keep(F.rugArt(['#fbeedd', '#f0b3bd', '#dcc3a0', '#c4b3e2'])), roughness: 1 })), rugB = keep(new THREE.MeshStandardMaterial({ map: keep(F.rugArt(['#fdeee0', '#f2b9a9', '#e7b98e', '#b9cf9f'])), roughness: 1 }));
  yield; F.rug(below, [0.86, 0, -0.56], rugA, { r: 1.12, stretch: 1.38, edge: CLAY.peach });
  yield; F.sofa(below, [0.79, 0, -2.12]); yield; F.armchair(below, [-1.08, 0, -0.42], 1.12); F.pile(below, [-1.45, 0, 0.3], [CLAY.lavender, CLAY.butter, CLAY.pink], 0.5, 0.31); F.pouf(below, [2.42, 0, 0.06]);
  yield; { const t = F.roundTable(below, [0.86, 0, -0.58], { r: 0.5, h: 0.36, stretch: 1.35 }), y = 0.36; F.cup(t, [-0.34, y, 0.12], CLAY.pink, 2.4); F.cup(t, [0.04, y, 0.27], CLAY.lavender, 0.5); F.pile(t, [0.38, y, 0.03], [CLAY.sage, CLAY.pink, CLAY.butter], 0.3, 0.28); F.posy(t, [-0.02, y, -0.12], { r: 0.075, flower: CLAY.pink }); }
  yield; { const t = F.sideTable(below, [-0.48, 0, -1.32], { r: 0.21, h: 0.42 }); F.tableLamp(t, [0, 0.42, 0], shade, CLAY.pink, 1.1); }          // in the corner between the sofa and the armchair, with light for both
  yield; F.lantern(below, [0.95, H - 0.01, -0.5], shade, 0.24, 0.22);
  yield; F.plant(below, [3.2, 0, 0.4], { r: 0.16, h: 0.25, tall: 0.74, n: 13, seed: 4, stand: true, pot: CLAY.white });
  yield; add(below, rbox(0.66, 0.02, 1.12, 0.009), satin(CLAY.lavender, { bumpScale: 1 }), { p: [3.14, 0.011, FRONT.x], cast: false }); add(below, slab(polyShape(heartPts(0.3)), 0.012, { bevel: 0.004, seg: 1 }), white, { p: [3.14, 0.016, FRONT.x], r: [R, 0, R], cast: false });
  yield; { // hooks by the door, low enough to reach, with a scarf and a hat
    yield; const h = group(right, [-0.32, 1.28, 0]); add(h, rbox(0.5, 0.08, 0.035, 0.016), oak, { p: [0, 0, 0.02] }); for (const x of [-0.18, 0, 0.18]) add(h, tube([[x, 0, 0.03], [x, -0.02, 0.09], [x, 0.02, 0.11]], 0.01, 8, 6), gold, { cast: false });
    yield; add(h, F.sheet(8, 20, (u, v) => [-0.18 + (u - 0.5) * 0.13 + 0.01 * sin(v * 7), 0.0 - v * 0.62, 0.095 + 0.012 * sin(u * 9 + v * 3)]), satin(CLAY.sage, { side: THREE.DoubleSide, bumpScale: 1 })); add(h, turned([[0, 0.12], [0.09, 0.11], [0.12, 0.03], [0.21, 0.012], [0.215, 0], [0, 0]], 30), satin(0xeccb95, { bumpScale: 0.9 }), { p: [0.065, -0.05, 0.155], r: [1.25, 0, 0] });
  }
  yield; F.picture(far, [-2.98, 1.62, 0.02], art, 7, { w: 0.36, h: 0.42 }); F.picture(far, [-2.42, 2.12, 0.02], art, 2, { w: 0.42, h: 0.36 }); F.picture(far, [-1.86, 2.52, 0.02], art, 5, { w: 0.3, h: 0.3 });
  yield; { // the low cabinet on the left, with a gramophone's worth of small things
    yield; const d = F.dresser(below, [-3.33, 0, 1.5], L, { w: 1.45, h: 0.7 }); F.plant(d, [-0.5, 0.73, 0], { r: 0.095, h: 0.14, tall: 0.36, n: 9, seed: 8 }); F.tableLamp(d, [0.52, 0.73, 0], shade, CLAY.sage, 0.85); F.picture(d, [0.02, 0.87, -0.05], art, 6, { w: 0.3, h: 0.28, easel: true }); F.pile(d, [0.2, 0.73, 0.1], [CLAY.pink, CLAY.lavender], 0.4, 0.17);
    yield; F.picture(left, [-1.1, 1.72, 0.02], art, 3, { w: 0.42, h: 0.46 }); F.picture(left, [-1.7, 1.66, 0.02], art, 1, { w: 0.34, h: 0.34 }); F.basket(below, [-3.2, 0, 2.55], { r: 0.2, fill: CLAY.butter });
    // the way to the kitchen, as it looks from this side
    yield; { const arch = slab(polyShape(horseshoePts(ROSE.w - 0.09, ROSE.h - 0.045, 0.12, 0)), 0.225, { bevel: 0.04, seg: 4 }); arch.translate(0, 0, -0.16); add(left, arch, satin(0xfff0d2, { glow: 0.14 }), { p: [ROSE.x, 0, 0] }); add(left, rbox(ROSE.w - 0.04, 0.034, 0.23, 0.012), honey, { p: [ROSE.x, 0.012, -0.05], cast: false }); }
  }
  yield; F.floorLamp(below, [3.22, 0, 1.95], shade); F.basket(below, [3.05, 0, 1.12], { r: 0.2, fill: CLAY.peach });

  // the empty frame, waiting for the next adventure
  yield; const frame = group(below, [-0.08, 1.74, BACK + 0.03]); frame.userData.keep = true; frame.scale.setScalar(0.54);
  yield; {
    yield; const w = 1.0, h = 0.82, gilt = keep(brass({ color: 0xe2b65c, roughness: 0.5, metalness: 0.6 })), [c, x] = TX.makeCanvas(512, 384);
    x.drawImage(TX.paperCanvas(256, { base: '#f7eedd' }), 0, 0, 512, 512); x.strokeStyle = 'rgba(113,132,165,0.55)'; x.setLineDash([10, 10]); x.lineWidth = 3; x.strokeRect(70, 60, 372, 264);
    yield; const tex = keep(new THREE.CanvasTexture(c)); tex.colorSpace = THREE.SRGBColorSpace;
    yield; add(frame, slab(cutShape(roundRectPts(w, h, 0.1), [roundRectPts(w - 0.17, h - 0.17, 0.05).reverse()]), 0.07, { bevel: 0.032, seg: 4 }), gilt); add(frame, new THREE.PlaneGeometry(w - 0.12, h - 0.12), keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 })), { p: [0, 0, 0.012], cast: false });
    yield; const label = keep(TX.labelTexture(CONFIG.nextAdventure.plaque, { w: 768, h: 96, bg: '#efcf8f', color: '#4a3a22', font: 'italic 500 46px "Cormorant Garamond", Georgia, serif', paper: false }));
    yield; add(frame, rbox(0.96, 0.14, 0.03, 0.013), gilt, { p: [0, -h / 2 - 0.13, 0.004], cast: false }); add(frame, new THREE.PlaneGeometry(0.9, 0.112), keep(new THREE.MeshStandardMaterial({ map: label, roughness: 0.6 })), { p: [0, -h / 2 - 0.13, 0.021], cast: false });
  }

  /* ── The bedroom ────────────────────────────────────────────────────────── */
  yield; const plaid = keep(new THREE.MeshStandardMaterial({ map: keep(F.plaidArt()), roughness: 1, side: THREE.DoubleSide }));
  yield; const bed = F.bed(above, [BED.x, 0, BED.back], plaid, { w: BED.w, l: BED.l, top: BED.top, hips: BED.hips - BED.back, side: BED.side });
  yield; F.lantern(above, [0.1, roofAt(0.1) - UP - 0.05, -2.3], shade, 1.22, 0.17);                 // on this side they come up the stairs, so the light hangs over their heads
  yield; { const t = F.sideTable(above, [3.26, 0, -2.36], { r: 0.22, h: 0.42, color: CREAM_TABLE }); F.tableLamp(t, [-0.02, 0.42, -0.04], shade, CLAY.peach, 0.9); F.pile(t, [0.08, 0.42, 0.12], [CLAY.pink, CLAY.sage], 0.5, 0.15); }
  yield; F.rug(above, [-1.2, 0, 0.32], rugB, { r: 1.28, stretch: 1.12, edge: CLAY.pink });
  yield; { const t = F.roundTable(above, [-1.3, 0, 0.2], { r: 0.5, h: 0.38 }), y = 0.38; F.teapot(t, [0.06, y, -0.1], 0.5); F.cup(t, [-0.25, y, 0.12], CLAY.pink, 2.6); F.cup(t, [0.16, y, 0.24], CLAY.lavender, -0.4); F.pile(t, [0.33, y, -0.06], [CLAY.butter, CLAY.lavender, CLAY.sage], -0.5, 0.18); add(t, turned([[0, 0.012], [0.09, 0.012], [0.115, 0.03], [0.11, 0.02], [0.08, 0], [0, 0]], 28), white, { p: [-0.13, y, -0.2] }); for (let i = 0; i < 3; i++) add(t, cyl(0.03, 0.03, 0.016, 16), satin(HONEYED), { p: [-0.13 + cos(i * 2.1) * 0.035, y + 0.026 + i * 0.006, -0.2 + sin(i * 2.1) * 0.035] }); }
  yield; F.stool(above, [-2.14, 0, 0.5], CLAY.sage); F.stool(above, [-1.3, 0, 1.08], CLAY.pink, 0.6); F.stool(above, [-0.44, 0, 0.44], CLAY.butter, 1.2);
  yield; { // a low bookcase under the eaves on the right
    yield; const b = F.bookcase(above, [3.33, 0, 1.1], R, { w: 1.5, h: 0.74, fill: (s, i, w) => { if (i) { F.row(s, [0, 0, 0.02], w * 0.5, 22, 0.24); F.posy(s, [w * 0.72, 0, 0.02], { seed: 31, flower: CLAY.butter }); } else { F.basket(s, [0.2, 0, 0.0], { r: 0.13, h: 0.15, fill: CLAY.pink }); F.row(s, [w * 0.38, 0, 0.02], w * 0.58, 25, 0.24); } } });
    yield; F.plant(b, [-0.52, 0.765, 0], { r: 0.09, h: 0.13, tall: 0.34, n: 9, seed: 12, pot: CLAY.white }); F.picture(b, [-0.05, 0.91, -0.02], art, 5, { w: 0.28, h: 0.28, easel: true }); F.tableLamp(b, [0.5, 0.765, 0], shade, CLAY.white, 0.72);
  }
  yield; { // drawers under the eaves on the left
    yield; const d = F.dresser(above, [-3.3, 0, 0.25], L, { w: 1.3, h: 0.66, color: 0xe9ddf6 }); F.posy(d, [0.42, 0.69, 0], { r: 0.08, seed: 41, flower: CLAY.peach }); F.picture(d, [0.05, 0.84, -0.06], art, 0, { w: 0.28, h: 0.3, easel: true }); F.pile(d, [-0.34, 0.69, 0.02], [CLAY.sage, CLAY.peach, CLAY.pink], 0.2, 0.18);
    yield; F.basket(above, [-3.08, 0, 1.35], { r: 0.23, h: 0.3, fill: CLAY.lavender }); F.plant(above, [-3.12, 0, -1.02], { r: 0.15, h: 0.24, tall: 0.62, n: 12, seed: 17, stand: true, pot: CLAY.peach });
  }
  yield; F.basket(above, [3.2, 0, 2.15], { r: 0.2, h: 0.24, fill: CLAY.sage }); F.hanging(above, [-1.35, roofAt(1.35) - UP - 0.12, -1.3], { drop: 0.34 }); F.hanging(above, [2.5, roofAt(2.5) - UP - 0.12, 1.75], { drop: 0.16, r: 0.1, seed: 9 });
  yield; F.picture(above, [0.97, 1.7, BACK + 0.02], art, 4, { w: 0.3, h: 0.34 }); F.picture(above, [1.4, 1.92, BACK + 0.02], art, 1, { w: 0.34, h: 0.34 }); F.picture(above, [1.86, 1.62, BACK + 0.02], art, 3, { w: 0.3, h: 0.34 }); F.picture(above, [-1.3, 1.72, BACK + 0.02], art, 2, { w: 0.4, h: 0.34 });

  /* Fairy lights, looped from rafter to rafter */
  yield; const spots = [], glows = [];
  yield; {
    yield; const cord = satin(0xb98a62), at = (x, z) => [x, roofAt(x) - UP - 0.17, z];
    yield; const swags = [[at(-2.75, -2.45), at(-1.2, -2.0), 0.16, 7], [at(1.2, -2.0), at(2.75, -2.45), 0.16, 7], [at(-1.2, -2.0), at(1.2, -2.0), 0.2, 9], [at(-2.6, -1.35), at(0, -1.35), 0.26, 11], [at(0, -1.35), at(2.6, -1.35), 0.26, 11], [at(-2.8, 0), at(0, 0), 0.3, 12], [at(0, 0), at(2.8, 0), 0.3, 12], [at(-2.8, 1.35), at(0, 1.35), 0.3, 11], [at(0, 1.35), at(2.8, 1.35), 0.3, 11]];
    yield; for (const [a, b, sag, n] of swags) {
      const pt = (t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
      add(above, tube(Array.from({ length: 13 }, (_, i) => pt(i / 12)), 0.0065, 22, 5), cord, { cast: false });
      for (let i = 0; i < n; i++) { const p = pt((i + 0.5) / n); add(above, ball(0.026, 10, 8), bulb, { p: [p[0], p[1] - 0.035, p[2]], s: [1, 1.25, 1], cast: false, receive: false }); spots.push(p[0], p[1] - 0.035, p[2]); }
    }
  }
  yield; const spark = keep(TX.glowTexture(64)), halo = keep(new THREE.PointsMaterial({ map: spark, color: 0xffb562, size: 0.34, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  yield; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); const p = new THREE.Points(g, halo); p.userData.keep = true; above.add(p); }
  // the pool of light round each lamp
  yield; const pool = (parent, p, size, k = 1, color = 0xffb46a, byDay = 0.45, own = false) => { const s = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: spark, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); s.position.set(...p); s.scale.setScalar(size); s.userData.keep = true; parent.add(s); if (!own) glows.push([s.material, k, byDay]); return s; };                      // `own`: whoever asked for it lights it
  yield; pool(below, [0.95, 2.28, -0.4], 1.7, 0.7); pool(below, [-0.48, 0.82, -1.24], 1.2); pool(above, [0.1, 2.12, -2.2], 1.5); pool(above, [3.22, 0.75, -2.2], 1.1);
  /* The living room's fourth wall, behind the place it is looked at from: only seen on the way back in through the green door. */
  yield; const fourth = group(scene, [0, 0, NEAR], PI);
  yield; add(fourth, wallOf([[-X, 0], [X, 0], [X, H], [-X, H]], []), wall, { cast: false }); wainscot(fourth, -X, X); add(fourth, rbox(X * 2, 0.09, 0.08, 0.03), white, { p: [0, H - 0.045, 0.03], cast: false });
  yield; F.picture(fourth, [-0.55, 1.66, 0.02], art, 4, { w: 0.46, h: 0.4 }); F.picture(fourth, [0.1, 1.72, 0.02], art, 6, { w: 0.38, h: 0.46 }); F.picture(fourth, [1.9, 1.68, 0.02], art, 0, { w: 0.5, h: 0.42 });

  /* ── The gaming room ────────────────────────────────────────────────────── */
  yield; const gaming = yield* buildGamingRoom(den, { keep, wallOf, footing, wainscot, arched, quad, flat, pool, shadeStrip: (...q) => strip(...q), doorway: { ...GREEN, x: -denDoor } });
  yield; const twinkle = keep(new THREE.PointsMaterial({ map: spark, color: 0xe7a8e8, size: 0.36, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  yield; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gaming.spots, 3)); const p = new THREE.Points(g, twinkle); p.userData.keep = true; den.add(p); }
  scene.attach(greenDoor.swing);                                                          // the green door belongs to both rooms

  /* ── The kitchen ────────────────────────────────────────────────────────── */
  yield; const cookDoor = { x: ROSE_DOOR.z - KITCHEN.z, w: ROSE.w, h: ROSE.h }, kitchen = yield* buildKitchen(cook, { keep, wallOf, footing, wainscot, arched, flat, pool, shade, art, shadeStrip: (...q) => strip(...q), door: cookDoor });
  yield; const roseDoor = door(group(cook, [KITCHEN.half, 0, 0], R), cookDoor.x, cookDoor.w, cookDoor.h, satin(0xf3bcc8, { glow: 0.12 }), satin(0xfbe0df, { glow: 0.14 }), -1, 1.57); scene.attach(roseDoor.swing); roseDoor.shut = R;

  // daylight falling through the front window
  yield; const [bc, bx] = TX.makeCanvas(128, 128); bx.filter = 'blur(3px)'; bx.fillStyle = '#fff'; for (const [x, y] of [[14, 18], [68, 18], [14, 68], [68, 68]]) bx.fillRect(x, y, 46, 42);
  yield; const beam = keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(bc)), color: 0xffd9a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  yield; for (const [parent, a] of [[below, [[3.35, 0.35], [3.35, 1.5], [1.75, 1.95], [1.75, 0.8]]], [above, [[-1.05, -1.35], [0.25, -1.35], [0.0, -0.35], [-1.3, -0.35]]], [den, [[-1.75, -1.75], [-0.65, -1.75], [-0.35, -0.75], [-1.45, -0.75]]], [cook, [[-0.25, -1.9], [0.85, -1.9], [1.1, -0.95], [0.0, -0.95]]]]) { const y = 0.03, m = add(parent, quad(...a.map(([x, z]) => [x, y, z]), 1, 1), beam, { cast: false, receive: false }); m.material.side = THREE.DoubleSide; m.userData.keep = true; m.renderOrder = 2; }

  /* ── What can be touched ────────────────────────────────────────────────── */
  yield; const item = (id, room, label, chip, hit, anchor, glow) => { items.push({ id, modes: [room], label, chip, hit, anchor: V3(...anchor), still: true, glow, lit: chip === 'up' || chip === 'down' }); };
  yield; const ease = (d) => (k) => { d.peek = k; d.turn(); };
  yield; item('upstairs', 'living', 'Go upstairs', 'up', (() => { const g = group(shell, [(STAIR.x0 + STAIR.x1) / 2, UP / 2 + 0.42, STAIR.z]); g.rotation.z = PITCH; g.userData.keep = true; return hitBox(g, 4.3, 1.15, 1.2); })(), [-2.72, 1.05, STAIR.z + 0.1], (k) => { runnerMat.emissiveIntensity = 0.05 + k * 0.42; });
  yield; item('gaming', 'living', 'Our gaming room', 'door', hitBox(far, GREEN.w + 0.2, GREEN.h + 0.1, 0.4, [GREEN.x, GREEN.h / 2, 0.1]), [GREEN.x, 1.02, BACK + 0.12], ease(greenDoor));
  yield; item('lounge', 'gaming', 'Back to the living room', 'door', hitBox(group(den, [-DEN.x, 0, 0], PI / 2), GREEN.w + 0.2, GREEN.h + 0.1, 0.4, [-denDoor, GREEN.h / 2, 0.1]), denAt(-DEN.x + 0.1, 1.02, denDoor), ease(greenDoor));
  yield; item('kitchen', 'living', 'Our kitchen', 'door', hitBox(left, ROSE.w + 0.2, ROSE.h + 0.1, 0.4, [ROSE.x, ROSE.h / 2, 0.1]), [-X + 0.12, 1.02, ROSE_DOOR.z], ease(roseDoor));
  yield; item('pantry', 'kitchen', 'Back to the living room', 'door', hitBox(group(cook, [KITCHEN.half, 0, 0], R), ROSE.w + 0.2, ROSE.h + 0.1, 0.4, [cookDoor.x, ROSE.h / 2, 0.1]), cookAt(KITCHEN.half - 0.1, 1.02, cookDoor.x), ease(roseDoor));
  // what they can use: each has a dot of its own, so it can be found, and reached from the keyboard
  yield; const use = (id, room, label, parent, [w, h, d], p, anchor, more = {}) => { item(id, room, label, 'dot', hitBox(parent, w, h, d, p), anchor, null); Object.assign(items[items.length - 1], { use: true }, more); };
  yield; use('sofa', 'living', 'Sit on the sofa', below, [2.3, 0.62, 0.9], [0.79, 0.31, -2.12], [0.79, 0.34, -1.72]); use('armchair', 'living', 'Sit in the armchair', group(below, [-1.08, 0, -0.42], 1.12), [1.08, 0.62, 0.9], [0, 0.31, 0], [-0.88, 0.34, -0.33]);
  yield; use('gamer', 'gaming', 'Sit in the gaming chair', group(den, [GAMER.x, 0, GAMER.z]), [0.72, 1.12, 0.8], [0, 0.58, 0], denAt(GAMER.x, 0.56, GAMER.z));
  yield; item('play', 'gaming', 'Play Game', 'play', hitBox(group(den, [GAMER.x, 1.14, -2.44]), 1.1, 0.64, 0.06), denAt(GAMER.x, 1.56, -2.44), null); items[items.length - 1].named = true;
  yield; use('bed', 'bedroom', 'Lie down for a while', above, [BED.w + 0.1, 0.52, BED.l], [BED.x, 0.26, BED.back + BED.l / 2], [BED.x, UP + 0.45, BED.back + BED.l - 0.35]);
  yield; { const f = kitchen.fridge, at = (v) => f.group.localToWorld(v.clone()).toArray(); scene.updateMatrixWorld(true); use('fridge', 'kitchen', 'The fridge', f.slabDoor, [f.front.w, f.front.h, 0.14], [0, f.front.y, 0.06], at(V3(0.3, 0.62, 0.45))); use('lychee', 'kitchen', 'Take a lychee', f.group, [0.82, 0.42, 0.34], [0, f.from.y - 0.05, 0.16], at(V3(-0.165, f.from.y + 0.02, 0.25)), { when: () => f.open > 0.6 }); }
  yield; item('exit', 'living', 'Back to the garden', 'out', hitBox(right, FRONT.w + 0.2, FRONT.h + 0.1, 0.4, [FRONT.x, FRONT.h / 2, 0.1]), [X - 0.12, 1.12, FRONT.x + 0.1], ease(frontDoor));
  yield; item('frame', 'living', 'An empty frame', 'dot', hitBox(frame, 1.2, 1.25, 0.3, [0, -0.08, 0.1]), [-0.08, 1.75, BACK + 0.1], null);
  yield; item('downstairs', 'bedroom', 'Go downstairs', 'down', hitBox(atticShell, 2.6, 1.2, 1.2, [(STAIR.hole + STAIR.x1) / 2, UP + 0.45, STAIR.z + 0.1]), [(STAIR.hole + STAIR.x1) / 2, UP + 0.5, STAIR.front + 0.06], (k) => { runnerMat.emissiveIntensity = 0.05 + k * 0.42; });

  for (const g of [shell, below, above, atticShell, den, cook, fourth]) yield* merging(g);
  forgetBoxes();

  /* ── Light ──────────────────────────────────────────────────────────────── */
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1), sun = new THREE.DirectionalLight(0xffffff, 1), warm = [0, 1, 2].map(() => new THREE.PointLight(0xffcfa0, 0, 9, 1.35));
  scene.add(hemi, sun, sun.target, ...warm);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(Q.shadow); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4.5, bottom: -4.5, near: 1, far: 16 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 5; sun.shadow.autoUpdate = false;
  const C = (n, d) => [new THREE.Color(n), new THREE.Color(d)], WARM = { hemi: C(0xe6c8c4, 0xfff6e8), under: C(0x7d5a5c, 0xe3b48e), sun: C(0xffd6b4, 0xfff0d8) };
  /* Each room by night and by day: [night, day]. `from` and `aim` place the soft main light; `lamps` are [x, y, z, night, day, colour]. */
  const MOOD = {
    living: { ...WARM, hemiK: [0.68, 1.6], sunK: [0.6, 1.5], from: [2.6, 6.5, 4.6], aim: [0, 0, -1], lamps: [[0.95, 1.7, 0.3, 3.9, 0.9], [-0.1, 1.3, -1.25, 1.404, 0.324], [2.6, 1.6, 1.2, 1.755, 0.405]] },
    bedroom: { ...WARM, hemiK: [0.5848, 1.376], sunK: [0.516, 1.29], from: [-2.4, UP + 6.2, 5.0], aim: [0, UP, -1], lamps: [[0, UP + 1.95, 0.6, 3.9, 0.9], [0.1, UP + 1.95, -1.9, 1.755, 0.405], [2.7, UP + 1.3, -1.4, 1.248, 0.288]] },
    kitchen: { ...WARM, hemi: C(0xecc9ca, 0xfff4ec), hemiK: [0.7, 1.52], sunK: [0.55, 1.4], from: cookAt(2.4, 6.4, 4.6), aim: cookAt(0, 0, -1), lamps: [[...cookAt(0, 1.75, 0.2), 3.3, 0.8], [...cookAt(-1.1, 1.4, -1.9), 1.0, 0.25], [...cookAt(1.8, 1.9, -1.5), 1.3, 0.3]] },
    gaming: {
      hemi: C(0x929ef6, 0xf6eeff), under: C(0x6d63b4, 0xf0cdec), sun: C(0xa9b0ff, 0xfff0dc), hemiK: [0.72, 1.28], sunK: [0.36, 1.7], from: denAt(2.4, 6.4, 4.4), aim: denAt(0, 0, -0.8),
      lamps: [[...denAt(-1.3, 1.8, -0.9), 1.8, 0.35, 0xffa4d4], [...denAt(0.44, 1.2, -1.72), 1.6, 0.25, 0x8f92ff], [...denAt(-2.0, 1.72, -0.3), 1.0, 0.2, 0xffc98c]],
    },
  };
  const LAMPLIGHT = 0xffcfa0, one = new THREE.Color(), two = new THREE.Color(), HANDOVER = [[0.4, 0.72], [0.28, 0.56], [0.06, 0.36]];      // on the way through the green door the lamps change rooms one at a time, the hidden ones first
  const chilled = kitchen.fridge.group.localToWorld(V3(0.05, 1.5, 0.42));
  let here = 'living', there = 'living', ahead = 0, lamp = -1, day = 0, chill = 0;
  function setLight(k, d) {
    day = d; lamp = k; const g = 1 - 0.45 * d, A = MOOD[here], Z = MOOD[there], m = smooth(0.12, 0.88, ahead), pair = ([n, dd]) => lerp(n, dd, d), both = (key) => lerp(pair(A[key]), pair(Z[key]), m);
    for (const [key, out] of [['hemi', hemi.color], ['under', hemi.groundColor], ['sun', sun.color]]) out.copy(one.lerpColors(...A[key], d)).lerp(two.lerpColors(...Z[key], d), m);
    hemi.intensity = both('hemiK'); sun.intensity = both('sunK');
    warm.forEach((w, i) => {
      const t = clamp((ahead - HANDOVER[i][0]) / (HANDOVER[i][1] - HANDOVER[i][0]), 0, 1), [x, y, z, n, dd, color = LAMPLIGHT] = (t < 0.5 ? A : Z).lamps[i];
      w.position.set(x, y, z); w.color.set(color); w.intensity = lerp(n, dd, d) * Math.abs(1 - 2 * smooth(0, 1, t));
      if (i === 2 && chill) { w.position.lerp(chilled, chill); w.color.lerp(two.set(0xfff0d8), chill); w.intensity = lerp(w.intensity, lerp(0.75, 0.5, d), chill); }          // the light in the fridge, when it is open
    });
    shade.emissiveIntensity = lerp(1.6, 0.95, d); bulb.color.set(0xffc878).multiplyScalar(lerp(1.7, 1.25, d)); halo.opacity = 0.55 * g; twinkle.opacity = lerp(0.85, 0.12, d); for (const [mat, s, byDay] of glows) mat.opacity = 0.24 * s * g * lerp(1, byDay, d);
    beam.opacity = 0.2 * d; sheer.emissiveIntensity = lerp(0.05, 0.3, d); outside.uniforms.stars.value = clamp(k * 1.2 - 0.2, 0, 1); gaming.light(k, d); kitchen.light(k, d);
    outside.uniforms.hills.value.copy(sky.ridges[2].color); outside.uniforms.lawn.value.set(0x9fce84).lerp(sky.valley.color, lerp(0.72, 0.25, d)).multiplyScalar(lerp(0.5, 1, d));
  }
  /* Only what can be seen is drawn: the two rooms either side of a door together only while it is open. */
  function sight() {
    if (!here) return;
    const at = (room) => here === room || there === room, ajar = (d) => d.open > 0 || d.peek > 0, lounge = at('living'), games = at('gaming'), cooks = at('kitchen'), through = (games && ajar(greenDoor)) || (cooks && ajar(roseDoor));
    above.visible = here === 'bedroom'; below.visible = lounge || through; shell.visible = atticShell.visible = below.visible || above.visible;
    den.visible = games || (lounge && ajar(greenDoor)); cook.visible = cooks || (lounge && ajar(roseDoor)); fourth.visible = (games || cooks) && below.visible; frontDoor.group.visible = below.visible; greenDoor.swing.visible = lounge || games; roseDoor.swing.visible = lounge || cooks;
  }
  const placeSun = (t) => { const [A, Z] = [MOOD[here], MOOD[there]]; sun.position.set(...A.from.map((v, i) => lerp(v, Z.from[i], t))); sun.target.position.set(...A.aim.map((v, i) => lerp(v, Z.aim[i], t))); sun.target.updateMatrixWorld(); };
  /* Open or shut the fridge: 0 to 1. */
  function fridge(k) { if (k === kitchen.fridge.open) return; kitchen.fridge.set(k); chill = clamp(k * 2.4, 0, 1); setLight(lamp, day); sun.shadow.needsUpdate = true; }
  /* Get a room ready to be looked at. */
  function enter(room) {
    here = there = room; ahead = 0; for (const d of [frontDoor, greenDoor, roseDoor]) { d.open = d.peek = 0; d.turn(); } fridge(0);
    placeSun(0); sun.shadow.intensity = 1; sun.shadow.needsUpdate = true;
    setLight(lamp, day);
  }
  /* Between two rooms that share a door, 0 to 1: the light turns from one into the other while nothing is hidden.
     The single shadow map is redrawn for the new room half-way, while shadows are faded out. */
  function pass(to, k) {
    there = to; const was = ahead; ahead = Math.min(1, k * 1.3);           // the light is ahead of the feet
    const t = smooth(0.36, 0.62, ahead); placeSun(t); sun.shadow.intensity = 1 - smooth(0.16, 0.36, ahead) + smooth(0.64, 0.86, ahead);
    if (was < 0.63 && ahead >= 0.63) sun.shadow.needsUpdate = true;
    sight(); setLight(lamp, day);
  }

  /* ── Where to look from ─────────────────────────────────────────────────── */
  /* `home` is a room's own view; `from` is where someone stands as they come in, `to` as they leave. */
  const rooms = {
    living: {
      name: CONFIG.house.living, home: { pos: [0.1, 1.74, 4.55], target: [0.02, 1.09, -1.6] }, tall: { pos: [0.08, 2.2, 4.85], target: [0.1, 1.0, -1.6] },
      from: { garden: { pos: [2.5, 1.5, -0.85], target: [-1.4, 1.15, -1.0] }, bedroom: { pos: [-2.95, 1.75, -0.7], target: [0.4, 1.05, -1.0] } },
      to: { garden: { pos: [1.75, 1.45, -1.0], target: [3.6, 1.25, -1.3] }, bedroom: { pos: [-3.05, 1.75, -1.0], target: [-1.75, 2.35, -2.25] } },
    },
    bedroom: {
      name: CONFIG.house.bedroom, home: { pos: [0.02, UP + 1.68, 3.85], target: [0.02, UP + 1.3, -1.6] }, tall: { pos: [0.3, UP + 2.25, 4.95], target: [0.34, UP + 1.16, -1.6] },
      from: { living: { pos: [-0.1, UP + 1.35, -1.2], target: [2.4, UP + 1.05, -0.9] } },
      to: { living: { pos: [0.15, UP + 1.45, -0.7], target: [-1.9, UP - 0.7, -2.2] } },
    },
    gaming: { name: CONFIG.house.gaming, home: { pos: denAt(0.98, 1.92, 3.72), target: denAt(-0.02, 1.08, -1.6) }, tall: { pos: denAt(0.24, 2.2, 4.85), target: denAt(0.0, 0.96, -1.6) }, from: {}, to: {} },
    kitchen: { name: CONFIG.house.kitchen, home: { pos: cookAt(-0.1, 1.9, 4.5), target: cookAt(0.06, 1.0, -1.6) }, tall: { pos: cookAt(-0.1, 2.2, 5.15), target: cookAt(-1.55, 0.98, -1.6) }, fridge: { pos: cookAt(-1.72, 1.46, 0.62), target: cookAt(-1.9, 1.0, -2.1) }, fridgeTall: { pos: cookAt(-1.95, 1.62, 1.35), target: cookAt(-1.72, 0.92, -2.1) }, from: {}, to: {} },
  };
  /* The way through the green door and the rose one, on foot, in either direction: where to be and what to look at. */
  const through = {
    'living>gaming': [{ pos: [2.3, 1.55, -0.75], target: [2.75, 1.3, -4.5] }, { pos: [2.72, 1.5, -2.75], target: [2.35, 1.25, -6.5] }, { pos: denAt(-1.35, 1.62, -0.3), target: denAt(1.7, 1.1, -2.6) }],
    'gaming>living': [{ pos: denAt(-1.2, 1.62, -0.55), target: denAt(-3.6, 1.35, -2.5) }, { pos: [2.72, 1.5, -2.8], target: [1.4, 1.25, 0.4] }, { pos: [2.0, 1.55, -0.55], target: [-1.2, 1.2, 0.5] }],
    'living>kitchen': [{ pos: [-2.0, 1.56, 0.1], target: [-5.0, 1.25, -0.6] }, { pos: [-3.7, 1.52, -0.36], target: [-7.2, 1.15, -0.9] }, { pos: cookAt(1.2, 1.64, 0.6), target: cookAt(-1.6, 1.1, -2.2) }],
    'kitchen>living': [{ pos: cookAt(0.9, 1.64, 0.1), target: cookAt(3.4, 1.3, -1.2) }, { pos: [-3.75, 1.52, -0.36], target: [0.2, 1.2, -0.7] }, { pos: [-2.2, 1.58, 0.6], target: [0.9, 1.15, -1.0] }],
  };
  /* The lens for a window of this shape, and how far the view may turn before it would see past the side walls. */
  function lens(aspect) {
    const fov = aspect < 1 ? clamp(2 * atan(tan(0.36) / aspect) * 180 / PI, 52, 66) : aspect > 1.9 ? 45 : 51, half = atan(tan(fov * PI / 360) * aspect);
    return { fov, yaw: Math.max(0.1, Math.min(1.42 - half, aspect < 1 ? 0.95 : 0.5)), pitch: aspect < 1 ? 0.16 : 0.13 };
  }

  return {
    scene, rooms, through, items, lens, enter, pass, frame,
    /* The gaming chair: 0 as it stands, 1 turned to the desk. */
    swivel: gaming.swivel,
    /* The monitor on the desk that Star Hop is played on: { at, live, w, h }. */
    computer: gaming.computer,
    /* The fridge: { from, inside, treat, … } of js/kitchen.js, and how far it is open. */
    larder: kitchen.fridge, fridge,
    /* The blanket on each side of the bed: 'made', 'open' or 'over' whoever sleeps there. */
    tuck(how, dt, t) { how.forEach((h, i) => bed.tuck(i, h, dt, h === 'over' ? 0.05 * sin(t * 1.42 + i * 1.9) : 0)); },
    /* Someone moved: their shadow is drawn again. */
    shade() { sun.shadow.needsUpdate = true; },
    setDoor(which, k) { const d = { front: frontDoor, green: greenDoor, rose: roseDoor }[which]; d.open = k; d.turn(); },
    update(t, calm, k, d) { if (Math.abs(k - lamp) > 0.002 || Math.abs(d - day) > 0.002) setLight(k, d); gaming.drift(calm ? 0 : t); if (!calm) { halo.opacity = 0.55 * (1 - 0.45 * day) * (0.9 + 0.1 * sin(t * 1.7)); twinkle.opacity = lerp(0.85, 0.12, day) * (0.86 + 0.14 * sin(t * 1.3)); } },
    dispose() { scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const o of own) o.dispose(); sun.shadow.dispose(); scene.clear(); },
  };
}
const CREAM_TABLE = F.CREAM, HONEYED = 0xe0a868;
