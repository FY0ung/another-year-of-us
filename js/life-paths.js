// Finding the way: which ground can be stood on, a route around what cannot, and walking along it.
// Nothing here knows about the garden itself. Give createMap() the solid things of any room and it works there too.

const { min, max, abs, hypot, sin, cos, sqrt, exp, atan2, PI } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
export const wrap = (a) => atan2(sin(a), cos(a));
export const BODY = 0.36;                                     // how much room one figure needs around its middle
export const APART = 1.0;                                     // and how close two of them come without meaning to, where there is plenty of room

/* ── The map ──────────────────────────────────────────────────────────────── */
/* `solids` are circles { x, z, r } or boxes { x, z, w, d, ry }, with `h` for how tall they are and, if BODY is not right, their own `pad`.
   `radius` is the edge of the ground around `centre`, and `home` any point that can be stood on.
   `cell` is how finely the ground is looked at: smaller where the gaps are narrow. `apart` is how close two of them may pass. */
export function createMap({ radius, centre: [mx, mz] = [0, 0], solids, home, cell: CELL = 0.2, apart = APART }) {
  const N = Math.ceil((radius * 2) / CELL) + 1, atX = (i) => i * CELL - radius + mx, atZ = (j) => j * CELL - radius + mz, cell = (x, z) => clamp(Math.round((z - mz + radius) / CELL), 0, N - 1) * N + clamp(Math.round((x - mx + radius) / CELL), 0, N - 1);
  const gap = (s, x, z) => {
    const dx = x - s.x, dz = z - s.z; if (s.r !== undefined) return hypot(dx, dz) - s.r;
    const c = cos(s.ry || 0), n = sin(s.ry || 0), u = abs(dx * c - dz * n) - s.w / 2, v = abs(dx * n + dz * c) - s.d / 2;
    return u > 0 && v > 0 ? hypot(u, v) : max(u, v);
  };
  /* How much room is left at a point: above 0 can be stood on. `other` is someone to keep away from: { x, z, r }. */
  const room = (x, z, other = null) => {
    let d = radius - hypot(x - mx, z - mz);
    for (const s of solids) d = min(d, gap(s, x, z) - (s.pad ?? BODY));
    return other ? min(d, hypot(x - other.x, z - other.z) - other.r) : d;
  };
  /* Everything solid within `reach` of a point, as { d: how much room is left, x, z: the way out of it, small: whether it is easily walked around }. The edge of the ground is one of them. */
  function walls(px, pz, reach) {
    const out = [], e = 0.004, r = hypot(px - mx, pz - mz); if (radius - r < reach) out.push({ d: radius - r, x: (mx - px) / r, z: (mz - pz) / r });
    for (const s of solids) {
      const d = gap(s, px, pz) - (s.pad ?? BODY); if (d > reach) continue;
      const x = gap(s, px + e, pz) - gap(s, px - e, pz), z = gap(s, px, pz + e) - gap(s, px, pz - e), l = hypot(x, z); if (l) out.push({ d, x: x / l, z: z / l, small: s.r <= 0.6 });
    }
    return out;
  }
  const space = new Float32Array(N * N), reach = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) space[j * N + i] = room(atX(i), atZ(j));
  { // only ground that joins up with home counts: nobody is sent somewhere they cannot get to
    const todo = [cell(home[0], home[1])]; reach[todo[0]] = 1;
    while (todo.length) { const k = todo.pop(), i = k % N, j = (k - i) / N; for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) { if (a < 0 || b < 0 || a >= N || b >= N) continue; const q = b * N + a; if (!reach[q] && space[q] > 0) { reach[q] = 1; todo.push(q); } } }
  }
  const open = (k, other) => reach[k] && (!other || hypot(atX(k % N) - other.x, atZ((k / N) | 0) - other.z) > other.r);
  /* The closest place to stand, and how far it is from what was asked for. */
  function nearest(x, z, other = null) {
    if (room(x, z, other) > 0 && reach[cell(x, z)]) return { x, z, off: 0 };
    let best = -1, off = Infinity;
    for (let k = 0; k < N * N; k++) { if (!open(k, other)) continue; const d = hypot(atX(k % N) - x, atZ((k / N) | 0) - z); if (d < off) { off = d; best = k; } }
    return best < 0 ? null : { x: atX(best % N), z: atZ((best / N) | 0), off };
  }
  const clear = (ax, az, bx, bz, other) => { const n = Math.ceil(hypot(bx - ax, bz - az) / 0.09); for (let i = 0; i <= n; i++) if (room(ax + (bx - ax) * i / n, az + (bz - az) * i / n, other) <= 0) return false; return true; };

  const cost = new Float32Array(N * N), from = new Int32Array(N * N), heap = [], AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  const push = (f, k) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
  /* A way from one point to another as a few straight pieces, or null. */
  function route(a, b, other = null) {
    const s = nearest(a.x, a.z, other), e = nearest(b.x, b.z, other); if (!s || !e) return null;
    if (clear(s.x, s.z, e.x, e.z, other)) return [{ x: e.x, z: e.z }];
    const S = cell(s.x, s.z), E = cell(e.x, e.z), ex = E % N, ez = (E / N) | 0;
    cost.fill(Infinity); from.fill(-1); heap.length = 0; cost[S] = 0; push(0, S);
    while (heap.length) {
      const [, k] = pop(); if (k === E) break;
      const i = k % N, j = (k / N) | 0;
      for (const [dx, dz, len] of AROUND) {
        const x = i + dx, z = j + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue;
        const q = z * N + x; if (q !== E && !open(q, other)) continue;
        if (dx && dz && (!open(j * N + x, other) || !open(z * N + i, other))) continue;                       // no cutting corners
        const c = cost[k] + len * (1 + max(0, 0.3 - space[q]) * 2.5);                                        // a little further round rather than brushing past
        if (c < cost[q]) { cost[q] = c; from[q] = k; push(c + hypot(x - ex, z - ez), q); }
      }
    }
    if (from[E] < 0) return null;
    const way = [{ x: e.x, z: e.z }]; for (let k = from[E]; k >= 0 && k !== S; k = from[k]) way.unshift({ x: atX(k % N), z: atZ((k / N) | 0) });
    const out = []; let here = s, i = 0;
    while (i < way.length) { let j = way.length - 1; while (j > i && !clear(here.x, here.z, way[j].x, way[j].z, other)) j--; out.push(here = way[j]); i = j + 1; }
    return out;
  }
  /* What a line of sight meets first on its way down to the ground: null if the ground itself. `eye` and `dir` are { x, y, z }. */
  function inTheWay(eye, dir) {
    if (dir.y >= 0) return null;
    for (let y = 3.2; y > 0; y -= 0.06) { const t = (y - eye.y) / dir.y; if (t < 0) continue; const x = eye.x + dir.x * t, z = eye.z + dir.z * t; for (const s of solids) if (s.h > y && gap(s, x, z) < 0) return { ...s, hit: [x, z] }; }
    return null;
  }
  return { radius, centre: [mx, mz], apart, solids, room, walls, nearest, route, clear, inTheWay };
}

