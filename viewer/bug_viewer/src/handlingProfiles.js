// Tyre-balance profiles: how much sideways grip each axle has. All numbers are estimates to tune by feel.
//   fs / rs   front / rear slip stiffness (the slip tangent at which a tyre reaches about 76% of its grip): smaller = bites sooner, less slip angle
//   rc        rear grip cap multiplier at low speed (1 = the tyre's friction limit as is)
//   rcHigh / rsHigh   the same two numbers at 35 m/s and over; between 12 and 35 m/s they blend smoothly, so a parking-lot turn still slides but a 150 km/h one stays planted
// rigid.js reads dims.handling; a vehicle with none falls back to DRIFT_BASELINE, which is exactly how every vehicle handled before Nov 22.

/** SAVED on purpose (Nov 22): the loose, slide-happy balance every vehicle had until now. A good starting point for a drift car and a drift track later.
 *  The rest of that feel lives in DriveWorld.jsx and handling.js: STEER_FADE 0.026, tire grip factor 1.5 (tmu), steerAssist() counter-steer, steerRate (1.5 rad/s turn-in on keys,
 *  3.2 on a stick, 1.9 recentring). At 38 m/s with 0.08 rad of wheel the Bug and a truck spun or rolled on this balance, which is the point of a drift car. */
export const DRIFT_BASELINE = { name: 'Drift baseline (old default)', fs: 0.14, rs: 0.14, rc: 0.95, rcHigh: 0.95, rsHigh: 0.14 };

/** rear-engine, light buggies (the Bug and the Baja Bug): a planted tail, still lively */
export const BUGGY = { name: 'Buggy', fs: 0.14, rs: 0.14, rc: 0.95, rcHigh: 1.3, rsHigh: 0.10 };

/** front-engined trucks: the weight sits over the front axle, so the rear is the sticky end and the truck pushes before it slides */
export const OFFROAD_TRUCK = { name: 'Off-road truck', fs: 0.14, rs: 0.12, rc: 1.1, rcHigh: 1.45, rsHigh: 0.09 };

export const PROFILES = { driftBaseline: DRIFT_BASELINE, buggy: BUGGY, offroadTruck: OFFROAD_TRUCK };

/**
 * What the ground does to the tyre balance (Dec 6, PROPOSAL; wheelGround.js SURFACE_FEEL gives `loose` per surface). null (a test or a world
 * with no per-wheel ground) changes nothing.
 *   slip    multiplies fs / rs: on asphalt (0.85) the tyre bites sooner and turn-in is crisp; on dirt (1.15) it needs a bigger slip angle, so the
 *           car moves around on its tyres and slides progressively
 *   rear    multiplies the rear grip cap: the tail lets go a little sooner on loose ground (asphalt 1.04, dirt 0.99, gravel 0.97, sand 0.96)
 *   boost   how much of the high-speed rear grip (rcHigh / rsHigh) the ground lets through: asphalt all of it, dirt 70%, sand half, so the
 *           tail still moves at speed on a dirt road
 */
export function surfaceCharacter(loose) {
  if (loose == null) return { slip: 1, rear: 1, boost: 1 };
  return { slip: 0.85 + 0.5 * loose, rear: 1.04 - 0.08 * loose, boost: 1 - 0.5 * loose };
}

