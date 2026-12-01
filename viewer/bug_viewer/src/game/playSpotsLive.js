// M4 (PROPOSAL, Nov 30): this world's play spots (worlds/playSpots.js), built once from the timed courses and the stomping grounds.
import { PG_COURSES } from '../worlds/county.js';
import { STOMP, MAP_STOMPS, MAP_R } from '../worlds/stomp.js';
import { REAL } from '../worlds/world.js';
import { buildSpots, spotLookup } from '../worlds/playSpots.js';
import { savedBest } from '../worlds/raceTiming.js';

let spots = null, lookup = null;
/** [{ id, name, kind, x, z, h, reach, course? }] */
export const playSpots = () => (spots ??= buildSpots({ courses: PG_COURSES || [], stomps: [{ id: 'pg-stomp', name: 'PG stomping grounds', ...STOMP }, ...(REAL ? MAP_STOMPS.map(a => ({ id: a.id, x: a.x, z: a.z, rx: MAP_R, rz: MAP_R })) : [])] }));
/** the spot you are on at (x, z), or null */
export const spotAt = (x, z) => (lookup ??= spotLookup(playSpots()))(x, z);
/** your best time on a spot's course in seconds, 0 for none */
export const spotBest = s => (s?.course ? savedBest(s.course) : 0);
