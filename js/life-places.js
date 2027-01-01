// The garden and the rooms as the two of them know them: what is solid, which spots are worth walking to, and the doors between.
// To let them live in another room, describe it in roomPlaces() and give it a door on either side.

const { sin, cos, hypot, floor, min, PI } = Math, rad = (d) => d * PI / 180;

/* A few things that are built in js/house.js, js/gaming-room.js and js/kitchen.js and have to be known here as well.
   STEPS: how many rises there are between the two floors. GAMER: the gaming chair, in the measure of its room: where its axle stands, the way it is turned at rest and at the desk,
   how far in front of the axle someone sits, how far it is from there to the front edge of the seat, and how high the seat is. */
export const STEPS = 16, GAMER = { x: 0.42, z: -1.415, rest: -1.25, desk: PI, ahead: 0.17, edge: 0.13, seat: 0.34 };
/* BED: for two. They are 1.62 tall and their heads 1.03 wide, so each has 1.15 to lie in and there is room beyond the feet. `back`: where the headboard is, `hips`: how far up the bed they lie, `side`: how far from the middle.
   KITCHEN: half its width, its far wall, how far its side walls run, its ceiling, and where its middle is in the house; the island in its own measure, like the FRIDGE. ROSE_DOOR: the door to it, in the living room's left-hand wall. */
export const BED = { x: 1.6, back: -2.58, w: 2.3, l: 2.14, top: 0.33, hips: -1.2, side: 0.55 };
export const KITCHEN = { half: 2.7, back: -2.7, near: 5.4, h: 2.75, x: -6.5, z: 0.65, island: { x: 0, z: -0.42, w: 1.56, d: 0.74, h: 0.58 } }, FRIDGE = { x: -2.09, z: -2.31, w: 0.98, h: 1.9, d: 0.7 }, ROSE_DOOR = { z: -0.35, w: 1.29, h: 2.18 };

/* A place is { name, radius, centre, cell, apart, solids, home, spots, level, floor, doors }: radius, centre, cell, apart, solids and home are explained at createMap() in
   life-paths.js, `level` is the height of its floor and floor(x, z) the height at one point. A solid with a `spot` stands for that spot when it is tapped.
   Spots: { kind, x, z, … }. `kind` is what happens there (life.js, "Things to do"):
     flowers    stand beside (x, z) and admire it          reach: how far off to stand
     view       stand at (x, z) and look towards `look`     telescope, door, admire
     bench      sit side by side                            seats: [{ x, y, z, yaw, front: [x, z] }] in the order of the figures
     stroll     somewhere nice to end up
     together   side by side at (x, z), facing `yaw`
     seat       for one person, in a room: `of` is the piece of furniture, and the solid with that `spot` stands for it when it is tapped. x, z and `yaw`: where the hips are and which way they
                face; `y` the top of the seat; `edge` how far it is from the hips to its front edge, where the short legs bend over it; `step` how high whatever is under their feet is (0: the floor); front: [x, z] where to stand before sitting down, turned to `yaw` (there must be room there).
                If wanted: `look`, a point to watch; `hands`: [[x, y, z], [x, y, z]], where their right and left hand rest; `bag`, where a hand with a handbag goes instead, so that the bag stands on the desk; and `swivel: { x, z, yaw }` for a chair that turns once
                they sit: (x, z) is its axle and `yaw` where it turns to. `look` and `hands` are then as they are after the turn.
                `lie: { x, z, yaw }` is for a bed: once they sit on its edge they swing their legs up, lie down with the hips there, and go to sleep; `put` is where a handbag is set down meanwhile.
     fridge     stand at (x, z), turned to `yaw`, to open what is at `look`; the other one waits at `aside`, out of the picture

   Doors, by the id of the thing that is touched (js/doorways.js walks them through). Each is one side of a door or a stair; points are [x, z]:
     to      the place on the other side             back     the id of the same door seen from there
     ask     what the prompt says                    sound    door or stairs
     near    [a, b, r]: anywhere within r of the line from a to b the door can be used
     stand   where the first one waits for it, turned to `yaw`, and `wait`, where the second one can
     swing   [x, z, r]: the corner the door sweeps through on this side, to be kept clear. Left out if it opens away from here
     out     the way through, for the first and for the second
     from    where the two of them come from when they arrive here, `come` the way in, and `rest` where they end up, turned to the viewer or to `turn`   */
