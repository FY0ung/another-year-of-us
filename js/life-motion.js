// How a figure holds itself and moves: steps, breath, balance, where the head turns, what the arms do, sitting down.
// Feet are planted in the world and stay there until they are lifted, so nobody slides. Everything eases; nothing snaps.
// Walking has one rhythm, `stride`, which runs on the distance covered: feet, bounce, weight, hips, shoulders and arms all read it, so they always agree with each other and with the speed.
import * as THREE from 'three';
import { legReach, legBend } from './characters.js';

const { sin, cos, PI, abs, max, min, hypot, exp, sqrt, atan2 } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (a) => atan2(sin(a), cos(a));
const DOWN = new THREE.Vector3(0, -1, 0), LAP = { dir: [-0.60, -0.15, 0.785], stretch: 1 }, CARRY = { dir: [-0.10, 0.16, 0.98], stretch: 1 }, KNEES = { dir: [0.02, -0.88, 0.47], stretch: 1 }, SIDES = { dir: [0.10, -0.97, 0.22], stretch: 1 }, BACK = PI / 2 - 0.46;          // on a seat: a bag is held on the lap, and empty hands rest there

/* Follows a target the way something with a little weight does. `pace` is about how many seconds it takes. */
class Ease {
  constructor(x = 0) { this.x = x; this.v = 0; }
  to(goal, pace, dt) { const w = 2 / pace, k = w * dt, f = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), d = this.x - goal, t = (this.v + w * d) * dt; this.v = (this.v - w * t) * f; this.x = goal + (d + t) * f; return this.x; }
}

/* Something hanging: it lags behind, swings past and comes to rest. `quick` is how fast it swings, `soft` how soon it is still. */
class Hang {
  constructor(quick, soft, most) { Object.assign(this, { quick, soft, most, x: 0, v: 0 }); }
  to(goal, dt) { const n = dt > 0.02 ? 3 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += ((goal - this.x) * this.quick * this.quick - this.v * 2 * this.soft * this.quick) * h; this.x = clamp(this.x + this.v * h, -this.most, this.most); } return this.x; }
}

/* The body the walker moves (x, z, yaw) and the pose life.js asks for:
     look      a point in the world to watch, or null to let the eyes wander
     arms      for each arm null (hangs and swings) or { dir: [out, up, forward], stretch, wave } or { hold: Vector3 in the world }
     front     the direction of the viewer when the face should stay in sight, or null
     lean, nod, tilt   forwards from the hips, head down, head to one side
     seat      where to sit, from life-places.js, or null to stand
     hop()     a small jump
     fly       in the air, for the game on the computer: { y, up: how fast they rise, below: how high the ground under them is, or null }. They come down with land(how hard), and whatever they stand on takes them along with carry()
     floor     (x, z) => how high the ground is there: steps, a porch, an upper floor
   A seat with `lie` is the edge of a bed: once they sit there (`sit`) they get their legs up, turn and lie back (`down`), and after that they sleep. */
