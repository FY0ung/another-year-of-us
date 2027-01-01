/* ─────────────────────────────────────────────────────────────────────────────
   THE TWO OF US — how the little figures in the garden look and move.

   Everything here is plain settings; js/characters.js turns them into models.
   Sizes are in garden units (a figure is about 1.2 tall before `scale`).
   Angles are in degrees. Left and right are the figure's own.
   ───────────────────────────────────────────────────────────────────────────── */

/* Shared proportions, so both belong to the same little world. */
export const BUILD = {
  head: { w: 0.286, h: 0.232, d: 0.246, y: 0.872, jowl: 0.055 },               // half width, height, depth: wide, a little flat, fullest at the cheeks
  eyes: { x: 0.110, y: -0.012, w: 0.041, h: 0.053 },
  nose: { y: -0.070 }, mouth: { y: -0.122 }, blush: { x: 0.192, y: -0.100 },
  hip: 0.25,                                                                   // where the body sways from
  arm: { x: 0.080, y: 0.588, length: 0.245 },
};

/* Hair is cut from panels. Each runs down from the crown between two edges.
   An edge is a list of [how far down, angle]: 0 is the crown, 1 the widest part of the head, and past 1 it hangs free.
   `end` is how far down each corner reaches. `slit` is how much the panel narrows at its end.
   Soft locks add: `tip` (how far it tapers), `arc` (how rounded the end is), `full` (how plump), `over` (lies on top of its
   neighbours) and `wave` (a loose S: how far down it starts, its size, the length of one S, and where in the S it begins). */
const mirror = (list) => list.flatMap((p) => [p, { ...p, from: p.to.map(([s, a]) => [s, -a]), to: p.from.map(([s, a]) => [s, -a]), end: [p.end[1], p.end[0]], flip: true }]);

const LONG_BACK = (len, dip) => [100, 132, 164, 196, 228].map((a, i) => ({ from: [[0, a]], to: [[0, a + 32]], end: [len + dip[i], len + dip[i + 1]], slit: 0.12 })).concat({ under: true, from: [[0, 104]], to: [[0, 256]], end: [len - 0.22, len - 0.22], slit: 0 });

const wavy = (phase, size = 0.024, from = 1.0, length = 1.35, out = 0.85) => ({ from, size, length, phase, out });

