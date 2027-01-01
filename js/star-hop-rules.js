// Star Hop, the game on the computer in the gaming room: its level and its rules. No pictures in here, so a whole game can also be played without a screen.
// js/star-hop.js draws it, js/arcade.js connects it with the room.
// Measures are those of the house: whoever plays is 1.62 tall. x is to the right, y up, and -z further into the level, away from the viewer.
const { sin, cos, PI, hypot, max, min, atan2, sign } = Math;
const clamp = (v, a, b) => min(b, max(a, v));

/* How it feels to run and jump. `late`: how long after the edge a jump still counts. `early`: how long before landing one may be asked for. `cut`: letting go of the key early makes a smaller jump. */
export const FEEL = { run: 3.1, ground: 22, air: 11, jump: 7.0, rise: 17, cut: 2.3, fall: 23, most: 13, late: 0.13, early: 0.15, bounce: 10.4, body: 0.27, tall: 1.5, ledge: 0.2, lip: 0.12 };

/* Every platform is round: its middle, how high its top is, its radius. `move`: how far it goes to either side, and how many seconds there and back take.
   isle: clay with flowers · cloud · planet · spring: a cloud that throws you up. `check`: coming back after a fall happens here. */
export const LEVEL = {
  start: [0, 1.1],
  platforms: [
    { id: 'home', kind: 'isle', x: 0, y: 0, z: 0, r: 2.3, check: [0, 0.7] },
    { id: 'c1', kind: 'cloud', x: 0.2, y: 0.3, z: -3.9, r: 0.98 },
    { id: 'c2', kind: 'cloud', x: -1.6, y: 0.75, z: -6.1, r: 0.92 },
    { id: 'p1', kind: 'planet', x: 0.5, y: 1.2, z: -8.1, r: 0.95 },
    { id: 'meadow', kind: 'isle', x: 0.3, y: 1.4, z: -11.7, r: 2.1, check: [0.1, 1.35] },
    { id: 'ferry', kind: 'cloud', x: 0.5, y: 1.7, z: -15.3, r: 1.0, move: { x: 1.9, every: 6.4 } },
    { id: 'p2', kind: 'planet', x: 1.9, y: 2.2, z: -18.0, r: 0.9 },
    { id: 'lift', kind: 'cloud', x: -0.4, y: 2.75, z: -19.8, r: 0.9, move: { y: 0.6, every: 5.2 } },
    { id: 'garden', kind: 'isle', x: -1.2, y: 3.2, z: -23.1, r: 2.2, check: [0.25, 1.75] },
    { id: 'spring', kind: 'spring', x: -1.0, y: 3.2, z: -26.5, r: 0.95 },
    { id: 'c3', kind: 'cloud', x: 0.9, y: 5.0, z: -28.3, r: 1.05 },
    { id: 'p3', kind: 'planet', x: -0.9, y: 5.2, z: -30.5, r: 0.9 },
    { id: 'wish', kind: 'isle', x: 0, y: 5.4, z: -34.3, r: 2.5, check: [0, 1.9] },
  ],
  // [platform it belongs to, x, height, z], all from the middle of its top
  stars: [['home', 1.15, 0.8, -1.1], ['c1', 0, 0.85, 0], ['c2', 0, 0.85, 0], ['p1', 0, 1.5, 0], ['meadow', -1.35, 0.8, -0.3], ['meadow', 1.3, 0.8, -0.7], ['ferry', 0, 0.9, 0], ['p2', 0, 0.85, 0], ['garden', -1.5, 0.8, 0.3], ['garden', 1.45, 0.8, -0.5], ['spring', 0, 2.5, 0], ['c3', 0, 0.85, 0]],
  // sleepy little moons that drift from side to side across an island
  moons: [{ on: 'meadow', x: 0, z: 0.1, reach: 1.45, every: 4.6, r: 0.33 }, { on: 'wish', x: 0, z: 1.05, reach: 1.5, every: 5.0, r: 0.33 }],
  // a candy arm that goes round, low enough to hop over
  arms: [{ on: 'garden', long: 1.28, every: 5.6, high: 0.24, post: 0.24 }],
  goal: { on: 'wish', x: 0, z: -0.9, r: 0.95 },
};

