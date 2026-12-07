// What each tire is standing on (physics milestone 3; PURE). One formula for the ground under the car's middle (HUD, steering aid, sound, dust)
// and for the ground under each wheel (the grip and rolling drag the solver uses). docs/vehicle-physics/PHYSICS_AUDIT.md
import { pressureEffect } from './vehiclePhysics.js';

export const TIRE_BASE = 1.5;   // base off-road tire grip on top of the surface's own number (was 1.25: more grip, Nov 21)
export const REQUERY = 0.4;     // metres a wheel rolls before its ground is looked up again (the county lookup is not free)

/**
 * How each surface feels beyond its grip number (Chris, Dec 6: "going from road to dirt road needs to feel like its 100% different terrain",
 * "tires in the rear slide a bit more"). PROPOSAL numbers, to tune by feel:
 *   loose  0 = sealed (the tyre bites at a small slip angle and the tail holds), 1 = loose (it builds grip slowly, the car moves around on
 *          its tyres and the rear steps out sooner); handlingProfiles.js surfaceCharacter() turns it into the tyre's numbers
 *   rough  how much fine texture the wheels ride over (ruts, stones, washboard): 0 = smooth, 1 = about half a centimetre of chatter (rigid.js MICRO, microBump)
 * A key not listed falls back to its grip group (gk), then to packed dirt.
 */
export const SURFACE_FEEL = {
  asphalt: { loose: 0, rough: 0 }, concrete: { loose: 0, rough: 0.05 }, curb: { loose: 0.05, rough: 0.5 }, rock: { loose: 0.25, rough: 0.9 },
  playa: { loose: 0.35, rough: 0.15 }, hardpack: { loose: 0.4, rough: 0.35 }, clay: { loose: 0.6, rough: 0.35 }, dirt: { loose: 0.6, rough: 0.6 },
  redDirt: { loose: 0.65, rough: 0.6 }, grass: { loose: 0.7, rough: 0.45 }, meadow: { loose: 0.7, rough: 0.45 }, dryGrass: { loose: 0.7, rough: 0.5 },
  forestFloor: { loose: 0.7, rough: 0.6 }, scrub: { loose: 0.75, rough: 0.85 }, looseDirt: { loose: 0.8, rough: 0.75 }, gravel: { loose: 0.85, rough: 0.9 },
  sand: { loose: 1, rough: 0.3 }, softSand: { loose: 1, rough: 0.25 }, silt: { loose: 1, rough: 0.2 }, mud: { loose: 1, rough: 0.35 }, water: { loose: 1, rough: 0.2 },
};
export const feelOf = sf => SURFACE_FEEL[sf?.key] || SURFACE_FEEL[sf?.gk] || SURFACE_FEEL.dirt;

/** a surface under one tire: sf = world.surface(x, z), wade = metres of water there, psi = tire pressure, tire = the fitted tires { mu, rr, surf } */
export function tireGround(sf, { wade = 0, psi, tire }) {
  const fx = pressureEffect(psi, sf.key), dry = sf.mu * fx.grip * tire.mu * (tire.surf?.[sf.gk || sf.key] ?? 1) * TIRE_BASE, feel = feelOf(sf);
  return {
    name: wade > 0.05 ? 'Water crossing' : sf.name, key: sf.key, dryMu: dry, fx, loose: wade > 0.05 ? 1 : feel.loose, rough: feel.rough,
    mu: dry * (1 - 0.4 * Math.min(1, wade / 0.4)), rr: sf.rr * fx.rr * tire.rr * (1 + 6 * Math.min(1, wade / 0.5)),
  };
}

/** remembers the ground under each wheel: at(i, x, z, stamp, look) calls look(x, z) only after the wheel has rolled REQUERY m, or when stamp changes
 *  (a different map, tires or pressure) */
export function createWheelGround() {
  const seen = [];
  return {
    at(i, x, z, stamp, look) {
      const c = seen[i];
      if (c && c.stamp === stamp && Math.abs(x - c.x) < REQUERY && Math.abs(z - c.z) < REQUERY) return c.value;
      const value = look(x, z); seen[i] = { x, z, stamp, value }; return value;
    },
    clear() { seen.length = 0; },
  };
}