/* ── Walking ──────────────────────────────────────────────────────────────── */
/* Moves one body along a route, or the way it is steered by hand. It always goes the way it faces, so a change of direction is a curve: it keeps walking while it turns, slower the sharper the turn.
   Along a route it looks a little way ahead instead of at the next corner, which rounds the corners off. Speed and turning both build up and ease off; neither ever jumps.
   `other` is the other body, or null while they are somewhere else. `W.map` can be exchanged for another room's. */
const EASE = 0.18;                                            // how many seconds before touching something they start to slow down
const FEEL = {                                                // acc, dec: metres per second, per second. eager: how hard they go for the speed they want. ready: how fast a push builds up. whirl: how fast a turn does
  way: { acc: 2.5, dec: 3.0, eager: 5.5, ready: 13, whirl: 17, keen: 5.5 },
  hand: { acc: 6.5, dec: 7.0, eager: 15, ready: 42, whirl: 75, keen: 11 },
};
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export function createWalker(body, map, nature, other) {
  const W = { map, way: null, hand: null, speed: 0, face: null, busy: false, arrived: false, goal: null };
  let still = 0, tries = 0, waited = 0, sinceRetry = 9, plan = null, quick = false, held = false, side = 0, push = 0, start = null;
  const avoid = () => { const o = other(), r = W.map.apart; return o && { x: o.x, z: o.z, r: min(r, max(0.3, hypot(o.x - body.x, o.z - body.z) - 0.04), plan?.close ? 0.5 : r) }; };
  const begin = (way) => { W.way = way; W.goal = way[way.length - 1]; start = { x: body.x, z: body.z }; };

  /* Set off. `close`: someone is being walked up to, so there is no need to keep a distance. `face`: how they want to stand once they are there; with enough room they come in that way, rather than turning on the spot afterwards.
     Returns false if there is no way. */
  W.go = (x, z, { hurry = false, face = null, close = false } = {}) => {
    plan = { x, z, hurry, face, close }; const way = (face !== null && swing(x, z, face)) || W.map.route(body, { x, z }, avoid());
    if (!way) { W.stop(); return false; }
    Object.assign(W, { hand: null, face, busy: true, arrived: false }); begin(way); still = tries = waited = 0; sinceRetry = 9; quick = false;
    return true;
  };
  /* A way that ends in the direction they want to face, if that is no detour. */
  function swing(x, z, face) {
    const dx = x - body.x, dz = z - body.z, d = hypot(dx, dz), off = abs(wrap(atan2(dx, dz) - face)); if (d < 0.8 || off < 0.25 || off > 1.75) return null;
    for (const back of [0.6, 0.42]) {
      if (d < back * 1.7) continue; const a = { x: x - sin(face) * back, z: z - cos(face) * back };
      if (W.map.room(a.x, a.z, avoid()) < 0.04 || !W.map.clear(a.x, a.z, x, z, avoid())) continue;
      const way = W.map.route(body, a, avoid()); if (way) return [...way, { x, z }];
    }
    return null;
  }
  /* Through these points one after the other, whatever the map says: for doorways and stairs. They keep behind the other one, if that one is ahead. `on`: they will be going further, so they do not stop at the end. */
  W.follow = (way, { hurry = false, on = false } = {}) => { const e = way[way.length - 1]; plan = { ...e, hurry, close: true, loose: true, on }; Object.assign(W, { hand: null, face: null, busy: true, arrived: false }); begin(way.slice()); waited = 0; quick = false; };
  /* Walk in this direction, whatever its length, until told otherwise. It takes over from any route. */
  W.steer = (x, z, hurry) => { const l = hypot(x, z); if (!W.hand) { W.stop(); plan = null; held = false; side = 0; } Object.assign(W, { hand: { x: x / l, z: z / l, hurry }, busy: true }); quick = true; };
  W.turn = (yaw) => { W.way = W.hand = null; W.face = yaw; W.busy = true; W.goal = null; };
  /* Stops where they are, easing off over the next step. */
  W.stop = () => { W.way = W.hand = null; W.face = null; W.busy = false; W.goal = null; };
  /* Already walking, when they come into view. */
  W.carry = (speed) => { W.speed = speed; push = 0; };

  /* How much of their speed is left while they still have to turn this far. From a stand they turn first; on the move they walk through it. */
  const through = (off, floor) => 1 - (1 - floor) * smooth(0.35, 1.55, off) - floor * smooth(1.7, 2.7, off);
  /* No faster than there is room the way they are facing. */
  const roomAhead = (near) => { let most = Infinity; for (const w of near) { const into = -(sin(body.yaw) * w.x + cos(body.yaw) * w.z); if (into > 0.15) most = min(most, (max(0, w.d) + 0.015) / EASE / into); } return most; };

  /* Where the hand wants to go, less whatever part of it runs into something: they slow down in front of a wall and walk along it, rather than against it.
     Something small, or the other one, is walked around even when it is straight ahead. */
  function steered() {
    const H = W.hand, cruise = H.hurry ? nature.hurry : nature.walk, o = other(), near = W.map.walls(body.x, body.z, cruise * EASE + 0.05);
    if (o) { const dx = body.x - o.x, dz = body.z - o.z, l = hypot(dx, dz) || 1; const gap = l - W.map.apart + 0.06; if (gap < cruise * EASE + 0.05) near.push({ d: gap, x: dx / l, z: dz / l, small: true }); }
    let x = H.x * cruise, z = H.z * cruise, round = false;
    for (const w of near) {
      if (!w.small || -(H.x * w.x + H.z * w.z) < 0.35) continue; round = true;
      const tx = -w.z, tz = w.x, along = H.x * tx + H.z * tz, open = (k) => W.map.room(body.x + tx * k, body.z + tz * k);
      if (abs(along) > 0.3 || !side) side = abs(along) > 0.12 ? (along > 0 ? 1 : -1) : open(0.7) > open(-0.7) ? 1 : -1;          // the nearer way round, and then no changing of mind
      const more = (side * max(abs(along), 0.65) - along) * cruise * clamp(1 - w.d / (cruise * EASE), 0, 1); x += tx * more; z += tz * more;
    }
    if (!round) side = 0;
    const over = (w) => -max(0, w.d) / EASE - (x * w.x + z * w.z);
    for (let i = 0; i < 5; i++) for (const w of near) { const k = over(w); if (k > 0) { x += w.x * k; z += w.z * k; } }
    if (near.some((w) => over(w) > 0.06)) x = z = 0;                                                      // in a corner
    const speed = hypot(x, z); held = speed < cruise * (held ? 0.32 : 0.22);                              // nothing left worth walking for: stand, facing it
    const aim = held ? atan2(H.x, H.z) : atan2(x, z), off = abs(wrap(aim - body.yaw)), want = held ? 0 : speed * through(off, 0.55 * clamp(W.speed / cruise, 0.2, 1)), most = roomAhead(near);
    W.speed = min(W.speed, most); return [aim, min(want, most)];
  }

  /* The point on the route they have their eye on: `reach` further along than where they are now, and not hidden behind a corner. */
  function carrot(reach) {
    const a = start, b = W.way[0], lx = b.x - a.x, lz = b.z - a.z, l2 = lx * lx + lz * lz || 1e-6, k = clamp(((body.x - a.x) * lx + (body.z - a.z) * lz) / l2, 0, 1);
    const near = { x: a.x + lx * k, z: a.z + lz * k };
    for (let r = reach; r > 0.12; r *= 0.66) {
      let at = near, left = r, i = 0; while (i < W.way.length) { const q = W.way[i], d = hypot(q.x - at.x, q.z - at.z); if (d >= left) { at = { x: at.x + (q.x - at.x) / d * left, z: at.z + (q.z - at.z) / d * left }; break; } left -= d; at = q; i++; }
      if (plan.loose || W.map.room(body.x, body.z) < 0.02 || W.map.clear(body.x, body.z, at.x, at.z)) return at;
    }
    return b;
  }

  W.update = (dt) => {
    dt = clamp(dt, 1e-4, 0.05);
    let want = 0, aim = null, left = 0;
    if (W.hand) [aim, want] = steered();
    if (W.way) {
      const next = () => { start = W.way.shift(); };
      const from = (a, b) => { const lx = b.x - a.x, lz = b.z - a.z, k = ((body.x - a.x) * lx + (body.z - a.z) * lz) / (lx * lx + lz * lz || 1e-6), c = clamp(k, 0, 1); return { k, d: hypot(a.x + lx * c - body.x, a.z + lz * c - body.z) }; };
      while (W.way.length > 1) {                                                // a corner is behind them once they are level with it, close by with the next piece in sight, or already walking along the next piece
        const p = W.way[0], q = W.way[1], here = from(start, p), then = from(p, q), d = hypot(p.x - body.x, p.z - body.z), sees = () => plan.loose || W.map.clear(body.x, body.z, q.x, q.z);
        if (d < 0.1 || (here.k >= 1 && d < 0.5) || (then.k > 0 && then.d <= here.d) || (d < 0.34 && sees())) next(); else break;
      }
      const p = W.way[0], e = W.way[W.way.length - 1]; left = hypot(p.x - body.x, p.z - body.z);
      for (let i = 1; i < W.way.length; i++) left += hypot(W.way[i].x - W.way[i - 1].x, W.way[i].z - W.way[i - 1].z);
      const past = W.way.length === 1 && left < 0.16 && (e.x - body.x) * sin(body.yaw) + (e.z - body.z) * cos(body.yaw) < 0;
      if (left < (plan.on ? 0.22 : 0.035) || past) { W.way = null; W.arrived = true; if (W.face === null) W.busy = false; } else {
        const cruise = plan.hurry ? nature.hurry : nature.walk, q = carrot(plan.loose ? 0.34 : clamp(0.38 + W.speed * 0.36, 0.38, 0.9));
        aim = atan2(q.x - body.x, q.z - body.z); const off = abs(wrap(aim - body.yaw));
        want = cruise * through(off, 0.42); if (!plan.on) { const l = max(0, left - 0.025 - W.speed * 0.07); want = min(want, sqrt(2 * 1.35 * l), l * 4.2 + 0.05); }
        if (off > 0.5) want = min(want, nature.turn * 0.8 * hypot(q.x - body.x, q.z - body.z) / (2 * sin(min(off, PI / 2))));          // never so fast that they would circle around it
        const o = other();
        if (plan.loose) { const dx = o ? o.x - body.x : 0, dz = o ? o.z - body.z : 0, d = hypot(dx, dz); if (o && (dx * sin(aim) + dz * cos(aim)) > d * 0.5) want *= clamp((d - (o.speed > 0.05 ? 0.95 : 0.78)) / 0.35, 0, 1); }
        else if (off > 0.25) want = min(want, max(0.12, roomAhead(W.map.walls(body.x, body.z, W.speed * EASE + 0.05))));
        // the other one is right ahead: wait for them to pass, then go round
        if (o && !plan.close) {
          const dx = o.x - body.x, dz = o.z - body.z, d = hypot(dx, dz), ahead = (dx * sin(aim) + dz * cos(aim)) / (d || 1);           // in the way of where this one is going, whichever way they are facing
          sinceRetry += dt;
          if (d < 1.35 && ahead > 0.6 && left > d * 0.6) { if (o.speed > 0.1 && waited < 1.4) { waited += dt; want *= clamp((d - 0.95) / 0.4, 0, 1); } else if (d < 1.12 && sinceRetry > 0.8) { waited = 0; retry(); } } else waited = 0;                 // nobody in the way any more: standing still is a reason to think again
        }
      }
    }
    if (!W.way && W.busy && W.face !== null) { aim = W.face; if (abs(wrap(aim - body.yaw)) < 0.03 && abs(body.spin) < 0.25) { W.face = null; W.busy = false; aim = null; } }

    // turning: it builds up, and eases off early enough to end where it should
    const feel = quick ? FEEL.hand : FEEL.way, most = nature.turn * (W.hand ? 1.8 : 1), err = aim === null ? 0 : wrap(aim - body.yaw);
    const rate = Math.sign(err) * min(most, abs(err) * feel.keen, sqrt(1.1 * feel.whirl * abs(err))), snap = feel.whirl * dt;
    body.ahead = err; body.spin += clamp((rate - body.spin) * (1 - exp(-dt * (quick ? 34 : 24))), -snap, snap); body.yaw = wrap(body.yaw + body.spin * dt);
    // going: the same
    push += (clamp((want - W.speed) * feel.eager, -feel.dec, feel.acc) - push) * (1 - exp(-dt * feel.ready)); W.speed = max(0, W.speed + push * dt);
    if (W.speed < 0.012 && !want) W.speed = push = 0;
    const px = body.x, pz = body.z;
    if (W.speed) {
      let x = px + sin(body.yaw) * W.speed * dt, z = pz + cos(body.yaw) * W.speed * dt, r = plan?.loose ? 1 : W.map.room(x, z);                   // led through a doorway: until they are sent somewhere else
      const was = W.map.room(px, pz);
      if (r < 0 && r < was) {                                                      // slide along the edge instead of through it. Someone who is inside it already is let out gently, not thrown out
        const e = 0.03, gx = W.map.room(x + e, z) - W.map.room(x - e, z), gz = W.map.room(x, z + e) - W.map.room(x, z - e), g = hypot(gx, gz) || 1, out = min(-r, min(0, was) - r + 0.5 * dt);
        x += gx / g * out; z += gz / g * out;
      }
      const o = other();
      if (o) { const d = hypot(x - o.x, z - o.z), least = min(plan?.close ? 0.84 : 0.92, W.map.apart - 0.06); if (d < least && d < hypot(px - o.x, pz - o.z)) { x = o.x + (x - o.x) / d * hypot(px - o.x, pz - o.z); z = o.z + (z - o.z) / d * hypot(px - o.x, pz - o.z); } }
      body.x = x; body.z = z;
    }
    body.vx = (body.x - px) / dt; body.vz = (body.z - pz) / dt; body.speed = hypot(body.vx, body.vz);
    // not getting anywhere: think again, and after a few tries let it be
    if (W.way && !plan.loose && body.speed < 0.05 && abs(body.spin) < 0.3 && !waited) { if ((still += dt) > 0.7) retry(); } else still = 0;
  };
  function retry() {
    still = sinceRetry = 0; const way = ++tries > 4 ? null : W.map.route(body, plan, avoid());
    if (way) begin(way); else W.stop();
  }
  return W;
}