/* One game. `tell(what, more)` hears what happens: jump, land, spring, star, hit, fall, back, check, nearly, win. */
export function createRun(level = LEVEL, tell = () => {}) {
  const F = FEEL, platforms = level.platforms.map((p) => ({ ...p, at: { x: p.x, y: p.y, z: p.z }, dx: 0, dy: 0, dz: 0, deep: p.kind === 'isle' ? p.r * 0.9 : 0.55 })), by = Object.fromEntries(platforms.map((p) => [p.id, p]));
  const moons = level.moons.map((m) => ({ ...m, p: by[m.on], at: { x: 0, y: 0, z: 0 } })), arms = level.arms.map((a) => ({ ...a, p: by[a.on], turn: 0 }));
  const stars = level.stars.map(([on, x, y, z]) => ({ p: by[on], x, y, z, got: false })), goal = { ...level.goal, p: by[level.goal.on] };
  const body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: PI, spin: 0, ahead: 0, on: null };
  const R = { body, platforms, moons, arms, stars, goal, total: stars.length, count: 0, falls: 0, time: 0, won: false, check: platforms[0], clock: 0, below: null, get ready() { return R.count === R.total; } };
  let held = false, asked = 0, since = 9, stun = 0, safe = 0, told = 0;

  /* The world turns, with or without anyone in it. */
  function turn(h) {
    R.clock += h; const t = R.clock;
    for (const p of platforms) if (p.move) { const k = sin(t / p.move.every * 2 * PI), nx = p.x + (p.move.x || 0) * k, ny = p.y + (p.move.y || 0) * k, nz = p.z + (p.move.z || 0) * k; p.dx = nx - p.at.x; p.dy = ny - p.at.y; p.dz = nz - p.at.z; Object.assign(p.at, { x: nx, y: ny, z: nz }); }
    for (const m of moons) { const k = sin(t / m.every * 2 * PI); m.at.x = m.p.at.x + m.x + m.reach * k; m.at.y = m.p.at.y + m.r; m.at.z = m.p.at.z + m.z; }
    for (const a of arms) a.turn = (t / a.every * 2 * PI) % (2 * PI);
  }
  const put = (x, y, z) => Object.assign(body, { x, y, z, vx: 0, vy: 0, vz: 0, spin: 0, ahead: 0, on: null });
  /* From the beginning, falling gently on to the first island. */
  R.restart = () => { for (const s of stars) s.got = false; Object.assign(R, { count: 0, falls: 0, time: 0, won: false, check: platforms[0] }); held = false; asked = stun = safe = told = 0; since = 9; const [x, z] = level.start; put(platforms[0].at.x + x, platforms[0].at.y + 2.6, platforms[0].at.z + z); body.yaw = PI; R.below = platforms[0]; };
  R.press = () => { held = true; asked = F.early; }; R.release = () => { held = false; };
  const back = () => { const p = R.check, [x, z] = p.check; put(p.at.x + x, p.at.y + 2.4, p.at.z + z); body.yaw = PI; stun = 0; safe = 1.6; since = 9; asked = 0; tell('back'); };
  function knock(x, z) { if (safe > 0) return; const l = hypot(x, z) || 1; body.vx = x / l * 2.7; body.vz = z / l * 2.7; body.vy = 3.5; body.on = null; since = 9; stun = 0.38; safe = 1.3; asked = 0; tell('hit'); }

  function step(h, input) {
    const b = body; if (!R.won) R.time += h; safe = max(0, safe - h); stun = max(0, stun - h); asked = max(0, asked - h); since += h;
    if (b.on) { b.x += b.on.dx; b.y += b.on.dy; b.z += b.on.dz; }
    // running
    let side = stun || R.won ? 0 : input.side || 0, near = stun || R.won ? 0 : input.near || 0; const l = hypot(side, near); if (l > 1) { side /= l; near /= l; }
    const ax = side * F.run - b.vx, az = near * F.run - b.vz, far = hypot(ax, az), most = (b.on ? F.ground : stun ? 1.5 : F.air) * h, k = far > most ? most / far : 1; b.vx += ax * k; b.vz += az * k;
    const want = l > 0.05 ? atan2(side, near) : b.yaw, off = atan2(sin(want - b.yaw), cos(want - b.yaw)), go = clamp(off, -13 * h, 13 * h); b.ahead = off; b.yaw += go; b.spin = go / h;
    // jumping
    if (asked > 0 && !stun && !R.won && (b.on || since < F.late)) { b.vy = F.jump + max(0, b.on ? b.on.dy / h : 0); b.on = null; asked = 0; since = 9; tell('jump'); }
    const was = b.y; if (!b.on) { b.vy = max(-F.most, b.vy - (b.vy > 0 ? F.rise * (held || stun ? 1 : F.cut) : F.fall) * h); b.y += b.vy * h; } b.x += b.vx * h; b.z += b.vz * h;
    // what is under them, and what is beside them
    R.below = null; let high = -Infinity;
    for (const p of platforms) {
      const dx = b.x - p.at.x, dz = b.z - p.at.z, d = hypot(dx, dz), top = p.at.y;
      if (b.on === p) { if (d > p.r + F.lip) { b.on = null; b.vy = 0; since = 0; } else b.y = top; }
      else if (!b.on && b.vy <= 0 && d <= p.r + F.lip && was >= top - p.dy - F.ledge && b.y <= top) {
        const fell = -b.vy; b.y = top; if (p.kind === 'spring') { b.vy = F.bounce; since = 9; asked = 0; held = true; tell('spring', p); } else { b.on = p; b.vy = 0; tell('land', clamp((fell - 3) / 8, 0, 1)); if (p.check && p !== R.check && platforms.indexOf(p) > platforms.indexOf(R.check)) { R.check = p; tell('check', p); } }
      } else if (b.y < top - F.ledge && b.y + F.tall * 0.7 > top - p.deep && d < p.r + F.body) { const q = (p.r + F.body) / (d || 1); b.x = p.at.x + dx * q; b.z = p.at.z + dz * q; }
      if (d <= p.r + F.lip && top <= b.y + 0.05 && top > high) { high = top; R.below = p; }
    }
    // the things that are in the way
    for (const m of moons) { const dx = b.x - m.at.x, dz = b.z - m.at.z, d = hypot(dx, dz); if (d < m.r + F.body - 0.04 && b.y < m.at.y + m.r * 0.8 && b.y + F.tall > m.at.y - m.r) knock(dx || 0.1, dz); }
    for (const a of arms) {
      const dx = b.x - a.p.at.x, dz = b.z - a.p.at.z, d = hypot(dx, dz), low = b.y - a.p.at.y; if (low < -0.3 || low > 1.1) continue;
      if (d < a.post + F.body) { const q = (a.post + F.body) / (d || 1); b.x = a.p.at.x + (d ? dx * q : q); b.z = a.p.at.z + dz * q; }
      const ux = sin(a.turn), uz = cos(a.turn), along = clamp(dx * ux + dz * uz, 0, a.long), ox = dx - ux * along, oz = dz - uz * along; if (low < a.high + 0.1 && hypot(ox, oz) < 0.10 + F.body * 0.8) { const way = sign(uz * dx - ux * dz) || 1; knock(uz * way + dx * 0.35, -ux * way + dz * 0.35); }
    }
    for (const s of stars) if (!s.got && hypot(b.x - s.p.at.x - s.x, b.y + 0.75 - s.p.at.y - s.y, b.z - s.p.at.z - s.z) < 0.72) { s.got = true; R.count++; tell('star', s); if (R.ready) tell('ready'); }
    if (!R.won && b.on === goal.p && hypot(b.x - goal.p.at.x - goal.x, b.z - goal.p.at.z - goal.z) < goal.r) { if (R.ready) { R.won = true; b.vx = b.vz = 0; tell('win'); } else if (R.time - told > 4) { told = R.time; tell('nearly', R.total - R.count); } }
    if (b.y < (R.check.at.y - 4.2)) { R.falls++; tell('fall'); back(); }
  }
  /* `input`: { side, near }, each -1 to 1, or null while nobody is playing. */
  let rest = 0;
  R.update = (dt, input) => { rest = min(rest + dt, 0.1); const h = 1 / 120; while (rest >= h) { rest -= h; turn(h); if (input) step(h, input); } };
  turn(0); R.restart(); return R;
}
