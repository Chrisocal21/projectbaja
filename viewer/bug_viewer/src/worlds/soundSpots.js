// World plan E3 (PROPOSAL, Dec 4): where the world's ambient sounds will come from. DATA ONLY: Chris (Dec 4): "hold off on all sounds,
// just make the spots for them, no placeholders." Nothing reads this yet and nothing plays. When sound work starts, an emitter per spot
// fades in within `r` metres and only at the times in `when`. Pure: the world's own lists come in, the spots go out.

/** the kinds of ambient sound, what each is meant to be, how far it carries (m) and when it is heard */
export const SOUND_KINDS = {
  workshop:  { what: 'Walt\'s yard: the shop ticking over, the sign creaking, wind round the building', r: 60, when: 'always' },
  farmyard:  { what: 'a farmstead: a dog now and then, a screen door, an idling pickup, a radio far off', r: 90, when: 'day' },
  water:     { what: 'water through a canal gate: a steady trickle, louder at a check gate', r: 25, when: 'always' },
  flock:     { what: 'a flock of small birds: chatter and wingbeats, moving with the flock', r: 70, when: 'day' },
  highway:   { what: 'traffic on a highway: a hum that swells as a truck passes', r: 250, when: 'always' },
  town:      { what: 'El Centro: distant traffic, a school bell, dogs, a train horn far off', r: 600, when: 'always' },
  raceTrack: { what: 'the Proving Grounds: engines on the courses, a PA far off', r: 500, when: 'day' },
  shack:     { what: 'an empty shack: loose tin flapping, wind through the boards', r: 40, when: 'always' },
  fields:    { what: 'the valley floor at night: crickets and frogs by the canals', r: 0, when: 'night', area: true },
  desert:    { what: 'open desert: wind, now and then a raven or a coyote at night', r: 0, when: 'always', area: true },
};

const HIGHWAY_STEP = 200;   // m between highway spots along each line

/**
 * sites: { id: { x, z } } (county SITES); farmsteads: [{ x, z }] (the houses); gates: [{ kind: 'turnout' | 'check', x, z }];
 * highways: [{ kind, pts: [[x, z], ...] }] (paved lines only); town: { x, z } or null.
 * Returns [{ kind, x, z, r, when }]. Flocks move, so they are not listed: their spot is the flock itself (worlds/birds.js).
 */
export function soundSpots({ sites = {}, farmsteads = [], gates = [], highways = [], town = null } = {}) {
  const out = [], put = (kind, x, z, r = SOUND_KINDS[kind].r) => out.push({ kind, x, z, r, when: SOUND_KINDS[kind].when });
  if (sites.garage) put('workshop', sites.garage.x, sites.garage.z);
  if (sites.proving) put('raceTrack', sites.proving.x, sites.proving.z);
  for (const id of ['shack1', 'shack2', 'shack3']) if (sites[id]) put('shack', sites[id].x, sites[id].z);
  if (town) put('town', town.x, town.z);
  for (const f of farmsteads) put('farmyard', f.x, f.z);
  for (const g of gates) put('water', g.x, g.z, g.kind === 'check' ? 35 : SOUND_KINDS.water.r);
  for (const h of highways) {
    if (h.kind === 'dirt') continue;
    let left = 0;
    for (let i = 1; i < h.pts.length; i++) {
      const [ax, az] = h.pts[i - 1], [bx, bz] = h.pts[i], len = Math.hypot(bx - ax, bz - az);
      for (let d = left; d < len; d += HIGHWAY_STEP) put('highway', ax + (bx - ax) * d / len, az + (bz - az) * d / len);
      left = (left - len) % HIGHWAY_STEP; if (left < 0) left += HIGHWAY_STEP;
    }
  }
  return out;
}