export function gardenPlaces(world, props) {
  const house = world.cottage.group;
  const local = (group, x, z, k = 1) => ({ x: group.position.x + k * (x * cos(group.rotation.y) + z * sin(group.rotation.y)), z: group.position.z + k * (-x * sin(group.rotation.y) + z * cos(group.rotation.y)) });
  const box = (group, x, z, w, d, h, more = {}) => ({ ...local(group, x, z), w, d, ry: group.rotation.y, h, ...more });
  const steps = house.localToWorld(world.cottage.steps.clone()), bench = props.bench, table = props.table, tele = props.telescope, launch = props.launch;
  const flowers = world.flowerbeds.filter(([x, z]) => hypot(x, z) < 8.4);

  const solids = [
    box(house, 0, -0.11, 5.5, 4.32, 5),                                                                             // the cottage
    ...[[-2.75, 0.337], [1.817, 2.75]].map(([a, b]) => box(house, (a + b) / 2, 2.94, b - a, 1.78, 1.2, { pad: 0.3 })),        // its porch, either side of the way to the door
    ...[[-3.4, 2.1], [-1.28, 2.42]].map(([x, z]) => ({ x, z, r: 0.36, h: 1.1 })),                                 // topiaries
    ...[[0.6, -2.62, 0.5], [0.52, -1.52, 0.42], [0.25, -0.48, 0.5], [-6.0, -2.7, 0.52], [-6.25, -1.55, 0.52]].map(([x, z, r]) => ({ x, z, r, h: 0.8 })),       // bushes
    box(table, 0, 0, 2.5, 1.35, 0.95), { ...local(table, -0.2, 1.08), r: 0.28, h: 0.55 },
    box(bench, 0, -0.08, 1.96, 0.86, 1.1, { spot: 'bench' }),
    { x: tele.position.x, z: tele.position.z, r: 0.66, h: 1.9, spot: 'telescope' }, { x: launch.position.x, z: launch.position.z, r: 1.45, h: 0.7 },
    ...[[1.75, 0.2], [5.8, 2.9], [-7.1, 3.0]].map(([x, z]) => ({ x, z, r: 0.13, h: 2.6 })),                         // the posts of the fairy lights
    ...[[-8.0, 1.5, 1.42], [-8.4, -5.0, 1.35], [-6.4, -7.4, 1.65], [-1.0, -8.6, 1.55], [2.4, -8.8, 1.25], [9.2, 0.6, 1.25], [8.1, -7.4, 1.35], [-9.0, 7.0, 1.2]].map(([x, z, r]) => ({ x, z, r, h: 3 })),       // trees, as wide as their lowest branches
    ...flowers.map(([x, z]) => ({ x, z, r: 0.5, h: 0, pad: 0.24 })),                                              // nobody treads on the flowers
  ];

  const seat = (x, y, z) => ({ ...local(bench, x, z), y, yaw: bench.rotation.y, front: Object.values(local(bench, x, 0.80)) });
  const spots = [
    ...flowers.map(([x, z]) => ({ kind: 'flowers', x, z, reach: 0.86 })),
    { kind: 'telescope', ...local(tele, -0.72, 0.80), look: world.skyward.clone().multiplyScalar(60).add(tele.position) },
    { kind: 'door', x: steps.x + 0.45, z: steps.z + 0.95, look: house.localToWorld(world.cottage.knock.clone()) },
    { kind: 'bench', ...local(bench, 0, 0.8), seats: [seat(-0.46, 0.585, 0.03), seat(0.46, 0.527, 0.05)] },
    ...[[0.0, 3.55], [-3.7, 4.3], [2.6, 3.9], [3.7, 5.6], [0.6, 6.1], [6.6, 1.9], [4.3, -1.6], [2.6, -2.6], [-3.4, 5.6], [-5.6, 6.2], [6.8, 4.8]].map(([x, z]) => ({ kind: 'stroll', x, z })),
    ...[[-2.2, 5.1, 18], [-0.2, 3.55, 12], [3.3, 5.0, 16], [0.8, 5.7, 14]].map(([x, z, yaw]) => ({ kind: 'together', x, z, yaw: rad(yaw) })),
  ];
  /* The front door, from outside. Points are written in the cottage's own measure, where the door is at x and the front wall at `wall`. */
  const { x: X, wall: W } = world.cottage.entry, k = house.scale.x, at = (x, z) => { const p = local(house, x * k, z * k); return [p.x, p.z]; };
  const doors = { cottage: {
    to: 'living', back: 'exit', ask: 'to enter', sound: 'door', near: [at(X, W + 0.3), at(X, 3.05), 0.62], stand: at(X, W + 0.52), yaw: house.rotation.y + PI, wait: [at(X + 0.05, 3.98)],
    out: [[at(X, W), at(X, 1.25), at(X - 0.26, 0.95)], [at(X, 2.6), at(X, W), at(X + 0.1, 1.3)]],
    from: [at(X, 0.95), at(0.26, 0.32)], come: [[at(X, W), at(X, 2.75)], [at(X - 0.12, 0.95), at(X, W), at(X, 2.75)]], rest: [at(X - 0.2, 5.15), at(X + 0.75, 4.95)], turn: house.rotation.y,          // facing away from the house
  } };
  const inverse = (x, z) => { const dx = x - house.position.x, dz = z - house.position.z, c = cos(house.rotation.y), n = sin(house.rotation.y); return [(dx * c - dz * n) / k, (dx * n + dz * c) / k]; };
  return { name: 'world', radius: 8.6, solids, home: [-2.55, 5.0], spots, doors, level: 0, floor(x, z) { const [u, v] = inverse(x, z); return v > 3.87 || v < -1 || u < -2.3 || u > 2.3 ? 0 : world.cottage.tread(u, v) * k; } };
}