export const LOOKS = {

  /* Character A: long dark brown hair parted off-centre, round glasses, navy zip jacket */
  me: {
    scale: 1.03,
    colors: {
      skin: 0xfacbad, warm: 0xf39f80, blush: 0xf5a78e, nose: 0xee8a6c, line: 0x4b332c, hair: 0x54392f, shine: 0x7a5544, iris: 0x6b4634, pupil: 0x2e2220,
      top: 0x3d4766, trim: 0xf4ecdd, bottom: 0x3a3b48, shoe: 0xfbf7ee, sole: 0xd9dbe2, sock: 0xdde2ec, metal: 0x4a4346, bag: 0x3d3b49, strap: 0xc08a5e,
    },
    face: { lid: 0.80, lashes: 0, brow: { y: 0.097, w: 0.029, arch: 0.009, tilt: 0.001, thick: 0.0042 }, mouth: { w: 0.032, curve: 0.011, slant: 0.002 }, marks: [] },
    hair: [
      // layered: a shorter piece sweeps off the parting, a longer one falls behind it
      { from: [[0, 12], [0.44, 13], [0.62, 32], [0.84, 56], [1.1, 65], [1.5, 66]], to: [[0, 40], [0.5, 46], [0.8, 68], [1.1, 78], [1.5, 80]], end: [1.44, 1.66], slit: 0.30 },
      { from: [[0, 40], [0.5, 46], [0.8, 64], [1.1, 70], [1.6, 68]], to: [[0, 62], [0.6, 76], [1.0, 88], [1.6, 86]], end: [2.02, 2.24], slit: 0.24, under: true },
      { from: [[0, -20], [0.5, -34], [0.8, -62], [1.1, -78], [1.5, -80]], to: [[0, 12], [0.44, 11], [0.62, -8], [0.82, -40], [1.02, -61], [1.25, -66], [1.5, -66]], end: [1.72, 1.50], slit: 0.30 },
      { from: [[0, -62], [0.6, -76], [1.0, -88], [1.6, -86]], to: [[0, -20], [0.5, -34], [0.8, -60], [1.1, -70], [1.6, -68]], end: [2.24, 2.02], slit: 0.24, under: true },
      ...mirror([{ from: [[0, 62], [0.6, 74], [1.0, 84]], to: [[0, 100]], end: [1.10, 1.16], slit: 0 }]),
      ...LONG_BACK(2.34, [0, 0.10, 0.02, 0.10, 0.02, 0.0]),
    ],
    clothing: { top: 'jacket', shoes: 'trainers' },
    accessories: ['glasses'],
    animation: { breath: 3.9, sway: 7.3, blink: [2.6, 6.2], look: 0.9, phase: 0.0 },
  },

  /* Character B: long, loosely wavy reddish-brown hair with soft bangs, white dress, pink shoes, small dark handbag */
  partner: {
    scale: 1.0,
    colors: {
      skin: 0xfccfb3, warm: 0xf5a387, blush: 0xf8a596, nose: 0xf08f78, line: 0x55332b, hair: 0x844a3c, shine: 0xa86a58, iris: 0x7d5240, pupil: 0x35231f,
      top: 0xfffaf0, trim: 0xf1e2d6, bottom: 0xfffaf0, shoe: 0xf6b9c0, sole: 0xfdeee6, sock: 0xfffaf0, metal: 0xe6b75e, bag: 0x413c4c, strap: 0xc08a5e,
    },
    face: { lid: 0.90, lashes: 2, brow: { y: 0.080, w: 0.026, arch: 0.008, tilt: -0.002, thick: 0.0036 }, mouth: { w: 0.027, curve: 0.012, slant: 0 }, marks: [] },
    hair: [
      // bangs: soft pieces of different widths that part a little and sweep outwards
      { from: [[0, -66], [0.95, -65]], to: [[0, -37], [0.9, -43]], end: [1.00, 0.88], slit: 0.14, tip: 0.34, arc: 0.030, full: 0.008, over: 0.010 },
      { from: [[0, -40], [0.9, -43]], to: [[0, -17], [0.9, -20]], end: [0.895, 0.845], slit: 0.10, tip: 0.40, arc: 0.030, full: 0.008 },
      { from: [[0, -19], [0.9, -21]], to: [[0, 5], [0.9, 2]], end: [0.850, 0.830], slit: 0.10, tip: 0.40, arc: 0.030, full: 0.009, over: 0.004 },
      { from: [[0, 3], [0.9, 2]], to: [[0, 20], [0.9, 19]], end: [0.805, 0.825], slit: 0.10, tip: 0.44, arc: 0.030, full: 0.008 },
      { from: [[0, 18], [0.9, 19]], to: [[0, 41], [0.9, 43]], end: [0.835, 0.895], slit: 0.10, tip: 0.40, arc: 0.030, full: 0.008, over: 0.004 },
      { from: [[0, 38], [0.9, 43]], to: [[0, 66], [0.95, 65]], end: [0.88, 1.00], slit: 0.14, tip: 0.34, arc: 0.030, full: 0.008, over: 0.010 },
      ...mirror([
        // round the face: a short lock over two longer ones, all on the same wave
        { from: [[0, 60], [0.8, 62], [1.3, 60], [1.8, 60]], to: [[0, 76], [1.0, 75], [1.8, 74]], end: [1.86, 1.92], slit: 0.06, tip: 0.76, arc: 0.06, full: 0.010, over: 0.017, wave: wavy(-1.9, 0.032, 0.95, 1.15, 1.1) },
        { from: [[0, 64], [1.0, 64], [2.4, 62]], to: [[0, 80], [1.0, 78], [2.4, 78]], end: [2.36, 2.44], slit: 0.06, tip: 0.72, arc: 0.06, full: 0.012, over: 0.002, wave: wavy(-1.9, 0.032, 0.95, 1.15, 1.1) },
        { from: [[0, 76], [1.0, 75], [2.4, 74]], to: [[0, 93], [1.0, 88], [2.4, 90]], end: [2.46, 2.52], slit: 0.06, tip: 0.72, arc: 0.06, full: 0.012, over: 0.007, wave: wavy(-1.55, 0.028, 0.95, 1.15, 1.1) },
        { from: [[0, 82]], to: [[0, 100]], end: [0.98, 1.02], slit: 0, over: -0.003 },
      ]),
      // the back: seven locks of different lengths; the wave runs on from one to the next
      ...[[97, 127, 2.48], [122, 150, 2.64], [145, 172, 2.54], [167, 193, 2.70], [188, 215, 2.56], [210, 238, 2.66], [233, 263, 2.48]]
        .map(([a, b, len], i) => ({ from: [[0, a]], to: [[0, b]], end: [len, len], slit: 0.04, tip: 0.72, arc: 0.06, full: 0.014, over: i % 2 ? 0.014 : 0, wave: wavy(1.0 + i * 0.45) })),
      { under: true, from: [[0, 104]], to: [[0, 256]], end: [2.20, 2.20], slit: 0, wave: wavy(1.0, 0.008) },
    ],
    clothing: { top: 'dress', shoes: 'slippers' },
    accessories: ['handbag'],
    animation: { breath: 3.5, sway: 6.1, blink: [2.2, 5.4], look: 1.1, phase: 2.4 },
  },
};

/* Where they stand when nobody has asked them anything. */
export const PAIR = {
  size: 1.35,                                                                  // both together
  at: [-2.55, 5.0], facing: 22, gap: 1.053, turnIn: 12,                       // `turnIn`: how far each is turned towards the other
  sideways: [-2.75, 6.0],                                                      // on a phone held sideways, clear of the menu
};

/* How they behave. Nothing here changes how they look.
   `walk` and `hurry` are speeds (units a second), on their own and when you send them somewhere; `pause` is how long they rest between two ideas, in seconds;
   `likes` says how often each idea comes up next to the others; `starts` is how often this one makes the first move towards the other. */
export const NATURE = {
  // calm, watchful, a little shy
  me: { walk: 0.86, hurry: 1.30, turn: 3.4, swing: 2.7, bounce: 0.75, energy: 0.8, smile: 0.80, shy: 1.0, pause: [3.4, 7.5], starts: 0.3,
    likes: { around: 3, partner: 2, stroll: 2, flowers: 2.5, sky: 3, telescope: 1.8, door: 1, sleepy: 1 } },
  // playful, quick to smile, a little more spring in the step
  love: { walk: 1.00, hurry: 1.48, turn: 4.4, swing: 3.7, bounce: 1.25, energy: 1.2, smile: 1.15, shy: 0.55, pause: [2.2, 5.2], starts: 0.7,
    likes: { around: 2, partner: 3, stroll: 2.6, flowers: 3, sky: 1.6, telescope: 0.8, door: 1.2, hop: 1.4, sleepy: 0.7 } },
};
/* Seconds from one moment together to the next, and to the first one after the page opens. */
export const TOGETHER = { first: 5, every: [20, 36] };
