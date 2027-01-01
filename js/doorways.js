// Walking through doors and up and down stairs. One routine for all of them; where each one is, and how it is walked through, is written in js/life-places.js.
// To the eye it is one walk: up to the door, slower while it opens, through it, and on in the room behind, at the speed and in the step they left with.
// This moves the figures. js/main.js moves the view, swings the door and changes the scene in between.
const { hypot, atan2, sin, cos, abs, max, min } = Math;

/* `life` is who walks, `go(id)` goes through the door called `id`, `until(test, most)` resolves once test() is true, or after `most` seconds. */
export function createDoorways({ life, go, until }) {
  const door = (id) => life.place.doors?.[id] || null, body = (id) => life.people.find((p) => p.id === id).body, far = (id, [x, z]) => hypot(body(id).x - x, body(id).z - z);
  /* How far someone is from where a door can be used: below 1 they are there. */
  const reach = (d, { x, z }) => { const [[ax, az], [bx, bz], r] = d.near, ux = bx - ax, uz = bz - az, k = max(0, min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1))); return hypot(x - ax - ux * k, z - az - uz * k) / r; };
  /* The place to wait that is the shortest way off, past the one at the door. */
  const waiting = (d, id) => { let best = d.wait[0], least = Infinity; for (const w of d.wait) { const way = life.map.route(body(id), { x: w[0], z: w[1] }, { x: d.stand[0], z: d.stand[1], r: min(0.84, far(id, d.stand) - 0.04) }); if (!way) continue; let long = 0, at = body(id); for (const p of way) { long += hypot(p.x - at.x, p.z - at.z); at = p; } if (long < least) { least = long; best = w; } } return best; };
  /* How far someone still has to walk. */
  const left = (id) => { const { way } = life.people.find((p) => p.id === id).walker; if (!way) return Infinity; let long = 0, at = body(id); for (const p of way) { long += hypot(p.x - at.x, p.z - at.z); at = p; } return long; };
  const swept = (d, id) => !!d.swing && far(id, d.swing) < d.swing[2];

  let wanted = null;                                          // a door asked for while the other one is still coming through it
  return {
    door,
    /* Something else was asked for. */
    forget() { wanted = null; },
    /* The door the chosen one is standing at, or null. Between two doors it is the one they are facing. */
    get here() {
      if (!life.chosen) return null; const b = body(life.chosen); let best = null, least = Infinity;
      for (const [id, d] of Object.entries(life.place.doors || {})) { const k = reach(d, b); if (k >= 1) continue; const s = k + 1 - cos(b.yaw - d.yaw); if (s < least) { least = s; best = id; } }
      return best;
    },
    /* Someone is asked to go through a door: they walk up to it first, and anything else they are asked on the way takes its place. False if there is nobody to ask. */
    use(id) {
      const d = door(id), p = life.people.find((q) => q.id === life.chosen) || life.present()[0]; if (!d || !p?.here) return false; wanted = null;
      if (p.other.here && life.onTheWay(p.other)) { wanted = id; until(() => wanted !== id || !life.onTheWay(p.other), 4).then(() => { if (wanted === id) this.use(id); }); return true; }          // let them in first
      if (reach(d, p.body) < 1) { go(id); return true; }
      return life.send(...d.stand, null, { who: p, face: d.yaw, near: () => reach(d, p.body) < 1, then: () => { if (far(p.id, d.stand) < 0.4 || reach(d, p.body) < 1.5) go(id); } });
    },
    /* Who goes along: whoever was asked, and the other one if they are not too far off. */
    party() { const all = life.present(), a = all.find((p) => p.id === life.chosen) || all[0], b = a?.other; return a ? [a.id, ...(b.here && (life.place !== life.garden || hypot(a.body.x - b.body.x, a.body.z - b.body.z) < 5) ? [b.id] : [])] : []; },

    /* Up to the door, turned towards it, and out of its way. */
    async gather(d, [a, b]) {
      const one = life.lead(a, { first: swept(d, a) || far(a, d.stand) > 0.5 ? d.stand : null, yaw: d.yaw, hand: d.sound === 'door' }), off = () => abs(atan2(sin(d.yaw - body(a).yaw), cos(d.yaw - body(a).yaw))); if (b) life.lead(b, { first: waiting(d, b), yaw: d.yaw });
      await until(() => (one.ready || one.done || (left(a) < 0.25 && off() < 0.5)) && !swept(d, a) && !(b && swept(d, b)), 2.6);
    },
    /* Out through it, one after the other. The second one is waited for, but not for ever: they may still have some way to come. */
    async leave(d, party) {
      const [a, b] = party.slice().sort((p, q) => far(p, d.out[0][0]) - far(q, d.out[0][0])), w = b && waiting(d, b);              // whoever is nearer goes first
      const one = life.lead(a, { way: d.out[0], on: true, hand: d.sound === 'door' }), two = b && life.lead(b, { first: far(b, w) > 0.6 && far(b, d.stand) > 1.6 ? w : null, way: d.out[1], on: true, wait: 0.15 });
      await until(() => one.through || left(a) < 0.5, 4.5); if (two) await until(() => two.through || left(b) < 0.5, d.sound === 'door' ? 0.35 : 0.2);          // the last step is taken behind the blink
    },
    /* Where they are on the other side before anyone sees them: just beyond the door, or, if nobody walks, already inside. */
    beyond(d, party, inside) {
      return Object.fromEntries(party.map((id, i) => { const at = inside ? d.rest[i] : d.from[i], to = d.come[i][0]; return [id, [...at, inside ? (d.turn ?? atan2(0, 1)) : atan2(to[0] - at[0], to[1] - at[1]), inside ? 0 : life.people.find((p) => p.id === id).nature.hurry * 0.9]]; }));
    },
    /* And in, until the first one is well inside and can be walked about again. The other one comes after; `clear` resolves once the door can close behind them both. */
    async come(d, [a, b]) {
      const on = (i) => ({ way: d.come[i], rest: d.rest[i], yaw: d.turn ?? 'viewer' }), one = life.lead(a, on(0)), two = b && life.lead(b, on(1));
      await until(() => (one.through || left(a) < 0.35) && !swept(d, a), 5);
      return { clear: until(() => (!two || two.through || two.done) && !(b && swept(d, b)), 5) };
    },
  };
}
