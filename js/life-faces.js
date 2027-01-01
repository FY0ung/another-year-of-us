// What shows on a face. A feeling is a small set of numbers; faces drift from one to the next, and blinks run underneath.

const { sin, PI, exp, max, min } = Math;
const REST = { shut: 0, lid: 0, lower: 0, wide: 0, brow: 0, worry: 0, skew: 0, blush: 0, curve: 0, width: 1, slant: 0, gap: 0, round: 0, nod: 0, tilt: 0 };

/* shut: eyes closed · lid: upper eyelids down · lower: lower lids up · wide: eyes open wider · brow: eyebrows up · worry: their outer ends down · skew: one higher than the other
   blush: pinker cheeks · curve, width, slant: the line of the mouth · gap, round: how far it opens, into a laugh or an "oh" · nod, tilt: the head */
export const FEELINGS = {
  neutral: {},
  content: { lower: 0.10, brow: 0.002, curve: 0.004, width: 1.06, blush: 0.12 },
  happy: { lower: 0.34, brow: 0.006, curve: 0.012, width: 1.24, blush: 0.40, gap: 0.30 },
  delighted: { lower: 0.45, brow: 0.009, curve: 0.012, width: 1.50, blush: 0.55, gap: 0.95, tilt: 0.05 },
  curious: { wide: 0.45, brow: 0.007, skew: 0.005, curve: -0.003, width: 0.70, slant: 0.0010, tilt: 0.13 },
  shy: { lid: 0.13, lower: 0.20, brow: 0.003, worry: 0.0075, curve: 0.007, width: 0.74, blush: 1, nod: 0.13, tilt: -0.10 },
  surprised: { wide: 1, brow: 0.017, curve: -0.004, width: 0.52, gap: 0.42, round: 1 },
  sleepy: { lid: 0.44, brow: 0.004, worry: 0.007, curve: -0.004, width: 0.80, nod: 0.12, tilt: 0.07 },
  asleep: { shut: 0.97, brow: 0.001, worry: 0.003, curve: 0.006, width: 0.86, blush: 0.25, tilt: 0.02 },
  yawn: { shut: 0.92, lid: 0.3, brow: 0.012, worry: 0.007, curve: -0.004, width: 0.92, gap: 0.86, round: 1, nod: -0.12 },
};

export function createFace(fig, nature, rng) {
  const A = fig.look.animation, now = { ...REST }, out = {}, between = (a, b) => a + rng() * (b - a);
  let feeling = 'neutral', until = Infinity, base = 'neutral', amount = 1, blinkAt = -9, next = 1.2 + A.phase * 0.5, joy = false, laugh = false, was = 0, asleep = false;
  const F = { nod: 0, tilt: 0, get feeling() { return feeling; } };
  /* Feel something for a while, then go back to how they usually are. */
  F.feel = (name, seconds = 3, strength = 1) => { feeling = name; amount = strength; until = was + seconds; if (name === 'surprised') next = max(next, was + 0.9); };
  F.settle = (name = 'neutral') => { base = name; };
  /* Both eyes closed in a smile. It begins and ends inside a blink. */
  F.laugh = (on) => { if (laugh !== on) { laugh = on; if (blinkAt < was - 0.17) blinkAt = was; } };
  /* Asleep until they are woken, whatever else they are asked to feel. */
  F.sleep = (on) => { asleep = on; if (on) laugh = false; };
  F.calm = () => { feeling = base; amount = 1; until = Infinity; laugh = false; };

  F.update = (t, dt, eyes) => {
    was = t; if (t > until) { feeling = base; amount = 1; until = Infinity; }
    const goal = asleep ? FEELINGS.asleep : FEELINGS[feeling], warm = goal.gap && !goal.round || feeling === 'content' ? nature.smile : 1, k = 1 - exp(-dt * (asleep ? 2.6 : feeling === 'surprised' ? 16 : 6.5));
    for (const n in REST) { const w = goal[n] === undefined ? REST[n] : REST[n] + (goal[n] - REST[n]) * amount * (n === 'gap' || n === 'width' || n === 'curve' || n === 'lower' ? warm : n === 'blush' ? 0.7 + 0.3 * nature.shy : 1); now[n] += (w - now[n]) * k; }
    if (t > next && !asleep) { blinkAt = t; next = t + (rng() < 0.16 ? 0.32 : between(...A.blink) * (feeling === 'sleepy' ? 0.7 : 1)); }
    const slow = feeling === 'sleepy' ? 0.42 : 0.17, b = (t - blinkAt) / slow, shut = b >= 0 && b <= 1 ? sin(PI * b) : 0;
    if (joy !== laugh && (b >= 0.45 || b < 0)) joy = laugh;
    F.nod = now.nod; F.tilt = now.tilt;
    Object.assign(out, now); out.open = (1 - min(1, shut) * 0.98) * (1 - now.shut); out.x = eyes.x; out.y = eyes.y - (feeling === 'shy' ? 0.004 : 0);
    fig.face.show(out, joy, asleep && now.shut > 0.9);
  };
  return F;
}