/* The three rooms of js/house.js, in the measure of that scene. Each ends, towards the viewer, where the floor leaves the picture. */
export function roomPlaces() {
  const LOW = 0.25, CELL = 0.08, rnd = (x, z, r, h = 0.8, pad) => ({ x, z, r, h, ...(pad && { pad }) }), from = (x0, x1, z0, z1, h = 3) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, h });
  const walls = (x0, x1, z0, z1) => [from(x0 - 2, x0, z0 - 2, z1 + 2), from(x1, x1 + 2, z0 - 2, z1 + 2), from(x0 - 2, x1 + 2, z0 - 2, z0), from(x0 - 2, x1 + 2, z1, z1 + 2, 0)];
  const look = (x, y, z) => ({ x, y, z }), admire = (x, z, p) => ({ kind: 'admire', x, z, look: p }), stroll = (list) => list.map(([x, z]) => ({ kind: 'stroll', x, z })), together = (list) => list.map(([x, z, yaw = 0]) => ({ kind: 'together', x, z, yaw }));
  const UP = 3, flat = (y) => () => y, stairs = (x) => min(STEPS, floor((x + 3.35) / (2.9 / (STEPS - 1))) + 1) * UP / STEPS + 0.018;

  const living = { name: 'living', indoors: true, level: 0, floor: flat(0), radius: 5, cell: CELL, apart: 0.84, centre: [0, -0.7], home: [2.2, -1.1],
    solids: [
      ...walls(-3.54, 3.54, -2.62, 1.34), from(-3.6, -0.43, -2.7, -1.62), { ...from(-0.38, 1.96, -2.7, -1.7, 0.8), pad: LOW, spot: 'sofa' }, rnd(-0.48, -1.32, 0.22, 0.9, LOW),              // the stairs, the sofa and the lamp between it and the armchair
      rnd(0.685, -0.58, 0.5, 0.4, LOW), rnd(1.035, -0.58, 0.5, 0.4, LOW), { x: -1.19, z: -0.47, w: 1.1, d: 0.94, ry: 1.12, h: 0.8, pad: LOW, spot: 'armchair' }, rnd(-1.45, 0.3, 0.2, 0.3, LOW), rnd(2.42, 0.06, 0.34, 0.25, LOW),      // table, armchair, books, pouf
      rnd(3.2, 0.4, 0.4, 1.2), rnd(3.05, 1.12, 0.24, 0.35), from(-3.6, -3.02, 0.72, 2.3, 0.9),                     // plant, basket, cabinet
    ],
    spots: [
      admire(0.05, -1.25, look(-0.08, 1.74, -2.67)), admire(-2.0, -1.15, look(-1.3, 1.0, -1.7)), admire(-2.5, 0.95, look(-3.33, 0.95, 1.3)), admire(2.25, -1.1, look(1.06, 1.7, -2.7)),
      { kind: 'seat', of: 'sofa', x: 0.24, z: -1.87, y: 0.225, edge: 0.13, step: 0, yaw: 0, front: [0.24, -1.42] }, { kind: 'seat', of: 'sofa', x: 1.34, z: -1.87, y: 0.225, edge: 0.13, step: 0, yaw: 0, front: [1.34, -1.42] },
      { kind: 'seat', of: 'armchair', x: -0.927, z: -0.346, y: 0.225, edge: 0.13, step: 0, yaw: 1.12, front: [-0.52, -0.15] },
      ...stroll([[0.5, 0.5], [-0.4, 0.7], [-2.0, 0.35], [-1.9, 0.85], [1.5, 0.45]]), ...together([[0.5, 0.45], [-2.0, 0.85]]),
    ],
    doors: {
      exit: { to: 'world', back: 'cottage', ask: 'to go outside', sound: 'door', near: [[2.9, -1.2], [3.3, -1.24], 0.45], stand: [2.18, -1.26], yaw: PI / 2, wait: [[1.74, 0.1], [3.02, -0.42]], swing: [3.59, -1.97, 1.53],
        out: [[[3.0, -1.34], [4.1, -1.34]], [[2.4, -1.22], [3.2, -1.34]]], from: [[3.86, -1.34], [4.2, -0.4]], come: [[[3.5, -1.34], [2.75, -1.24]], [[4.08, -1.12], [3.6, -1.34], [3.12, -1.2]]], rest: [[2.05, -0.85], [3.02, -0.42]] },
      upstairs: { to: 'bedroom', back: 'downstairs', ask: 'to go upstairs', sound: 'stairs', near: [[-3.05, -1.22], [-2.5, -1.22], 0.5], stand: [-2.85, -1.2], yaw: PI, wait: [[-1.8, -1.1]],
        out: [[[-3.1, -1.22]], [[-2.1, -1.15]]], from: [[-2.0, -1.1], [-3.05, -1.2]], come: [[[-2.0, -0.6]], [[-2.8, -0.9]]], rest: [[-2.1, -0.4], [-2.78, -0.98]] },
      gaming: { to: 'gaming', back: 'lounge', ask: 'to enter', sound: 'door', near: [[2.72, -2.2], [2.6, -1.4], 0.42], stand: [2.6, -1.28], yaw: PI, wait: [[1.98, -0.55], [3.02, -0.5]], swing: [3.36, -2.69, 1.53],
        out: [[[2.7, -2.2], [2.72, -3.2], [2.85, -3.75]], [[2.62, -1.5], [2.7, -2.2], [2.7, -2.7]]], from: [[2.7, -2.6], [2.72, -3.7]], come: [[[2.62, -1.7], [2.35, -1.2]], [[2.7, -2.6], [2.66, -1.55]]], rest: [[2.05, -0.85], [3.02, -0.42]] },
      kitchen: { to: 'kitchen', back: 'pantry', ask: 'to go to the kitchen', sound: 'door', near: [[-3.15, -0.35], [-2.72, -0.35], 0.42], stand: [-2.72, -0.35], yaw: -PI / 2, wait: [[-2.35, 0.62], [-1.9, 0.35]],
        out: [[[-3.3, -0.35], [-4.5, -0.35]], [[-2.8, -0.3], [-3.3, -0.35], [-3.9, -0.35]]], from: [[-3.75, -0.35], [-4.6, -0.4]], come: [[[-3.0, -0.35], [-2.5, -0.1]], [[-3.7, -0.35], [-2.95, -0.3]]], rest: [[-2.0, 0.3], [-2.72, 0.05]] },
    },
  };

  // upstairs the roof comes down on both sides: they stay where there is room over their heads
  const bedroom = { name: 'bedroom', indoors: true, level: UP, floor: (x, z) => (x < -0.45 && z < -1.64 ? stairs(x) : UP), radius: 5, cell: CELL, apart: 0.84, centre: [0, -0.7], home: [0.05, -1.3],
    solids: [
      ...walls(-2.8, 3.5, -2.62, 1.26), from(-3.6, -0.37, -2.7, -1.6), { ...from(BED.x - BED.w / 2 - 0.02, BED.x + BED.w / 2 + 0.02, -2.7, BED.back + BED.l + 0.02, 0.5), pad: 0.22, spot: 'bed' }, rnd(3.26, -2.36, 0.24),                  // the stairwell with its rail, the bed, a side table
      rnd(-1.3, 0.2, 0.5, 0.5, LOW), rnd(-2.14, 0.5, 0.24, 0.35, LOW), rnd(-1.3, 1.08, 0.24, 0.35, LOW), rnd(-0.44, 0.44, 0.24, 0.35, LOW), from(3.13, 3.6, 0.3, 1.9, 0.8),        // table and stools, and the low bookcase
    ],
    spots: [
      admire(0.2, -1.25, look(0, UP + 1.98, -2.7)), admire(-2.42, -0.42, look(-3.3, UP + 0.8, 0.25)), admire(1.6, 0.16, look(1.6, UP + 0.6, -1.5)), admire(2.42, 0.84, look(3.3, UP + 0.85, 0.9)),
      ...[-1, 1].map((s) => ({ kind: 'seat', of: 'bed', x: BED.x + s * (BED.w / 2 - 0.13), z: BED.hips, y: BED.top, edge: 0.13, step: 0, yaw: s * PI / 2, front: [BED.x + s * (BED.w / 2 + 0.31), BED.hips], lie: { x: BED.x + s * BED.side, z: BED.hips, yaw: 0 }, put: [BED.x + s * (BED.w / 2 + 0.17), 0.29, BED.hips + 0.42] })),
      ...stroll([[-1.2, -0.75], [1.6, 0.5], [0.28, 0.84]]), ...together([[1.6, 0.55], [0.45, 0.5]]),
    ],
    doors: {
      downstairs: { to: 'living', back: 'upstairs', ask: 'to go downstairs', sound: 'stairs', near: [[0.05, -2.1], [0.1, -1.55], 0.42], stand: [0.05, -1.92], yaw: -PI / 2, wait: [[-0.3, -0.92]],
        out: [[[-0.25, -2.17], [-2.3, -2.17]], [[0.05, -1.6], [-0.05, -2.12], [-1.1, -2.17]]], from: [[-1.5, -2.17], [-2.65, -2.17]], come: [[[-0.25, -2.17], [0.12, -1.9], [0.05, -1.3]], [[-0.25, -2.17], [0.12, -1.9], [0.08, -1.45]]], rest: [[-1.4, -0.85], [-0.35, -0.95]] },
    },
  };

  // the gaming room is built facing another way; here its own measure is turned into the scene's
  const den = (x, z) => [4.68 + z, -5.6 - x], turned = (s) => { const [x, z] = den(s.x, s.z); return { ...s, x, z, ...(s.w && { w: s.d, d: s.w }), ...(s.yaw !== undefined && { yaw: s.yaw + PI / 2 }), ...(s.look && { look: { ...s.look, x: den(s.look.x, s.look.z)[0], z: den(s.look.x, s.look.z)[1] } }),
    ...(s.front && { front: den(...s.front) }), ...(s.hands && { hands: s.hands.map(([a, b, c]) => { const [u, w] = den(a, c); return [u, b, w]; }) }), ...(s.bag && { bag: [den(s.bag[0], s.bag[2])[0], s.bag[1], den(s.bag[0], s.bag[2])[1]] }), ...(s.swivel && { swivel: { x: den(s.swivel.x, s.swivel.z)[0], z: den(s.swivel.x, s.swivel.z)[1], yaw: s.swivel.yaw + PI / 2 } }) }; };
  const gaming = { name: 'gaming', indoors: true, level: 0, floor: flat(0), radius: 5, cell: CELL, apart: 0.84, centre: den(0, -0.7), home: den(-1.6, -1.3),
    solids: [
      ...walls(-2.66, 2.66, -2.66, 1.36), from(-0.68, 1.52, -2.7, -1.84, 1.45), { x: 2.1, z: -2.1, w: 0.8, d: 0.76, ry: -0.52, h: 2 }, from(-2.72, -2.28, -1.0, 0.92, 1.5),       // the desk, the cabinet for two, the shelves
      { ...rnd(GAMER.x, GAMER.z, 0.46, 1.1, LOW), spot: 'gamer' }, rnd(1.76, -0.26, 0.64, 0.75, LOW), rnd(2.36, 0.55, 0.26, 0.5), rnd(-2.38, 1.2, 0.3, 0.35), rnd(-1.0, -2.36, 0.24, 0.5, LOW),      // chair, beanbag, side table, basket, plant
    ].map(turned),
    spots: [
      admire(1.18, -1.3, look(0.42, 1.14, -2.475)), admire(1.62, -1.3, look(2.1, 1.15, -2.1)), admire(-1.86, -0.1, look(-2.5, 0.95, -0.1)), admire(-1.45, -2.0, look(-1.32, 1.7, -2.7)),
      { kind: 'seat', of: 'gamer', x: GAMER.x + sin(GAMER.rest) * GAMER.ahead, z: GAMER.z + cos(GAMER.rest) * GAMER.ahead, y: GAMER.seat - 0.01, edge: GAMER.edge, step: 0, yaw: GAMER.rest, front: [-0.32, -1.17], swivel: { x: GAMER.x, z: GAMER.z, yaw: GAMER.desk },
        look: look(0.42, 1.14, -2.475), hands: [[0.53, 0.695, -1.91], [0.31, 0.695, -1.91]], bag: [0.086, 0.900, -1.885] },          // both on the keys: no further off than an arm is long
      ...stroll([[0, 0.2], [-1.2, -0.2], [0.8, 0.65], [-1.4, 0.7], [0.45, -0.5]]), ...together([[0.1, 0.5], [-1.2, 0.5]]),
    ].map(turned),
    doors: {
      lounge: { to: 'living', back: 'gaming', ask: 'to go back', sound: 'door', near: [[2.74, -3.35], [2.76, -3.95], 0.5], stand: [2.74, -3.55], yaw: 0, wait: [den(-1.5, -0.95)],
        out: [[[2.7, -2.7], [2.62, -1.75]], [[2.72, -3.3], [2.7, -2.7]]], from: [[2.72, -3.3], [2.7, -2.15]], come: [[[2.8, -3.8], den(-1.66, -1.12)], [[2.72, -3.2], [2.8, -3.8]]], rest: [den(-0.3, 0.35), den(-1.36, 0.1)], turn: PI / 2 },
    },
  };

  // the kitchen has its own measure as well, but looks the same way as the living room: it only stands further to the left
  const K = (x, z) => [x + KITCHEN.x, z + KITCHEN.z], there = (s) => { const [x, z] = K(s.x, s.z); return { ...s, x, z, ...(s.look && { look: { ...s.look, x: s.look.x + KITCHEN.x, z: s.look.z + KITCHEN.z } }) }; }, { island: I } = KITCHEN, doorAt = ROSE_DOOR.z - KITCHEN.z;
  const kitchen = { name: 'kitchen', indoors: true, level: 0, floor: flat(0), radius: 5, cell: CELL, apart: 0.84, centre: K(0, -0.7), home: K(-1.3, 0.5),
    solids: [
      ...walls(-2.66, 2.66, -2.66, 1.36), { ...from(FRIDGE.x - FRIDGE.w / 2, FRIDGE.x + FRIDGE.w / 2, -2.7, FRIDGE.z + FRIDGE.d / 2, FRIDGE.h), spot: 'fridge' }, { ...from(-1.6, 2.7, -2.7, -2.1, 0.66), pad: 0.3 },          // the fridge, the counter
      { x: I.x, z: I.z, w: I.w, d: I.d, h: I.h, pad: LOW }, from(-2.7, -2.33, -0.22, 1.06, 1.1), rnd(2.34, 0.62, 0.26, 0.9),                     // the island, the larder, a plant
    ].map(there),
    spots: [
      admire(0.34, -1.66, look(0.34, 1.5, -2.7)), admire(-0.72, -1.66, look(-1.1, 0.8, -2.3)), admire(-1.75, 0.45, look(-2.5, 0.9, 0.4)), admire(0.36, 0.42, look(0.36, 0.75, -0.42)),
      { kind: 'fridge', x: -1.24, z: -1.16, yaw: -2.25, look: look(FRIDGE.x, 1.12, FRIDGE.z + 0.2), aside: K(-0.3, 0.72) },
      ...stroll([[-1.3, 0.5], [0.2, 0.85], [1.4, 0.55], [-0.5, 0.6]]), ...together([[0.1, 0.75], [-1.0, 0.7]]),
    ].map(there),
    doors: {
      pantry: { to: 'living', back: 'kitchen', ask: 'to go back', sound: 'door', near: [K(2.15, doorAt), K(1.45, -0.8), 0.42], stand: K(1.4, -0.78), yaw: PI / 2, wait: [K(1.5, 0.3), K(0.75, 0.55)], swing: [...K(2.7, doorAt - 0.645), 1.53],
        out: [[K(2.2, doorAt), [-3.3, -0.35], [-2.9, -0.35]], [K(1.6, -0.85), K(2.3, doorAt), [-3.6, -0.35]]], from: [[-3.5, -0.35], [-2.7, -0.3]], come: [[K(2.35, doorAt), K(1.7, -0.5)], [[-3.5, -0.35], K(2.35, doorAt), K(1.85, -0.65)]], rest: [K(0.95, 0.55), K(1.75, 0.2)] },
    },
  };
  return { living, bedroom, gaming, kitchen };
}
