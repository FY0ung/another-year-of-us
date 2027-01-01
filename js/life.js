// The two of them, living in the garden and in the house: what each one feels like doing, what they do together, and what you ask of them.
//   life-places.js  what is where          life-paths.js  finding the way and walking it
//   life-motion.js  how a body moves       life-faces.js  what a face shows
// Doors between places are in js/doorways.js, which leads them through with hold(), lead() and move().
// Each figure does one thing at a time. A thing to do is a generator: it yields a number of seconds to wait, or a function
// (t, dt) that is asked every frame until it answers true. Dropping it half way is always safe, because letGo() tidies up.
import * as THREE from 'three';
import { PAIR, NATURE, TOGETHER } from './character-looks.js';
import { satin, turned, CLAY } from './kit.js';
import { mulberry32 } from './util.js';
import { createMap, createWalker, wrap } from './life-paths.js';
import { createMotion } from './life-motion.js';
import { createFace } from './life-faces.js';

const { sin, cos, PI, abs, min, max, hypot, atan2, exp } = Math;
const rad = (d) => d * PI / 180, clamp = (v, a, b) => min(b, max(a, v)), smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const PATIENCE = 24;                                          // seconds before someone who was chosen, and then left waiting, goes back to their own day

class Doing {
  constructor(name, gen) { this.name = name; this.gen = gen; this.wait = 0; this.done = false; }
  step(t, dt) {
    for (let guard = 0; !this.done && guard < 20; guard++) {
      if (typeof this.wait === 'function') { if (!this.wait(t, dt)) return; } else if ((this.wait -= dt) > 0) return;
      const r = this.gen.next(); if (r.done) this.done = true; else this.wait = r.value ?? 0;
    }
  }
}
const all = (...gens) => { const list = gens.map((g) => new Doing('', g)); return (t, dt) => { list.forEach((d) => d.step(t, dt)); return list.every((d) => d.done); }; };