export function createMotion(fig, nature, rng) {
  const A = fig.look.animation, S = fig.size, between = (a, b) => a + rng() * (b - a);
  const B = { x: 0, z: 0, yaw: 0, spin: 0, ahead: 0, vx: 0, vz: 0, speed: 0 };                                      // `ahead`: how far they still have to turn
  const M = { body: B, look: null, front: null, arms: [null, null], lean: 0, nod: 0, tilt: 0, seat: null, fly: null, floor: () => 0, get ground() { return ground; }, eyes: { x: 0, y: 0 }, get seated() { return sit > 0.98 && (!seat?.swivel || turn > 0.98) && (!seat?.lie || down > 0.98); }, get lying() { return down > 0.4; }, get on() { return seat; }, get tucked() { return down > 0.86; }, get asleep() { return down === 1 && !!M.seat; }, get standing() { return sit < 0.02; }, get chair() { return seat?.swivel && turn ? { of: seat.of, k: smooth(turn) } : null; }, get airborne() { return air > 0; }, get stirring() { return sit > 0.02 && sit < 0.98 || turn > 0 && turn < 1 || down > 0 && down < 1 || air > 0 || feet.some((f) => f.p < 1); } };
  const feet = [-1, 1].map((s) => ({ s, x: 0, z: 0, yaw: 0, up: 0, tip: 0, p: 1, T: 0.25, high: 0, from: null, on: 0, next: 0 }));          // `on`: how high the ground under it is
  const E = Object.fromEntries(['dip', 'bank', 'lead', 'going', 'gain', 'lean', 'yaw', 'pitch', 'nod', 'tilt', 'shift', 'ground'].map((n) => [n, new Ease()]));
  const arms = fig.arms.map((a) => ({ ...a, w: new Ease(), dir: DOWN.clone(), stretch: 1, last: null }));
  const glance = { x: 0, y: 0, tx: 0, ty: 0, next: 1 }, weight = { side: 0, next: 3 };
  const hair = [new Hang(10, 0.34, 0.030), new Hang(10, 0.34, 0.030)], skirt = [new Hang(13, 0.38, 0.016), new Hang(13, 0.38, 0.016)], bag = [new Hang(7.5, 0.26, 0.34), new Hang(7.5, 0.26, 0.26)];      // sideways, and forwards
  let sit = 0, turn = 0, down = 0, seat = null, hands = null, stands = null, air = 0, hops = 0, gone = 0, give = 1, spread = 0, lastSpeed = 0, ground = 0, stride = 0, skip = 0, walking = false;                   // `skip`: when the stride has to start somewhere else, the body glides over to it
  const v = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();

  /* Put them somewhere at once: standing, or with a `speed` in the middle of the step they were taking. */
  M.place = (x, z, yaw, speed = 0) => {
    Object.assign(B, { x, z, yaw, spin: 0, ahead: 0, vx: sin(yaw) * speed, vz: cos(yaw) * speed, speed }); sit = turn = down = 0; seat = M.seat = null; lastSpeed = speed; walking = speed > 0;
    const { far, sw } = gait(speed);
    feet.forEach((f, i) => {
      const [hx, hz] = home(f, x, z, yaw), c = part(i), on = M.floor(hx, hz), at = (d) => [hx + sin(yaw) * d, hz + cos(yaw) * d]; Object.assign(f, { yaw, up: 0, tip: 0, p: 1, on, next: on, to: null });
      if (speed && c < sw) { const [bx, bz] = at(-far - c / sw * far), k = smooth(c / sw); f.to = at(far + (1 - c / sw) * far); Object.assign(f, { p: c / sw, from: [bx, bz, yaw, on], x: lerp(bx, f.to[0], k), z: lerp(bz, f.to[1], k) }); } else [f.x, f.z] = at(speed ? far * (1 - 2 * (c - sw) / (1 - sw)) : 0);
    });
    ground = E.ground.x = M.floor(x, z); E.ground.v = 0;
  };
  M.hop = (times = 1) => { if (!air && !sit) { hops = times; air = 1e-4; } };
  M.land = (hard) => { gone = 0.13 + 0.09 * hard; give = 1.1 + 1.7 * hard; };
  M.carry = (dx, dy, dz) => { B.x += dx; B.z += dz; E.ground.x += dy; for (const f of feet) { f.x += dx; f.z += dz; f.on += dy; f.next += dy; if (f.from) { f.from[0] += dx; f.from[1] += dz; f.from[3] += dy; } if (f.to) { f.to[0] += dx; f.to[1] += dz; } } };
  const home = (f, x, z, yaw) => [x + cos(yaw) * f.s * fig.legX * S, z - sin(yaw) * f.s * fig.legX * S];

  /* ── Steps ── */
  /* For a speed: the ground one whole stride covers (two steps), the part of it a foot is in the air, and how far ahead of the body it comes down. */
  const gait = (speed) => { const all = 4 * clamp(0.045 + 0.108 * speed, 0.055, 0.205), sw = lerp(0.42, 0.50, clamp(speed / 1.4, 0, 1)); return { all, sw, far: all * (1 - sw) / 2 }; };
  const part = (i) => (stride + i * 0.5) % 1;                                    // where a foot is in the stride: first in the air, then on the ground
  const restart = (to) => { to %= 1; const d = stride + skip - to; stride = to; skip = d - Math.round(d); };
  function step(dt) {
    skip *= exp(-dt * 9);
    if (M.fly) {                                              // in the air: a leap with one foot in front, drawn in on the way up and reaching down on the way down
      spread += ((M.fly.up > 0 ? 1 : 0.35) - spread) * (1 - exp(-dt * 11)); const run = clamp(B.speed / 2, 0.25, 1);
      feet.forEach((f, i) => { const [hx, hz] = home(f, B.x, B.z, B.yaw), fore = (i ? 0.17 : -0.20) * spread * run * S; Object.assign(f, { x: hx + sin(B.yaw) * fore, z: hz + cos(B.yaw) * fore, yaw: B.yaw, up: (i ? 0.10 : 0.06) * (0.35 + spread) * S, tip: (i ? -0.15 : 0.55) * spread, p: 1, on: M.fly.y, next: M.fly.y, from: null, to: null }); });
      E.ground.x = M.fly.y; E.ground.v = 0; walking = false; return { moving: false, sw: 0.42 };
    }
    spread = 0;
    const speed = B.speed, dx = speed > 0.02 ? B.vx / speed : sin(B.yaw), dz = speed > 0.02 ? B.vz / speed : cos(B.yaw), moving = speed > 0.06 && !air && sit < 0.02, { all, sw, far } = gait(speed), slowing = E.gain.x < -0.8;
    const state = feet.map((f) => { const [hx, hz] = home(f, B.x, B.z, B.yaw), ex = hx - f.x, ez = hz - f.z; return { f, behind: ex * dx + ez * dz, off: hypot(ex, ez), turned: abs(wrap(B.yaw - f.yaw)) }; });
    const lift = (f, T, high) => Object.assign(f, { p: 0, T, from: [f.x, f.z, f.yaw, f.on], to: null, next: f.on, high });
    if (moving) {
      if (!walking) { const up = feet.findIndex((f) => f.p < 1); restart(up < 0 ? (state[0].behind >= state[1].behind ? 0 : 0.5) : (up ? 0.5 : 0) + feet[up].p * sw); }                  // set off with the foot that is further back
      else stride = (stride + speed * dt / all) % 1;
      feet.forEach((f, i) => { const c = part(i); if (f.p >= 1 && c < sw * 0.6 && feet[1 - i].p > 0.8 && state[i].behind > -0.02) lift(f, 0.3, 0.030 + 0.026 * speed); });
      const late = state.findIndex((q, i) => q.f.p >= 1 && feet[1 - i].p >= 1 && q.off > far * 1.5 + 0.03); if (late >= 0) { restart(late * 0.5); lift(feet[late], 0.22, 0.05); }                  // left behind in a sharp turn
    } else if (feet.every((f) => f.p >= 1) && !air && sit < 0.02) {                  // standing: draw the feet together, or shuffle round
      const a = state[0].off + state[0].turned * 0.1 >= state[1].off + state[1].turned * 0.1 ? state[0] : state[1], round = abs(B.spin) > 0.3; if (a.off > (round ? 0.05 : 0.02) || a.turned > (round ? 0.4 : 0.1)) lift(a.f, 0.24, 0.032);
    }
    walking = moving;
    feet.forEach((f, i) => {
      if (f.p < 1) {
        const c = part(i), togo = moving && c < sw ? (sw - c) * all : 0, was = f.p, beat = moving ? speed / (sw * all) : 0;
        f.p = moving && c < sw && c / sw > was ? min(1, max(was + dt * beat * 0.7, min(c / sw, was + dt * beat * 1.6))) : min(1, was + dt * max(beat, 1 / f.T));
        // where it will land: ahead of where the body will be by then, or under it if they are about to stop
        const left = moving ? togo / max(speed, 0.2) : (1 - f.p) * f.T, run = moving ? min(togo + far, slowing ? speed * speed / (-2 * E.gain.x) : 9) : 0, yaw = B.yaw + clamp(B.spin * (left + (moving ? 0.08 : 0.04)), -0.9, 0.9), bend = moving ? clamp(B.spin * left * 0.5, -0.5, 0.5) : 0;
        const [hx, hz] = home(f, B.x, B.z, yaw), ux = dx * cos(bend) + dz * sin(bend), uz = dz * cos(bend) - dx * sin(bend), to = [hx + ux * run, hz + uz * run], follow = (1 - exp(-dt * 16)) * (1 - smooth((f.p - 0.7) / 0.3)), k = smooth(f.p);           // without jumping when they change their mind, and decided by the time it comes down
        f.to = f.to ? [lerp(f.to[0], to[0], follow), lerp(f.to[1], to[1], follow)] : to;
        f.x = lerp(f.from[0], f.to[0], k); f.z = lerp(f.from[1], f.to[1], k); f.yaw = f.from[2] + wrap(yaw - f.from[2]) * k;
        f.next += (M.floor(...f.to) - f.next) * (f.p < 1 ? 1 - exp(-dt * 16) : 1); const rise = f.next - f.from[3]; f.on = f.from[3] + rise * smooth(rise > 0 ? f.p * 1.7 : f.p * 1.7 - 0.7);          // up first and then forwards; down the other way round
        f.up = sin(PI * f.p) ** 1.2 * f.high; f.tip = moving ? lerp(0.42, -0.26, smooth(f.p * 1.15)) * sin(PI * clamp(f.p + 0.12, 0, 1)) * min(1, speed) : f.tip * exp(-dt * 16);
      } else {
        f.on += (M.floor(f.x, f.z) - f.on) * (1 - exp(-dt * 20)); const trail = moving ? clamp(state[i].behind / far, 0, 1) : 0; f.up = 0;
        f.tip += (max(0, trail - 0.35) * 0.72 * min(1, speed) - f.tip) * (1 - exp(-dt * 22));                                                 // the heel comes up before the toe leaves
      }
    });
    return { moving, sw };
  }

  /* ── One frame ── */
  M.update = (t, dt, calm, face) => {
    const quiet = calm ? 0.4 : 1, p = A.phase, speed = B.speed;
    // sitting down and getting up
    if (M.seat && M.seat !== seat && sit < 0.001) { seat = M.seat; hands = seat.hands?.map((h) => ({ hold: new THREE.Vector3(...h), most: 1 })); stands = seat.bag && { hold: new THREE.Vector3(...seat.bag), most: 1 }; }
    const goal = M.seat && M.seat === seat ? 1 : 0, rests = seat?.step !== undefined;                                  // `rests`: a seat with something to put the feet on. On the bench they dangle
    if (seat?.swivel) turn = clamp(turn + (goal ? (sit === 1 ? 1 : 0) / (calm ? 1.3 : 0.95) : -1 / 0.5) * dt, 0, 1);                                        // once they sit the chair turns, and it turns back before they get up
    if (seat?.lie) down = clamp(down + (goal ? (sit === 1 ? 1 : 0) / (calm ? 2 : 1.7) : -1 / 0.8) * dt, 0, 1);
    const legsUp = smooth(down / 0.45), round = smooth((down - 0.14) / 0.56), back = smooth((down - 0.42) / 0.58);                     // into bed: the legs up, round to lie along it, and down on to the pillow
    if (goal || (!turn && !down)) { const far = seat ? hypot(seat.front[0] - seat.x, seat.front[1] - seat.z) : 0; sit = clamp(sit + (goal ? 1 : -1) * dt / (calm ? 1.2 : goal ? 0.82 + far * 0.45 : 0.50 + far * 0.35), 0, 1); } if (!sit) seat = null;
    /* First a step or two back until the seat is right behind them (`near`), then up on to it and back (S1). */
    const S1 = smooth((sit - 0.36) / 0.64), near = smooth(sit / 0.42), edge = seat?.edge ?? 0.30, front = seat && { x: seat.front[0], z: seat.front[1] };
    const gap = seat ? hypot(front.x - seat.x, front.z - seat.z) : 0, stand = gap ? min(1, (edge + 0.17) / gap) : 0, at = seat && { x: lerp(seat.x, front.x, stand), z: lerp(seat.z, front.z, stand) };
    if (seat && sit) {
      B.x = lerp(lerp(front.x, at.x, near), seat.x, S1); B.z = lerp(lerp(front.z, at.z, near), seat.z, S1); B.vx = B.vz = B.speed = B.spin = 0;
      if (seat.swivel) { const w = seat.swivel, a = wrap(w.yaw - seat.yaw) * smooth(turn), ox = B.x - w.x, oz = B.z - w.z; if (turn) { B.x = w.x + ox * cos(a) + oz * sin(a); B.z = w.z - ox * sin(a) + oz * cos(a); } if (sit === 1) B.yaw = seat.yaw + a; }
      if (seat.lie && sit === 1) { B.x = lerp(seat.x, seat.lie.x, round); B.z = lerp(seat.z, seat.lie.z, round); B.yaw = seat.yaw + wrap(seat.lie.yaw - seat.yaw) * round; }
    }
    const gain = (speed - lastSpeed) / max(dt, 1e-3); lastSpeed = speed; E.gain.to(clamp(gain, -8, 8), 0.07, dt);
    const { moving, sw } = step(dt);
    if (air) { air += dt / 0.34; if (air >= 1) { hops--; gone = 0.16; give = 1; air = hops > 0 ? 1e-4 : 0; } }
    gone = max(0, gone - dt);
    const jump = air ? sin(PI * air) * 0.13 * nature.bounce : 0, sink = seat ? seat.y - (fig.hip - fig.thigh) * S : 0, height = S1 * sink + sin(PI * S1) * 0.07 * (seat ? 1 : 0) + legsUp * 0.13 + jump;

    ground = E.ground.to((feet[0].on + feet[1].on) / 2, 0.16, dt);
    fig.root.position.set(B.x, ground + height, B.z); fig.root.rotation.y = B.yaw;
    fig.shadow.position.y = 0.012 - height / S; fig.shadow.material.opacity = 0.62 * (1 - S1) * (1 - jump * 1.6);
    if (M.fly) { const { below, y } = M.fly; fig.shadow.position.y = below === null ? 0 : 0.016 - (y - below) / S; fig.shadow.material.opacity = below === null ? 0 : clamp(0.95 - (y - below) * 0.16, 0.4, 0.9); }                 // where they will land

    /* balance. All of it comes from the stride: up over the standing leg and down between two steps, the weight over the foot that stands, hips and shoulders turning against each other. `going` fades it in and out. */
    const act = feet.find((f) => f.p < 1), pace = E.going.to(moving ? clamp(speed / 1.25, 0.12, 1) : 0, moving ? 0.13 : 0.2, dt), now = stride + skip, turnOf = 2 * PI * (now - sw / 2);
    if (t > weight.next) { weight.next = t + between(3.5, 8) / nature.energy; weight.side = rng() < 0.35 ? 0 : between(0.5, 1) * (weight.side > 0 ? -1 : 1); }
    const breath = back === 1 ? sin(t * 1.42 + p) * 2.2 : sin(t * 2 * PI / A.breath + p), sway = sin(t * 2 * PI / A.sway + p) * 0.7 + sin(t * 2 * PI / (A.sway * 1.63) + p * 2) * 0.3, idle = 1 - pace;
    const over = cos(turnOf) * pace * quiet, fore = -cos(2 * PI * (now - (sw - 0.5) / 2)) * pace * quiet;                         // over: +1 with the weight on the foot at +x. fore: +1 with the foot at -x in front
    const shift = E.shift.to(moving || sit ? 0 : weight.side * quiet, 1.1, dt), lively = sqrt(nature.bounce);
    const dip = E.dip.to((-(gone ? 0.030 * give : 0) - (!moving && act ? 0.007 * sin(PI * act.p) : 0) - clamp(-E.gain.x, 0, 4) * 0.0022) * quiet, 0.07, dt);                    // the knees give a little in a landing, a shuffle and a stop
    const bob = (cos(2 * turnOf) * 0.0135 - 0.004) * pace * nature.bounce * quiet + dip;
    const bank = E.bank.to(clamp(B.spin * speed * 0.020, -0.075, 0.075) * quiet, 0.16, dt), roll = -over * 0.040 * lively - bank;
    const twist = sit ? 0 : fore * 0.065, lead = E.lead.to(sit ? 0 : clamp(B.ahead * 0.16, -0.15, 0.15) * quiet, 0.12, dt);                    // the upper body goes into a turn first
    const lean = E.lean.to(M.lean + pace * 0.050 + clamp(E.gain.x * 0.016, -0.055, 0.06) * quiet + sin(PI * S1) * 0.22 - S1 * 0.03, 0.2, dt);
    fig.body.position.set(shift * 0.014 + over * 0.011 * lively, 0.25 + bob, -lean * 0.02);
    fig.body.rotation.set(lean - back * BACK + sin(t * 0.37 + p) * 0.006 * quiet, twist + lead, sway * 0.017 * idle * quiet + roll - shift * 0.030);
    fig.chest.rotation.y = -twist * 2;
    fig.chest.scale.set(1 + breath * 0.007, 1 + breath * 0.006 + bob * 0.5, 1 + breath * 0.012);
    /* what hangs on them comes after: hair, skirt and bag trail behind, swing out of a curve, and take a moment to be still */
    const drag = (E.gain.x * 0.0035 + pace * 0.010) * quiet, side = (clamp(B.spin * speed, -6, 6) * 0.0036 + over * 0.006) * quiet, flop = sin(2 * turnOf) * pace * quiet;
    const loose = [hair[0].to(-side, dt), hair[1].to(-drag + flop * 0.003, dt)], hem = [skirt[0].to(-side * 0.6 - over * 0.004, dt), skirt[1].to(-drag * 0.5 - fore * 0.002, dt)], pull = [bag[0].to(-side * 9, dt), bag[1].to(drag * 9 + fore * 0.05, dt)];
    fig.hair.morphTargetInfluences[0] = loose[0]; fig.hair.morphTargetInfluences[1] = loose[1] > 0 ? loose[1] * 0.4 : loose[1];                                        // there is a back in the way
    if (fig.outfit.morphTargetInfluences) { const k = fig.outfit.morphTargetInfluences; k[0] = smooth((S1 - 0.1) / 0.8) * (1 - back); k[1] = hem[0] * (1 - S1); k[2] = hem[1] * (1 - S1); }

    /* legs: from the hip to wherever the shoe is */
    const over1 = smooth((edge - 0.14) / 0.14), hang = { bend: lerp(lerp(1.15, 0.16, over1), 0.14, legsUp), dir: lerp(lerp(0.80, 1.20, over1), 1.50, legsUp) };                     // how the legs hang: bent over the front edge of the seat, or nearly straight out where the seat is deep, as on the bench
    fig.legs.forEach((l, i) => {
      const f = feet[i], c = cos(B.yaw), n = sin(B.yaw), L = fig.hip - fig.ankle, hipX = l.s * fig.legX + shift * 0.012 + over * 0.007, hipY = fig.hip + bob * 0.9; let fx = f.x, fz = f.z, up = f.up;
      if (seat && sit) { const k = smooth((sit - 0.02 - i * 0.15) / 0.24), [hx, hz] = home(f, at.x, at.z, seat.yaw); fx = lerp(fx, hx, k); fz = lerp(fz, hz, k); up += sin(PI * k) * 0.035; }                     // the steps back, one foot and then the other
      const dx = fx - B.x, dz = fz - B.z; const yaw0 = wrap(f.yaw - B.yaw), x0 = (dx * c - dz * n) / S, z0 = (dx * n + dz * c) / S, y0 = (up + f.on - ground - height + jump) / S; let x, y, z, tip = f.tip, yaw = yaw0;
      const roll = () => { const reach = tip > 0 ? 0.078 : -0.05; y = y0 + abs(sin(tip) * reach); x = x0 + reach * (1 - cos(tip)) * sin(yaw); z = z0 + reach * (1 - cos(tip)) * cos(yaw); }; roll();                     // the heel lifts around the toe, so the toe stays on the ground
      l.joint.position.set(hipX, hipY, 0);
      if (seat && sit) {
        /* On a seat the leg decides where the shoe is, and not the other way round: it bends at the hip and the knee and is always as long as it is. A foot that cannot reach the ground hangs. */
        const k = smooth((S1 - i * 0.08) / 0.8), swing = sin(t * 1.7 * nature.energy + i * 2.6 + p) * 0.07 * nature.energy * quiet * smooth((sit - 0.9) / 0.1) * (1 - legsUp), far = legReach(hang.bend) * L; let dir = hang.dir + swing, droop = -(dir - hang.bend / 2) * 0.85;
        const low = (legsUp ? lerp(seat.step || 0, seat.y, legsUp) - height : (seat.step || 0) - (rests ? 0 : ground) - height) / S + fig.ankle - hipY, held = -cos(dir) * far < low; if (held) { dir = Math.acos(clamp(-low / far, -0.2, 1)); droop = 0; }                     // not into the floor: then the feet stand on it, a little further forward
        let ay = lerp(y + cos(tip) * fig.ankle - hipY, -cos(dir) * far, k), az = lerp(z + sin(tip) * fig.ankle, sin(dir) * far, k); const d = hypot(ay, az), m = min(1, L * 0.9995 / d); ay *= m; az *= m;
        x = lerp(x, hipX + l.s * 0.010, k); tip = lerp(tip, droop, k); yaw = lerp(yaw, l.s * lerp(0.10, 0.26, legsUp), k); l.shoe.rotation.set(tip, yaw, 0, 'YXZ'); l.shoe.position.set(x, hipY + ay - cos(tip) * fig.ankle, az - sin(tip) * fig.ankle);
        l.fold(legBend(d * m / L), atan2(az, -ay), x - hipX); l.joint.quaternion.identity(); l.joint.scale.y = 1; return;
      }
      /* Standing and walking: the leg is always as long as it is. Where the shoe is nearer than that the knee gives; where it is further the heel comes up, and what is still missing keeps the foot off the ground a moment longer. */
      const ankle = () => { l.shoe.position.set(x, y, z); l.shoe.rotation.set(tip, yaw, 0, 'YXZ'); return v.set(0, fig.ankle, 0).applyEuler(l.shoe.rotation).add(l.shoe.position).sub(l.joint.position).length(); };
      let len = ankle(); if (z0 < 0) for (let n = 0; n < 8 && len > L && tip < 0.95; n++) { tip = max(tip, 0) + 0.10; roll(); len = ankle(); }
      if (len > L) { l.shoe.position.addScaledVector(v, L / len - 1); len = L; }
      const bend = Math.round(legBend(len / L) * 50) / 50; if (bend > 0.04) l.fold(bend, 0, 0); else l.fold();
      l.joint.quaternion.setFromUnitVectors(DOWN, v.normalize()); q.setFromAxisAngle(u.set(0, 1, 0), yaw * 0.6); l.joint.quaternion.multiply(q); l.joint.scale.y = 1;
    });

    /* where to look: the eyes go first, the head follows, the rest is a slow wander */
    if (t > glance.next) { const back = rng() < 0.4, k = A.look * quiet; glance.next = t + between(1.2, 4.0); glance.tx = back ? 0 : between(-1, 1) * k; glance.ty = back ? 0 : between(-0.6, 0.7) * k; }
    const gaze = down > 0.3 ? null : M.look || (seat?.look && turn > 0.9 ? seat.look : null); let yaw = glance.tx * 0.10, pitch = -glance.ty * 0.05, ex, ey;
    const h = 0.872 * S + height + ground;
    if (gaze) {
      const dx = gaze.x - B.x, dz = gaze.z - B.z, off = wrap(atan2(dx, dz) - B.yaw - lead), up = atan2(gaze.y - h, max(0.35, hypot(dx, dz)));
      yaw = abs(off) > 2.3 ? 0 : clamp(off, -0.72, 0.72); if (M.front !== null) { const seen = wrap(B.yaw - M.front); yaw = clamp(yaw, min(0, -1.2 - seen), max(0, 1.2 - seen)); } pitch = -clamp(up, -0.36, 0.42);
      ex = clamp((off - E.yaw.x) * 0.022, -0.0118, 0.0118); ey = clamp((up + E.pitch.x) * 0.018, -0.0085, 0.0085); if (abs(off) > 2.3) ex = 0;
      ex += glance.tx * 0.0016; ey += glance.ty * 0.0012;                                                                              // even a steady gaze is never quite still
    } else { ex = glance.tx * 0.0085; ey = glance.ty * 0.0065; }
    if (down) { yaw = lerp(yaw, glance.tx * 0.03, back); pitch *= 1 - back; }
    if (!gaze && !sit) yaw = clamp(yaw * idle + clamp(B.ahead * 0.55, -0.55, 0.55) * quiet, -0.7, 0.7);                                                     // they look where they are about to go
    const slow = (calm ? 0.75 : 0.42 / sqrt(nature.energy)) * (gaze ? 1 : lerp(1, 0.5, min(1, abs(B.ahead) * 2))), quick = 1 - exp(-dt * 17);
    E.yaw.to(yaw, slow, dt); E.pitch.to(pitch, slow, dt); E.tilt.to(M.tilt + face.tilt, 0.4, dt); E.nod.to(M.nod + face.nod, 0.4, dt);
    M.eyes.x += (ex - M.eyes.x) * quick; M.eyes.y += (ey - M.eyes.y) * quick;
    fig.head.rotation.set(E.pitch.x + E.nod.x - lean * 0.35 - breath * 0.006, E.yaw.x - twist, E.tilt.x - roll * 0.75 + sway * -0.012 * idle * quiet, 'YXZ');
    fig.head.position.set(0, fig.headY + breath * 0.0035 - max(0, E.pitch.x) * 0.02, E.pitch.x * 0.05);

    /* arms: swinging against the legs, or doing what they were asked */
    fig.root.updateMatrixWorld(true);
    arms.forEach((a, i) => {
      const want = down > 0.35 ? SIDES : M.arms[i] || (a.bag && M.seat ? (!seat?.swivel || !turn ? LAP : turn > 0.75 && stands ? stands : CARRY) : hands && M.seat && turn > 0.75 ? hands[i] : rests && M.seat && sit > 0.55 ? KNEES : null), stiff = a.bag ? 0.45 : 1;
      const swing = (sit ? 0 : (i ? -1 : 1) * cos(2 * PI * (now - (sw - 0.5) / 2 - 0.035)) * -pace * 0.112 * nature.swing * stiff * quiet), k = a.w.to(want ? 1 : 0, want ? 0.34 : 0.42, dt);
      e.set(swing + sin(t * 0.83 + p + i * 1.9) * 0.028 * quiet - jump * 2.2, 0, a.s * (breath * 0.018 * quiet + 0.012 + jump * 4.5 - pace * 0.06)); q.setFromEuler(e).multiply(a.rest);
      if (want) {
        if (want.hold) { v.copy(want.hold); fig.chest.worldToLocal(v).sub(a.joint.position); const len = v.length(); a.stretch += (clamp(len / 0.271, 0.8, want.most || 1.3) - a.stretch) * (1 - exp(-dt * 14)); u.copy(v).divideScalar(len || 1); } else {
          const [out, up, fore] = want.dir, w = want.wave ? sin(t * want.wave * 2 * PI) * 0.30 * (calm ? 0.5 : 1) : 0;
          u.set(out * cos(w) - up * sin(w), up * cos(w) + out * sin(w), fore).normalize(); u.x *= a.s; a.stretch += ((want.stretch || 1) - a.stretch) * (1 - exp(-dt * 12));
        }
        if (a.last) a.dir.lerp(u, 1 - exp(-dt * (want.wave ? 30 : 13))).normalize(); else a.dir.copy(u);
        a.last = want;
      } else if (k < 0.01) { a.last = null; a.stretch = 1; }
      if (k > 0.002) { q2.setFromUnitVectors(DOWN, a.dir); q.slerp(q2, clamp(k, 0, 1)); }
      a.joint.quaternion.copy(q); a.joint.scale.y = lerp(1, a.stretch, clamp(k, 0, 1));
      if (a.bag) { a.bag.position.copy(a.hand).multiply(a.joint.scale).applyQuaternion(q).add(a.joint.position); a.bag.rotation.set(-lean + pull[1], 0, -roll + pull[0] + sway * 0.03 * quiet);
        if (down && seat.put) { const k2 = smooth(down / 0.42); v.set(seat.put[0], seat.put[1] + ground, seat.put[2]); a.bag.parent.worldToLocal(v); a.bag.position.lerp(v, k2); a.bag.position.y += sin(PI * k2) * 0.05; a.bag.parent.getWorldQuaternion(q2).invert(); a.bag.quaternion.slerp(q2, k2); } }          // set down beside the bed
    });
  };

  /* Where a shoulder is in the world, for two hands to meet. */
  M.shoulder = (i, out) => fig.chest.localToWorld(out.copy(fig.arms[i].joint.position));
  const crown = (fig.root.updateMatrixWorld(true), fig.root.worldToLocal(fig.head.getWorldPosition(new THREE.Vector3())).y);
  M.head = (out) => { out.set(B.x, fig.root.position.y + 0.872 * S, B.z); return down > 0.01 ? out.lerp(fig.head.localToWorld(u.set(0, 0.872 - crown, 0)), smooth(down / 0.3)) : out; };
  /* Where a hand is in the world. */
  M.hand = (i, out) => { const a = arms[i]; return fig.chest.localToWorld(out.copy(a.hand).multiply(a.joint.scale).applyQuaternion(a.joint.quaternion).add(a.joint.position)); };
  M.reset = () => { M.look = null; M.arms[0] = M.arms[1] = null; M.lean = M.nod = M.tilt = 0; };
  return M;
}