/* `place` comes from life-places.js. `env` says what the world around is like: viewer (the camera's position), night() 0…1, moon() a point or null, seen(x, z) whether that spot of ground is in view, free() whether there is room to walk about. */
export function createLife({ couple, place, env, seed = (Math.random() * 1e9) | 0 }) {
  const rng = mulberry32(seed), between = (a, b) => a + rng() * (b - a), chance = (p) => rng() < p, pick = (list) => list[(rng() * list.length) | 0];
  const garden = place, maps = new Map(), mapOf = (p) => { if (!maps.has(p)) maps.set(p, createMap(p)); return maps.get(p); }, spots = (kind) => place.spots.filter((s) => s.kind === kind);
  let map = mapOf(place), held = false;                       // `held`: they are being led through a door, and have no ideas of their own
  let time = 0, calm = false, chosen = null, asked = 0, shared = null, due = TOGETHER.first, bag = [], warm = false, home = { at: PAIR.at, fresh: true }, beat = -1, beatAt = null;

  /* ── One of them ────────────────────────────────────────────────────────── */
  function person(id, fig, k) {
    const nature = NATURE[id], motion = createMotion(fig, nature, rng), body = motion.body, face = createFace(fig, nature, rng), eyes = new THREE.Vector3();
    const P = { id, k, fig, nature, motion, body, face, eyes, act: null, rest: 2 + k * 1.5, recent: [], doing: 'idle', other: null, queued: null, claim: null, free: 0, here: true };           // `claim`: the seat they are on their way to. `free`: the hand without a bag. `here`: in the same place as the viewer
    const walker = P.walker = createWalker(body, map, nature, () => (P.other.here && !(P.other.motion.seated && place.indoors) ? P.other.body : null)); motion.floor = (x, z) => place.floor(x, z);
    P.go = (x, z, how = {}) => { if (!motion.standing) { rise(P); P.queued = [x, z, how]; return true; } P.queued = null; return walker.go(x, z, { ...how, hurry: how.hurry && !calm }); };
    P.turnTo = (yaw) => { if (motion.standing && !motion.seat) walker.turn(yaw); };
    P.letGo = () => { P.act = null; P.claim = null; P.queued = null; P.doing = 'idle'; motion.reset(); face.laugh(false); if (walker.busy) walker.stop(); };
    Object.defineProperties(P, {
      moving: { get: () => walker.busy || !!P.queued },
      state: { get: () => (walker.way || P.queued || (walker.hand && body.speed > 0.05) ? 'walking' : motion.lying ? 'sleeping' : !motion.standing ? 'sitting' : P.doing) },
    });
    return P;
  }
  const me = person('me', couple.me, 0), love = person('love', couple.love, 1), both = [me, love]; me.other = love; love.other = me;
  const present = () => both.filter((p) => p.here), apart = () => (!me.here || !love.here ? Infinity : hypot(me.body.x - love.body.x, me.body.z - love.body.z)), towards = (p, x, z) => atan2(x - p.body.x, z - p.body.z);
  const faceViewer = (p) => towards(p, env.viewer.x, env.viewer.z);
  /* Turned towards the other one, but open to the viewer, like two actors on a stage: `share` of the way, and never with their back to you. The head does the rest. */
  const towardsOther = (p, share) => { const o = p.other.body, v = faceViewer(p); return v + clamp(wrap(towards(p, o.x, o.z) - v) * share, -1.15, 1.15); };
  const mix = (a, b, k) => a + wrap(b - a) * k;

  /* ── Pieces that things to do are made of ───────────────────────────────── */
  function* walk(p, x, z, how) { if (!p.go(x, z, how)) return false; yield () => !p.moving; return hypot(p.body.x - x, p.body.z - z) < 0.3; }
  function* turn(p, yaw, slack = 0.2) { if (abs(wrap(yaw - p.body.yaw)) < slack || !p.motion.standing) return; p.turnTo(yaw); let left = 2.5; yield (t, dt) => !p.moving || (left -= dt) < 0; }
  const facing = (at, look) => atan2(look.x - at.x, look.z - at.z);                                                 // how to stand at a place to look at something from it: known beforehand, so they can walk up to it that way round
  function* settle(p) { yield* turn(p, faceViewer(p) + between(-0.6, 0.6), 0.7); }
  const inView = (list) => { const seen = list.filter((s) => env.seen(s.x, s.z)); return seen.length ? seen : list; };         // rather where they can be seen, if there is a choice
  const watch = (p, point) => { p.motion.look = point; };
  const sky = (p) => { if (place.indoors) { const a = p.body.yaw + between(-1, 1); return new THREE.Vector3(p.body.x + sin(a) * 3, place.level + between(0.6, 1.9), p.body.z + cos(a) * 3); } const m = env.moon(); if (m && chance(0.7)) return m; const a = faceViewer(p) + between(0.7, 1.5) * (chance(0.5) ? 1 : -1); return new THREE.Vector3(p.body.x + sin(a) * 30, 17, p.body.z + cos(a) * 30); };
  const wave = (p, on) => { p.motion.arms[p.free] = on ? { dir: [0.86, 0.30, 0.42], stretch: 1.2, wave: p.nature.energy > 1 ? 2.2 : 1.6 } : null; };
  const shyHands = (p) => { p.motion.arms[0] = { dir: [-0.42, -0.62, 0.66] }; if (!p.fig.arms[1].bag) p.motion.arms[1] = { dir: [-0.42, -0.62, 0.66] }; };
  const drop = (p) => { p.motion.arms[0] = p.motion.arms[1] = null; };
  const heartOver = (...who) => { if (!calm) { beat = 0; beatAt = who; } };                                       // a small heart over these heads
  /* Where to stand beside something: somewhere clear, not far, and if possible turned towards the viewer. */
  function beside(p, s, reach) {
    let best = null, least = Infinity;
    for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, x = s.x + sin(a) * reach, z = s.z + cos(a) * reach; if (map.room(x, z, p.other.here ? { ...p.other.body, r: 1 } : null) <= 0) continue; const score = (env.seen(x, z) ? 0 : 1.5) + hypot(x - p.body.x, z - p.body.z) * 0.35 + (1 - cos(wrap(a + PI - atan2(env.viewer.x - x, env.viewer.z - z)))) * 1.1; if (score < least) { least = score; best = { x, z }; } }
    return best;
  }

  /* ── Things to do alone ─────────────────────────────────────────────────── */
  const ALONE = {
    *around(p) {                                              // something nearby catches the eye
      p.doing = 'looking'; const list = place.spots.filter((s) => s.kind !== 'stroll' && s.kind !== 'together' && hypot(s.x - p.body.x, s.z - p.body.z) > (s.kind === 'admire' ? 0 : 1.2) && abs(wrap(towards(p, (s.look || s).x, (s.look || s).z) - p.body.yaw)) < 1.3);
      for (let n = chance(0.5) ? 2 : 1; n--;) { const s = list.length ? pick(list) : null; watch(p, s ? s.look || new THREE.Vector3(s.x, place.level + 0.5, s.z) : sky(p)); if (chance(0.45)) { p.doing = 'curious'; p.face.feel('curious', 2.4, 0.8); } yield between(1.8, 3.6); }
    },
    *partner(p) {                                             // a look across at the other one
      if (!p.other.here) return; p.doing = 'looking'; const o = p.other; if (abs(wrap(towards(p, o.body.x, o.body.z) - p.body.yaw)) > 1.0 && env.free()) yield* turn(p, towardsOther(p, 0.65));
      watch(p, o.eyes); yield between(0.7, 1.2); p.doing = 'happy'; p.face.feel(chance(0.5 * p.nature.smile) ? 'happy' : 'content', 3); yield between(1.6, 2.8);
      if (!o.act && !o.moving && chance(0.5)) { o.motion.look = p.eyes; yield 0.7; o.face.feel('content', 2.4); yield 1.2; if (chance(p.nature.shy * 0.5)) { p.doing = 'shy'; p.face.feel('shy', 2.2); watch(p, null); shyHands(p); yield 2.0; } if (!o.act) o.motion.look = null; }
    },
    *stroll(p) {
      const near = spots('stroll').filter((s) => { const d = hypot(s.x - p.body.x, s.z - p.body.z); return d > 1.4 && d < 6 && hypot(s.x - p.other.body.x, s.z - p.other.body.z) > 1.3; }); if (!near.length) return;
      const s = pick(inView(near)); if (yield* walk(p, s.x + between(-0.3, 0.3), s.z + between(-0.3, 0.3))) { yield* settle(p); yield between(0.8, 2); }
    },
    *flowers(p, s = null) {
      if (!s) { const near = inView(spots('flowers')).map((f) => [f, hypot(f.x - p.body.x, f.z - p.body.z)]).filter(([, d]) => d < 6.5).sort((a, b) => a[1] - b[1]).slice(0, 4); if (!near.length) return; s = pick(near)[0]; const at = beside(p, s, s.reach); if (!at) return; if (!(yield* walk(p, at.x, at.z, { face: facing(at, s) }))) return; }
      yield* turn(p, towards(p, s.x, s.z), 0.15); p.doing = 'curious'; watch(p, new THREE.Vector3(s.x, 0.2, s.z)); p.motion.lean = 0.20; p.face.feel('curious', 1.6);
      yield 1.5; p.doing = 'happy'; p.face.feel('happy', 3.4); if (p.nature.energy < 1) shyHands(p); yield between(2.4, 3.8);
      p.motion.lean = 0; drop(p); p.motion.tilt = 0; if (chance(0.5 * p.nature.energy)) { watch(p, p.other.eyes); yield 1.3; } watch(p, null); yield* settle(p);
    },
    *sky(p) {
      p.doing = 'looking'; const at = sky(p); if (env.free()) yield* turn(p, mix(towards(p, at.x, at.z), faceViewer(p), at === env.moon() ? 0 : 0.25), 0.5);
      watch(p, at); yield 0.8; p.face.feel(env.night() > 0.5 ? 'content' : 'curious', 4.5); yield between(3, 5.5); watch(p, null); if (env.free()) yield* settle(p);
    },
    *telescope(p, here = false) {
      const s = spots('telescope')[0]; if (!here && !(yield* walk(p, s.x, s.z, { face: facing(s, s.look) }))) return;
      p.doing = 'curious'; yield* turn(p, towards(p, s.look.x, s.look.z), 0.1); p.motion.lean = 0.10; watch(p, s.look); p.face.feel('curious', 3); yield 2.8;
      p.face.feel(env.night() > 0.5 ? 'surprised' : 'content', 1.3); p.motion.lean = 0; yield 1.4; p.doing = 'happy'; p.face.feel('happy', 2.6); if (p.nature.energy > 1) p.motion.hop(); yield 2.2; watch(p, null); yield* settle(p);
    },
    *door(p, here = false) {
      const s = spots('door')[0]; if (!here && !(yield* walk(p, s.x, s.z, { face: facing(s, s.look) }))) return;
      p.doing = 'looking'; yield* turn(p, towards(p, s.look.x, s.look.z), 0.15); watch(p, s.look); p.face.feel('content', 4); yield between(2, 3.4); watch(p, null); yield* settle(p);
    },
    *admire(p, s = null) {                                    // something in a room: a picture, the books, the screens
      if (!s) { const list = spots('admire').filter((q) => hypot(q.x - p.other.body.x, q.z - p.other.body.z) > 1.1 || !p.other.here); if (!list.length) return; s = pick(list); if (!(yield* walk(p, s.x, s.z, { face: facing(s, s.look) }))) return; }
      p.doing = 'looking'; yield* turn(p, towards(p, s.look.x, s.look.z), 0.15); watch(p, s.look); p.face.feel(chance(0.5) ? 'curious' : 'content', 2.4); yield between(1.6, 2.6);
      p.doing = 'happy'; p.face.feel(chance(0.4 * p.nature.smile) ? 'happy' : 'content', 3); yield between(1.4, 2.6); watch(p, null); yield* settle(p);
    },
    *hop(p) { p.doing = 'happy'; p.face.feel('delighted', 1.8); p.motion.hop(2); yield 1.9; },
    *sleepy(p) {
      p.doing = 'idle'; p.face.feel('sleepy', 2.6); yield 2.4; p.face.feel('yawn', 1.5); p.motion.arms[0] = { dir: [0.30, -0.02, 0.95], stretch: 1.05 }; yield 1.4; drop(p); p.face.feel('sleepy', 1.8); yield 1.7; p.face.feel('surprised', 0.5, 0.5); yield 0.7;
    },
    *rest(p) {                                                // on the bench for a while, then up again
      if (p.motion.seat?.lie) { yield between(50, 90); rise(p); yield () => p.motion.standing; yield* settle(p); return; }
      p.doing = 'sitting'; const until = p.motion.seat?.step === undefined ? between(5, 10) : between(18, 32); let left = until; while (left > 0) { const n = between(1.8, 3.2); left -= n; watch(p, pick([null, p.other.eyes, sky(p)])); if (chance(0.3)) p.face.feel('content', 2); yield n; }
      watch(p, null); rise(p); yield () => p.motion.standing; const s = pick(inView(spots('stroll').filter((q) => hypot(q.x - p.body.x, q.z - p.body.z) < 5))); yield* walk(p, s.x, s.z); yield* settle(p);
    },
    /* A look into the fridge: what was hoped for is in there. */
    *peek(p, at) { p.doing = 'curious'; yield* turn(p, towards(p, at.x, at.z), 0.1); watch(p, at); p.face.feel('surprised', 0.8, 0.8); p.motion.arms[p.free] = { dir: [0.10, 0.05, 0.99], stretch: 1 }; yield 0.9; drop(p); p.face.feel('happy', 4); yield 3; },
    /* A lychee: both hands out for it, a little hop, and then it is gone. `held(k)` is told how it is going: 0 to 1 on its way, 1 to 2 in the hand, 2 to 3 being eaten, and then 3. */
    *snack(p, held) {
      const hands = (dir) => { for (const i of p.fig.arms[1].bag ? [0] : [0, 1]) p.motion.arms[i] = { dir, stretch: 1 }; }, stage = (from, seconds) => { let k = 0; return (t, dt) => { k = min(1, k + dt / seconds); held(from + k); return k === 1; }; };
      p.doing = 'curious'; p.face.feel('surprised', 0.7, 0.7); hands([-0.20, 0.10, 0.97]); yield stage(0, calm ? 0.5 : 0.85);
      p.doing = 'happy'; p.face.feel('delighted', 2.2); if (!calm) p.motion.hop(2); heartOver(p); p.turnTo(faceViewer(p)); yield stage(1, 1.7);
      hands([-0.34, 0.34, 0.88]); p.face.feel('happy', 3); yield stage(2, 0.9); p.face.laugh(true); held(3); yield 0.9; p.face.laugh(false); drop(p); p.face.feel('content', 3); yield 0.8;
    },
    *wonder(p) { p.doing = 'curious'; watch(p, p.other.eyes); p.face.feel('surprised', 0.6, 0.7); yield 0.7; p.face.feel('curious', 2); yield 2.2; },       // the other one was called away
  };
  /* The seats of one piece of furniture that are free, the nearest to (x, z) first. Nobody sits where someone else is, or is about to be. */
  const seatsOf = (of) => spots('seat').filter((s) => s.of === of), free = (p, s) => p.other.motion.seat !== s && p.other.claim !== s, freeSeats = (p, of, x, z) => seatsOf(of).filter((s) => free(p, s)).sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
  /* Up from a seat. Whoever is standing just where they will put their feet makes room. */
  function rise(p) { const s = p.motion.seat; p.motion.seat = null; const o = p.other; if (s?.front && o.here && o.motion.standing && hypot(o.body.x - s.front[0], o.body.z - s.front[1]) < map.apart) aside(p, s.front[0], s.front[1], true); }
  function* sitDown(p, hurry = false, seat = spots('bench')[0].seats[p.k]) {
    if (!(yield* walk(p, seat.front[0], seat.front[1], { hurry: hurry || hypot(seat.x - p.body.x, seat.z - p.body.z) > 4.5, close: true, face: seat.yaw }))) return false;
    yield* turn(p, seat.yaw, 0.04); p.motion.seat = seat; if (seat.lie) p.face.feel('sleepy', 4); yield () => p.motion.seated; p.doing = seat.lie ? 'sleeping' : 'sitting'; return true;
  }

  /* ── Things to do together ──────────────────────────────────────────────── */
  const starter = () => (chance(love.nature.starts) ? love : me);
  function* smileAt(a, b) {                                   // one looks first, the other a moment later, then both smile
    watch(a, b.eyes); yield 0.7; watch(b, a.eyes); a.face.feel('content', 2); yield 0.9;
    for (const p of [a, b]) { p.doing = 'happy'; p.face.laugh(true); p.face.feel('delighted', 2.4); } yield 0.35; heartOver(a, b); yield 1.9;
    for (const p of [a, b]) { p.face.laugh(false); p.face.feel('content', 2.4); }
    if (chance(0.6)) { me.doing = 'shy'; me.face.feel('shy', 2.2); shyHands(me); } yield 1.8;
  }
  const TWO = {
    gaze: { fits: () => apart() < 2.4, *run(a, b) { if (env.free()) yield all(turn(a, towardsOther(a, 0.42), 0.25), turn(b, towardsOther(b, 0.42), 0.25)); yield* smileAt(a, b); } },
    wave: { fits: () => apart() > 2.4 && env.free(), *run(a, b) {
      yield* turn(a, towardsOther(a, 0.45), 0.3); watch(a, b.eyes); a.doing = 'happy'; a.face.feel('happy', 4); wave(a, true); yield 1.0;
      watch(b, a.eyes); b.face.feel('surprised', 0.6, 0.6); yield 0.5; yield* turn(b, towardsOther(b, 0.45), 0.3); b.doing = 'happy'; b.face.feel(b.nature.shy > 0.8 ? 'content' : 'happy', 3.5); wave(b, true); yield 1.6; wave(a, false); yield 0.7; wave(b, false);
      if (b.nature.shy > 0.8) { b.doing = 'shy'; b.face.feel('shy', 1.8); } yield 1.2;
    } },
    together: { fits: () => apart() > 1.7 && env.free(), *run(a, b) {
      watch(a, b.eyes); a.face.feel('happy', 5); yield 0.5; const at = closeTo(a, b); if (!at) return;
      watch(a, null); yield all(walk(a, at.x, at.z, { close: true }), (function* () { yield 0.9; watch(b, a.eyes); b.face.feel('curious', 1.4); yield 1.2; b.face.feel('content', 4); }()));
      yield all(turn(a, towardsOther(a, 0.55), 0.2), turn(b, towardsOther(b, 0.55), 0.2)); yield* smileAt(a, b);
    } },
    hands: { fits: () => env.free() && spots('together').length > 0, *run(a, b) {
      const s = inView(spots('together')).map((q) => [q, hypot(q.x - (me.body.x + love.body.x) / 2, q.z - (me.body.z + love.body.z) / 2)]).sort((x, y) => x[1] - y[1]).slice(0, 2).map(([q]) => q), at = { ...pick(s) }, G = 0.98 / 2;
      const view = atan2(env.viewer.x - at.x, env.viewer.z - at.z); if ([-G, G].every((k) => map.room(at.x + cos(view) * k, at.z - sin(view) * k) > 0)) at.yaw = view;          // facing whoever is watching, if there is room to
      const spot = (p) => { const k = p === me ? -G : G; return [at.x + cos(at.yaw) * k, at.z - sin(at.yaw) * k]; };
      watch(a, b.eyes); a.face.feel('content', 2); yield 0.6; watch(a, null);
      const come = function* (p) { const [x, z] = spot(p); yield p === a ? 0 : 0.5; yield* walk(p, x, z, { face: at.yaw, close: true, hurry: hypot(x - p.body.x, z - p.body.z) > 4.5 }); }; yield all(come(a), come(b)); if (apart() > 1.25) return;
      yield all(turn(me, at.yaw + 0.10, 0.05), turn(love, at.yaw - 0.10, 0.05));
      for (const p of both) p.doing = 'interacting'; const meet = new THREE.Vector3(); let left = between(7, 10); const total = left; let step = 0;
      const hold = [me, love].map((p, i) => { const h = { hold: new THREE.Vector3() }; p.motion.arms[1 - i] = h; return h; });
      watch(love, me.eyes); love.face.feel('happy', 3.5);
      yield (t, dt) => {
        me.motion.shoulder(1, U); love.motion.shoulder(0, W); const half = U.distanceTo(W) / 2, len = 0.271 * PAIR.size * 1.1; meet.addVectors(U, W).multiplyScalar(0.5); meet.y -= Math.sqrt(max(len * len - half * half, 0.012)); meet.x += sin(at.yaw) * 0.07; meet.z += cos(at.yaw) * 0.07;
        hold.forEach((h, i) => { const k = (i ? 1 : -1) * 0.032; h.hold.set(meet.x + cos(at.yaw) * k, meet.y, meet.z - sin(at.yaw) * k); });
        left -= dt; const gone = total - left;
        if (step === 0 && gone > 1.4) { step = 1; watch(me, love.eyes); me.doing = 'shy'; me.face.feel('shy', 2.2); }
        if (step === 1 && gone > 3.2) { step = 2; me.doing = 'happy'; me.face.feel('happy', 3); love.face.laugh(true); heartOver(me, love); }
        if (step === 2 && gone > 4.9) { step = 3; love.face.laugh(false); const up = new THREE.Vector3(at.x + sin(at.yaw + 0.5) * 30, 15, at.z + cos(at.yaw + 0.5) * 30); watch(me, up); watch(love, up); both.forEach((p) => p.face.feel('content', 4)); }
        return left < 0;
      };
      drop(me); drop(love); watch(me, love.eyes); yield 0.9;
    } },
    bench: { fits: () => env.free() && spots('bench').length > 0, *run(a, b) {
      watch(a, b.eyes); a.face.feel('happy', 2.5); yield 0.7; watch(a, null);
      let seated = true; yield all((function* () { seated = (yield* sitDown(a)) && seated; }()), (function* () { yield 0.8; seated = (yield* sitDown(b)) && seated; }())); if (!seated) return;
      yield 0.8; watch(love, me.eyes); love.face.feel('happy', 3); yield 1.2; watch(me, love.eyes); me.face.feel('content', 4); yield 1.6; for (const p of both) p.face.laugh(true); yield 0.3; heartOver(me, love); yield 1.7; for (const p of both) p.face.laugh(false);
      const up = new THREE.Vector3(8, 9, 30); watch(me, up); watch(love, up); me.motion.tilt = -0.10; love.motion.tilt = 0.12; both.forEach((p) => p.face.feel('content', 6)); yield between(4, 7);
      if (env.night() > 0.5) { love.face.feel('sleepy', 3.5); love.motion.tilt = 0.17; yield 3.2; } me.motion.tilt = love.motion.tilt = 0; watch(me, love.eyes); watch(love, null); yield between(1.5, 3);
      watch(me, null); a.motion.seat = null; yield 0.6; b.motion.seat = null; yield () => both.every((p) => p.motion.standing); const away = pick(inView(spots('stroll').filter((s) => hypot(s.x - a.body.x, s.z - a.body.z) < 5))); yield* walk(a, away.x, away.z);
    } },
  };
  const U = new THREE.Vector3(), W = new THREE.Vector3();
  /* A place right next to someone, on the side one is coming from, with both faces to the viewer if there is room. */
  function closeTo(a, b) {
    const view = faceViewer(b); let best = null, least = Infinity;
    for (let i = 0; i < 20; i++) { const g = i / 20 * PI * 2, x = b.body.x + sin(g) * 1.07, z = b.body.z + cos(g) * 1.07; if (map.room(x, z) <= 0) continue; const score = hypot(x - a.body.x, z - a.body.z) * 0.6 + abs(cos(wrap(g - view))) * 1.5; if (score < least) { least = score; best = { x, z }; } }
    return best;
  }

  /* ── Who does what next ─────────────────────────────────────────────────── */
  const start = (p, name, ...more) => { p.act = new Doing(name, ALONE[name](p, ...more)); p.recent = [name, ...p.recent].slice(0, 2); };
  const walks = new Set(['stroll', 'flowers', 'telescope', 'door', 'admire']), NEEDS = { flowers: 'flowers', telescope: 'telescope', door: 'door', admire: 'admire' };          // what there is to do depends on where they are
  function idea(p) {
    if (p.motion.seat) return start(p, 'rest');
    const free = env.free() && !calm, options = [...Object.entries(p.nature.likes), ['admire', 4]].filter(([n]) => (!NEEDS[n] || spots(NEEDS[n]).length) && !(place.indoors && n === 'sky') && (n !== 'partner' || p.other.here) && !p.recent.includes(n) && (n !== 'sleepy' || env.night() > 0.6) && (free || n !== 'hop') && (!walks.has(n) || (free && !(p.other.act && walks.has(p.other.act.name) && chance(0.6)))));
    let r = rng() * options.reduce((s, [, w]) => s + w, 0); const next = options.find(([, w]) => (r -= w) < 0); if (next) start(p, next[0]);
  }
  function moment() {
    if (!bag.length) { bag = Object.keys(TWO).map((n) => [rng(), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n); if (!warm) { warm = true; bag = ['gaze', ...bag.filter((n) => n !== 'gaze')]; } }
    const i = calm ? (TWO.gaze.fits() ? bag.length : -1) : bag.findIndex((n) => TWO[n].fits()); if (i < 0) { bag.pop(); due = time + 3; return; }
    begin(calm ? 'gaze' : bag.splice(i, 1)[0]);
  }
  function begin(name) { both.forEach((p) => p.letGo()); const a = starter(); shared = new Doing(name, TWO[name].run(a, a.other)); return true; }
  function part(leaver) {                                     // whatever they were doing together is over
    if (!shared) return; shared = null; due = time + between(...TOGETHER.every);
    for (const p of both) { p.letGo(); p.rest = between(1.5, 3); if (leaver && p !== leaver && !p.motion.seat) start(p, 'wonder'); }
  }

  /* ── What you ask of them ───────────────────────────────────────────────── */
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.475, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0, depthWrite: false }));
  const target = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.20, 36).rotateX(-PI / 2), ring.material.clone());
  const tip = new THREE.Mesh(turned([[0, 0], [0.018, 0.012], [0.062, 0.085], [0.068, 0.115], [0.05, 0.142], [0, 0.15]], 22, 22), satin(CLAY.butter, { glow: 0.35, bumpScale: 0 }));
  for (const m of [ring, target, tip]) { m.visible = false; m.renderOrder = 2; couple.pair.add(m); } let ringK = 0, targetK = 0, goal = null;
  const listeners = new Set(), tell = () => listeners.forEach((f) => f(chosen?.id || null));

  function choose(id) {
    const p = both.find((q) => q.id === id && q.here) || null; if (chosen === p || (p && onTheWay(p))) return; const before = chosen; chosen = p; goal = null;
    if (before) { before.letGo(); before.rest = between(1.5, 3); }
    if (p) { if (shared) part(p); p.letGo(); asked = time; p.face.feel(p.nature.energy > 1 ? 'happy' : 'surprised', p.nature.energy > 1 ? 2.2 : 0.7, p.nature.energy > 1 ? 1 : 0.7); if (p.nature.energy > 1 && !calm) p.motion.hop(); watch(p, env.viewer); p.act = new Doing('ready', (function* () { yield 0.35; yield* turn(p, faceViewer(p), 0.9); p.face.feel('content', 3); yield 2.4; watch(p, null); }())); } else due = max(due, time + between(6, 10));
    tell();
  }
  /* Send the chosen one to a point on the ground, or to a spot by its kind. Returns false if they cannot get there. `then` is called once they have arrived, and near() may say that they are close enough; `face` is how they should stand there; `who` is for someone who is not chosen. */
  function send(x, z, spot = null, { then = null, near = null, who = null, face = null } = {}) {
    const p = who || chosen; if (!p) return false; asked = time; if (shared) part();
    const seats = seatsOf(spot); if (seats.length) {
      if (seats.includes(p.motion.seat)) return true; const seat = freeSeats(p, spot, x, z)[0]; if (!seat) { p.letGo(); p.face.feel('curious', 1.4); return false; }
      const [fx, fz] = seat.front, sits = () => { p.act = new Doing('sit', (function* () {
        if (!free(p, seat) || hypot(p.body.x - fx, p.body.z - fz) > 0.4) { goal = null; p.face.feel('curious', 1.4); return; } p.claim = seat;
        if (yield* sitDown(p, true, seat)) { goal = null; asked = time; if (seat.lie) return; p.face.feel('content', 3); if (p.other.motion.seated && seats.includes(p.other.motion.seat)) yield* smileAt(p, p.other); }
      }())); };
      const going = send(fx, fz, null, { who: p, face: seat.yaw, then: sits }); if (p.act) p.claim = seat; return going;
    }
    const at = spot === 'telescope' ? spots(spot)[0] : { x, z }, end = spot === 'bench' ? { off: 0 } : map.nearest(at.x, at.z, p.other.here && !then ? { x: p.other.body.x, z: p.other.body.z, r: map.apart - 0.02 } : null);
    if (!end || end.off > 1.3) { p.letGo(); p.face.feel('curious', 1.4); return false; }
    p.letGo();
    if (spot === 'bench') { const s = spots('bench')[0].seats[p.k]; if (p.motion.seat === s) return true; goal = { x: s.front[0], z: s.front[1] }; p.act = new Doing('sit', (function* () { if (yield* sitDown(p, true)) { goal = null; p.face.feel('content', 3); if (p.other.motion.seated) yield* smileAt(p, p.other); } }())); return true; }
    const from = hypot(end.x - p.body.x, end.z - p.body.z); if (from < 0.12) { then?.(); return true; }
    const meets = p.other.here && hypot(end.x - p.other.body.x, end.z - p.other.body.z) < 1.7, there = face === null && !then && !meets && sight(end.x, end.z);                    // the way arrive() will want them to stand, as part of the walk
    if (there) face = facing(end, there.look || there); else if (face === null && !then && !meets) { const v = facing(end, env.viewer); if (abs(wrap(v - towards(p, end.x, end.z))) > 1.0) face = v; }
    p.errand = [x, z, spot, { then, near, who: p, face }]; goal = { x: end.x, z: end.z }; p.act = new Doing('sent', (function* () { let retried = false; for (let n = 0; n < 6 && !(yield* walk(p, end.x, end.z, { hurry: from > 1.5, face })) && !(near && near()); n++) { if (aside(p, end.x, end.z, true)) retried = false; else if (trade(p, end.x - p.body.x, end.z - p.body.z)) return; else if (!p.other.here || (!p.other.moving && !p.other.act)) { if (retried && !then) break; retried = true; yield 1.3; } yield 0.25; yield () => !p.other.moving; }          // the other one is in the way: they get out of it, or have by now, so it is always tried once more
      goal = null; asked = time; if (then) return then(); yield 0.15; yield* arrive(p); }())); return true;
  }
  /* Walk the chosen one by hand, in a direction on the ground; (0, 0) is letting go. Called every frame. It takes over at once from wherever they were sent. */
  let met = true, shifted = -9, traded = -9, stuck = 0, givingWay = null, gaveWay = 0;
  /* Someone who is only standing about makes room for the one who is being walked, when there is no other way past them. */
  function aside(p, x, z, must = false) {
    const o = p.other; if (!o.here || (held && !must) || onTheWay(o) || (o.moving && o.body.speed > 0.12) || !o.motion.standing || (!must && time - shifted < 1)) return false; if (!must) shifted = time;
    const dx = x - p.body.x, dz = z - p.body.z, l = hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, road = must && map.route(p.body, { x, z }); let best = null, least = Infinity;                    // `road`: the way the other one will really take, round whatever is there
    const onRoad = (qx, qz) => { let a = p.body; for (const b of road) { const ex = b.x - a.x, ez = b.z - a.z, k = clamp(((qx - a.x) * ex + (qz - a.z) * ez) / (ex * ex + ez * ez || 1e-6), 0, 1); if (hypot(a.x + ex * k - qx, a.z + ez * k - qz) < map.apart + 0.04) return true; a = b; } return false; };
    for (const r of must ? [0.7, 1.2, 1.8, 2.6, 3.6, 4.6] : [0.7, 1.2, 1.8, 2.6]) { for (let i = 0; i < 16; i++) {
      const a = i / 16 * PI * 2, qx = o.body.x + sin(a) * r, qz = o.body.z + cos(a) * r, ex = qx - p.body.x, ez = qz - p.body.z, along = ex * ux + ez * uz;
      if (map.room(qx, qz) <= 0.01 || hypot(ex, ez) < map.apart + 0.1 || (road ? onRoad(qx, qz) : along > -0.2 && along < l + 0.95 && abs(ex * uz - ez * ux) < map.apart)) continue;
      const way = map.route(o.body, { x: qx, z: qz }, { x: p.body.x, z: p.body.z, r: min(map.apart - 0.06, apart() - 0.04) }), end = way?.at(-1); if (!end || hypot(end.x - qx, end.z - qz) > 0.1) continue;
      let long = 0, from = o.body; for (const w of way) { long += hypot(w.x - from.x, w.z - from.z); from = w; } if (long < least) { least = long; best = end; }
    } if (best) break; }
    if (!best) return false; if (shared) part(); const errand = o.act?.name === 'sent' || o.act?.errand ? o.errand : null;                      // they were on their way somewhere: on they go, once there is room
    o.letGo(); o.act = new Doing('aside', (function* () { watch(o, p.eyes); yield* walk(o, best.x, best.z, { hurry: true, close: true }); if (errand) { let most = 4; yield (t, dt) => !comingIn(p) || (most -= dt) < 0; send(...errand); return; } yield* turn(o, towardsOther(o, 0.6), 0.4); o.face.feel('content', 2); yield 1.2; watch(o, null); }())); o.act.errand = !!errand; return true;
  }
  /* Face to face in a narrow place, with nowhere to step aside to: the one being walked steps back into the open, and the other one comes past. */
  function trade(p, x, z) {
    const o = p.other, l = hypot(x, z) || 1, back = atan2(-x / l, -z / l); if (!o.here || held || o.moving || onTheWay(o) || !o.motion.standing || time - traded < 1.5) return false; traded = time;
    const open = map.route(p.body, { x: p.body.x + x, z: p.body.z + z })?.[0], on = open ? atan2(p.body.x - open.x, p.body.z - open.z) : back;                    // away from where the way out leads
    for (const r of [1.3, 2]) for (const a of [0, 0.7, -0.7, 1.5, -1.5]) { const q = { x: p.body.x + sin(on + a) * r, z: p.body.z + cos(on + a) * r }; if (map.room(q.x, q.z) <= 0.02 || !aside(o, q.x, q.z, true)) continue;
      o.letGo(); o.act = new Doing('past', (function* () { watch(o, p.eyes); for (let n = 0; n < 5 && !(yield* walk(o, q.x, q.z, { hurry: true, close: true })); n++) yield 0.3; watch(o, null); }())); o.act.coming = true; letBy(o); return true; }
    return false;
  }
  function steer(x, z) {
    const p = chosen; if (!p) return;
    if (givingWay === p) { if (time - gaveWay < 3.5 && comingIn(p.other)) { asked = time; return; } givingWay = null; }          // out of the other one's way until they are through, even with a key held down
    if (x || z) {
      if (!p.walker.hand) { goal = null; p.letGo(); } if (p.motion.seat) rise(p);
      p.walker.steer(x, z, !calm); asked = time; if (p.body.speed < 0.25 && apart() < 1.25 && abs(wrap(towards(p, p.other.body.x, p.other.body.z) - atan2(x, z))) < (p.body.speed < 0.06 ? 1.7 : 1.1)) { const l = hypot(x, z), free = time - shifted >= 1; if (!aside(p, p.body.x + x / l * 1.4, p.body.z + z / l * 1.4) && free && p.body.speed < 0.06) trade(p, x, z); }
    } else if (p.walker.hand) {
      p.letGo(); asked = time; if (apart() < 1.7 && !met) { met = true; p.act = new Doing('met', (function* () { yield 0.35; greet(p); yield 2; }())); }
    }
  }
  /* What there is to look at from here, if anything. */
  const sight = (x, z) => { const [s, d] = place.spots.filter((s) => ['flowers', 'telescope', 'door', 'admire'].includes(s.kind)).map((s) => [s, hypot(s.x - x, s.z - z) / (s.kind === 'flowers' ? 1.05 : 0.6)]).sort((a, b) => a[1] - b[1])[0] || [null, 9]; return d < 1 ? s : null; };
  function* arrive(p) {                                       // and once there, whatever is there
    const near = sight(p.body.x, p.body.z);
    if (apart() < 1.7) { greet(p); yield 2; } else if (near) yield* ALONE[near.kind](p, ['flowers', 'admire'].includes(near.kind) ? near : true);
    else { yield* turn(p, faceViewer(p) + between(-0.3, 0.3), 1.0); }
  }
  let greeted = true;
  function greet(p) {                                         // they have come close: a look and a smile, wherever they were going
    if (onTheWay(p.other) || p.other.motion.lying) return;
    greeted = true; for (const q of both) { if (q !== p && (q.act || q.moving) && q !== chosen) q.letGo(); if (!q.act || q === p) q.act = q === p ? q.act : new Doing('greet', (function* () { watch(q, q.other.eyes); q.doing = 'happy'; yield 0.3; q.face.feel('happy', 3); if (abs(wrap(towards(q, q.other.body.x, q.other.body.z) - q.body.yaw)) > 0.8) yield* turn(q, towardsOther(q, 0.6)); yield 2.4; watch(q, null); }())); }
    watch(p, p.other.eyes); p.face.feel('happy', 3); if (chance(0.7)) heartOver(me, love);
  }

  /* ── From one place to another ──────────────────────────────────────────── */
  /* Lead someone: first to a point they can walk to by themselves, then through `way` whatever is there, then on to `rest`, and turned to `yaw`.
     It is one walk: they slow down and turn where they have to, but only stand still at the end. `on`: they go on further than `way`, out of sight. `hand`: a hand goes out to the door.
     Returns what they are doing: `done`, `ready` once they are turned to `yaw`, and `through` once `way` is behind them. From `rest` on they can be called away. */
  function lead(id, { first = null, way = null, rest = null, yaw = null, wait = 0, hurry = true, on = !!rest, hand = false }) {
    const p = both.find((q) => q.id === id), dir = ([x, z]) => ({ x, z }); if (shared) part(); p.letGo(); goal = null;
    const act = p.act = new Doing('led', (function* () {
      if (wait) yield wait; if (!p.motion.standing || p.motion.seat) { rise(p); yield () => p.motion.standing; }
      const reachOut = (to) => { if (hand && !calm) p.motion.arms[p.free] = to ? { dir: [0.10, -0.06, 0.99], stretch: 1.06 } : null; }, last = rest || first, end = last && (yaw === 'viewer' ? facing(dir(last), env.viewer) : yaw);
      if (first && hypot(first[0] - p.body.x, first[1] - p.body.z) > 0.15) yield* walk(p, first[0], first[1], { hurry, close: true, face: way ? null : end });
      if (way?.length) { const { x, z } = p.body; reachOut(true); p.walker.follow(way.map(dir), { hurry: hurry && !calm, on }); yield () => { if (hypot(p.body.x - x, p.body.z - z) > 0.3) reachOut(false); return !p.walker.busy; }; } act.through = true;
      act.coming = p !== chosen; if (rest) for (let n = 0; n < 12 && !(yield* walk(p, rest[0], rest[1], { hurry, face: end })); n++) { if (p === chosen) break; if (aside(p, rest[0], rest[1], true)) letBy(p); yield 0.4; }          // someone is standing in the way in
      act.coming = false;
      if (yaw !== null) yield* turn(p, yaw === 'viewer' ? faceViewer(p) : yaw, yaw === 'viewer' ? 0.4 : 0.1);
      act.ready = true; if (hand && !way) { reachOut(true); yield 0.6; }
    }())); return act;
  }
  const letBy = (p) => { givingWay = p.other; gaveWay = time; }, comingIn = (p) => onTheWay(p) || !!p.act?.coming;
  const onTheWay = (p) => p.act?.name === 'led' && !p.act.through;              // in the middle of a doorway: not to be stopped there
  function hold(on) { if (on === held) return; held = on; if (on && shared) part(); if (!on) { asked = time; due = max(due, time + between(6, 12)); for (const p of both) p.rest = between(2, 4); } }
  /* Another place, and where in it each of them is: { id: [x, z, yaw, speed] }, already walking if there is a speed. Whoever is not named stays behind, just as they are, until the viewer comes back. */
  function move(next, at) {
    if (shared) part(); goal = null; target.visible = false; place = next; map = mapOf(next);
    for (const p of both) { const to = at[p.id]; p.here = !!to || (next === garden && !p.here); p.fig.root.visible = p.here; p.walker.map = map; if (to) { p.letGo(); p.walker.stop(); p.walker.carry(to[3] || 0); p.motion.place(...to); } }
    if (chosen && !chosen.here) choose(null); greeted = met = true;
  }

  /* ── Every frame ────────────────────────────────────────────────────────── */
  function update(t, dt, isCalm) {
    time = t; if (isCalm !== calm) { calm = isCalm; if (calm) { if (shared) part(); both.forEach((p) => { if (p !== chosen && !onTheWay(p)) { p.letGo(); if (!p.motion.standing) p.motion.seat = null; } }); beat = -1; } }
    if (held) asked = t; if (chosen && !chosen.moving && !chosen.act && chosen.motion.seat?.step === undefined && t - asked > PATIENCE) choose(null);
    if (shared) { shared.step(t, dt); if (shared.done) part(); } else if (!chosen && !held && t > due && both.every((p) => p.here) && both.every((p) => (!p.act || p.act.name === 'rest') && !p.moving && !p.motion.lying) && (env.free() || both.every((p) => p.motion.standing))) moment();
    const d = apart(); if (d > 3) greeted = met = false; else if (d < 1.6 && !greeted && !shared && !held && (me.moving || love.moving)) greeted = true, both.forEach((p) => { if (!p.moving && !p.act && !p.motion.lying) p.act = new Doing('notice', (function* () { watch(p, p.other.eyes); yield 0.3; p.face.feel('content', 2.4); yield 2.2; watch(p, null); }())); });
    for (const p of present()) {
      const sleeps = p.motion.asleep; if (sleeps !== !!p.sleeps) { p.sleeps = sleeps; p.face.sleep(sleeps); if (!sleeps) p.face.feel('sleepy', 1.1, 0.8); }
      if (p.act) { p.act.step(t, dt); if (p.act?.done) { p.letGo(); p.rest = between(...p.nature.pause); if (p === chosen) asked = max(asked, t - PATIENCE * 0.4); } } else if (p !== chosen && !held && !shared && (t < due || chosen || !p.other.here) && (p.rest -= dt) < 0) idea(p); else if (p !== chosen && !shared && p.motion.seat && (p.rest -= dt) < -4) idea(p);
      if (comingIn(p) && p.walker.way && p.body.speed < 0.05 && apart() < 1) { if ((stuck += dt) > 0.35) { stuck = 0; const w = p.walker.way.at(-1); if (aside(p, w.x, w.z, true)) letBy(p); } }          // held up in a doorway: even the chosen one lets them by
      if (p.queued && p.motion.standing) p.go(...p.queued);
      if (p.motion.standing && !p.motion.seat) p.walker.update(dt);
      p.motion.front = p.motion.look === p.other.eyes && !p.moving ? faceViewer(p) : null;                          // the eyes can finish a look the head would hide
      p.motion.update(t, dt, calm, p.face); p.face.update(t, dt, p.motion.eyes);
    }
    for (const p of present()) p.motion.head(p.eyes);

    // the heart
    const H = couple.heart; if (beat >= 0 && (beat += dt / 1.9) >= 1) beat = -1; H.visible = beat > 0;
    if (H.visible) { U.set(0, 0, 0); for (const p of beatAt) U.add(p.eyes); U.divideScalar(beatAt.length); H.position.set(U.x + sin(beat * 5) * 0.016, U.y + 0.40 + beat * 0.27, U.z); H.scale.setScalar(max(0.001, smooth(0, 0.2, beat) * (1 - smooth(0.76, 1, beat)) * (1 + 0.05 * sin(t * 7)))); H.rotation.y = atan2(env.viewer.x - U.x, env.viewer.z - U.z) + sin(t * 1.7) * 0.22; }
    // who is chosen, and where they are going
    const k = 1 - exp(-dt * 9), p = chosen; ringK += ((p ? 1 : 0) - ringK) * k; targetK += ((goal && p ? 1 : 0) - targetK) * k;
    ring.visible = tip.visible = ringK > 0.02; target.visible = targetK > 0.02; const beatK = calm ? 0 : sin(t * 2.6);
    if (p) { ring.position.set(p.body.x, p.motion.ground + 0.034, p.body.z); tip.userData.at = p; } const w = tip.userData.at;
    if (w) { tip.position.set(w.eyes.x, w.eyes.y + 0.50 + beatK * 0.025, w.eyes.z); ring.position.set(w.body.x, w.motion.ground + 0.034, w.body.z); } if (goal) target.position.set(goal.x, place.floor(goal.x, goal.z) + 0.03, goal.z);
    ring.scale.setScalar((0.7 + 0.3 * ringK) * (1 + beatK * 0.02)); tip.visible &&= !w?.motion.asleep && !env.playing(); ring.material.opacity = ringK * 0.85 * (w && !w.motion.standing ? 0 : 1); tip.scale.setScalar(max(0.001, ringK)); target.scale.setScalar(1.5 - 0.5 * targetK + beatK * 0.05); target.material.opacity = targetK * 0.8;
  }

  /* Home on this screen. They are only moved there if they have not set off yet. */
  function settleAt(at) {
    if (place !== garden || !both.every((p) => p.here)) return;
    if (home.at === at && !home.fresh) return; const moved = !home.fresh && both.some((p) => hypot(p.body.x - p.homeX, p.body.z - p.homeZ) > 0.05 || !p.motion.standing || p.moving); home = { at, fresh: false }; if (moved) return;
    both.forEach((p, i) => { const s = i ? 1 : -1, f = rad(PAIR.facing), g = s * PAIR.gap / 2; p.homeX = at[0] + cos(f) * g; p.homeZ = at[1] - sin(f) * g; p.motion.place(p.homeX, p.homeZ, f - s * rad(PAIR.turnIn)); });
  }
  settleAt(PAIR.at); update(0, 1 / 60, false);

  const edge = new THREE.Vector3(), foot = new THREE.Vector3();
  return {
    people: both, onTheWay, get map() { return map; }, get place() { return place; }, garden, hold, lead, move, present, update, settleAt, choose, send, steer, begin: (n) => { if (chosen) choose(null); return begin(n); }, do: (id, n, ...more) => { const p = both.find((q) => q.id === id); part(); p.letGo(); start(p, n, ...more); },
    get chosen() { return chosen?.id || null; }, get together() { return shared?.name || null; },
    get stirring() { return present().some((p) => p.body.speed > 0.01 || abs(p.body.spin) > 0.05 || p.motion.stirring); },
    /* How far a chair that turns has turned towards where it is used: 0 to 1. */
    turned: (of) => max(0, ...present().map((p) => (p.motion.chair?.of === of ? p.motion.chair.k : 0))),
    onChoose(f) { listeners.add(f); return () => listeners.delete(f); },
    /* Wake someone who is lying down, and get them up. */
    wake(id) { const p = both.find((q) => q.id === id); if (!p?.motion.seat?.lie) return false; asked = time; p.letGo(); rise(p); p.act = new Doing('wake', (function* () { yield () => p.motion.standing; p.face.feel('yawn', 1.1); yield 1.2; p.face.feel('happy', 2.6); yield* turn(p, faceViewer(p), 0.9); yield 1; }())); return true; },
    /* Is there a place left on this piece of furniture for them? */
    roomOn(of, id) { const p = both.find((q) => q.id === id); return seatsOf(of).some((s) => p.motion.seat === s || free(p, s)); },
    /* Each place on the bed: 'made' while nobody is in it, 'open' for someone getting in or out, 'over' whoever lies there. */
    bed: () => seatsOf('bed').map((s) => { const p = present().find((q) => q.motion.on === s); return !p ? 'made' : p.motion.seat === s && p.motion.tucked ? 'over' : 'open'; }),
    /* Ask someone to wait at a place and watch the other one, for as long as `still()` says so. */
    wait(id, [x, z], still) { const p = both.find((q) => q.id === id); if (!p?.here || !p.motion.standing || onTheWay(p)) return; if (shared) part(); p.letGo(); p.act = new Doing('wait', (function* () { yield* walk(p, x, z, { close: true }); watch(p, p.other.eyes); yield* turn(p, towardsOther(p, 0.3), 0.4); p.face.feel('happy', 4); yield () => !still(); watch(p, null); }())); },
    /* Have someone do one of the things above, once. */
    perform(id, name, ...more) { const p = both.find((q) => q.id === id); if (shared) part(); goal = null; asked = time; p.letGo(); start(p, name, ...more); },
    /* Stop where they are, still chosen. */
    stop() { if (chosen) { goal = null; chosen.letGo(); asked = time; } },
    /* The same, but if they are already standing still they go back to their own day. */
    cancel() { if (!chosen) return false; if (chosen.moving) { goal = null; chosen.letGo(); asked = time; } else choose(null); return true; },
    /* Who is under a point of the screen. `slack` widens the touch, in pixels: less so for the one who is not chosen, since the ground beside them may be meant. */
    at(camera, x, y, w, h, slack) {
      let best = null, least = Infinity;
      for (const p of present()) {
        p.motion.head(edge); foot.set(p.body.x, p.fig.root.position.y, p.body.z); if (p.motion.lying) foot.y += 0.3; else edge.y += 0.36; const far = edge.distanceTo(camera.position); edge.project(camera); foot.project(camera); if (edge.z > 1) continue;
        const ax = (edge.x + 1) / 2 * w, ay = (1 - edge.y) / 2 * h, bx = (foot.x + 1) / 2 * w, by = (1 - foot.y) / 2 * h, k = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1), 0.1, 0.95), off = hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k) - hypot(ax - bx, ay - by) * (k < 0.5 ? 0.25 : 0.15);          // a big head, small feet
        if (off < (chosen && p !== chosen ? slack * 0.35 : slack) && (off < 0 ? far : 1000 + off) < least) { least = off < 0 ? far : 1000 + off; best = p.id; }
      }
      return best;
    },
    /* The ground, or the spot, along a line of sight. */
    under(ray) {
      const { origin: o, direction: d } = ray, s = map.inTheWay({ x: o.x, y: o.y - place.level, z: o.z }, d); if (s) return s.spot ? (seatsOf(s.spot).length ? { x: s.hit[0], z: s.hit[1], spot: s.spot } : { x: s.x, z: s.z, spot: s.spot }) : null; if (d.y >= -0.02) return null;
      const k = (place.level - o.y) / d.y, x = o.x + d.x * k, z = o.z + d.z * k; return hypot(x - map.centre[0], z - map.centre[1]) > map.radius + 1.3 ? null : { x, z, spot: null };
    },
  };
}
